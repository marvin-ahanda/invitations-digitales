/**
 * Paiement en ligne par Flutterwave (API v3) : mobile money et carte, sur sa propre page. Ni le navigateur ni le
 * contenu d'une notification ne suffisent : le statut, le montant et la devise sont relus auprès de Flutterwave.
 */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import { echouer, encaisser } from "./commandes.ts";
import type { Transaction } from "./forfaits.ts";

const API = "https://api.flutterwave.com/v3";
/** Secrets posés sur Cloudflare. Sans la clé, le client paie en écrivant sur WhatsApp. */
const secrets = () =>
	env as unknown as { FLUTTERWAVE_SECRET_KEY?: string; FLUTTERWAVE_WEBHOOK_SECRET?: string };
const cle = () => secrets().FLUTTERWAVE_SECRET_KEY?.trim() ?? "";
/** Une clé d'essai (FLWSECK_TEST-…) est refusée : un paiement fictif ouvrirait un vrai forfait. */
export const enLigne = () => cle().startsWith("FLWSECK-");
export const etatPaiement = () => ({
	actif: enLigne(),
	cleRefusee: !!cle() && !enLigne(),
	webhook: !!secrets().FLUTTERWAVE_WEBHOOK_SECRET,
});

type Reponse = Record<string, unknown>;
/** Rend les données de la réponse, ou null si Flutterwave ne connaît pas ce qu'on lui demande. */
async function appeler(chemin: string, corps?: object): Promise<Reponse | null> {
	const r = await fetch(`${API}${chemin}`, {
		method: corps ? "POST" : "GET",
		headers: {
			Authorization: `Bearer ${cle()}`,
			"Content-Type": "application/json",
			Accept: "application/json",
		},
		...(corps ? { body: JSON.stringify(corps) } : null),
		signal: AbortSignal.timeout(15_000),
	});
	if (!r.ok) {
		await r.body?.cancel();
		if (!corps && (r.status === 400 || r.status === 404)) {
			return null;
		}
		throw new Error(`Flutterwave : erreur ${r.status}`);
	}
	const d = await r.json<{ data?: Reponse | null }>();
	return d.data ?? null;
}
const texteDe = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "");

/** Ouvre la page de paiement. Son adresse est gardée : un client qui revient reprend la même. */
export async function ouvrirSession(
	t: Transaction,
	client: { email: string; prenom: string },
	description: string,
	retour: string,
): Promise<string> {
	const s = await appeler("/payments", {
		tx_ref: t.reference,
		amount: t.montant,
		currency: t.devise,
		redirect_url: retour,
		customer: { email: client.email, name: client.prenom },
		customizations: { title: env.NOM_SITE, description: description.slice(0, 200) },
	});
	const adresse = texteDe(s?.["link"]);
	if (!adresse.startsWith("https://")) {
		throw new Error("Flutterwave : page de paiement absente");
	}
	await env.DB.prepare("UPDATE transactions SET session = reference, adresse = ? WHERE id = ?")
		.bind(adresse, t.id)
		.run();
	return adresse;
}

const ABANDON = 24 * 3_600_000;
/** Demande à Flutterwave où en est un paiement, et en tire les conséquences. */
export async function controler(t: Transaction): Promise<"paid" | "failed" | "pending"> {
	const s = await appeler(
		`/transactions/verify_by_reference?tx_ref=${encodeURIComponent(t.reference)}`,
	);
	const statut = texteDe(s?.["status"]).toLowerCase();
	if (s && statut === "successful") {
		const conforme =
			s["tx_ref"] === t.reference && s["currency"] === t.devise && Number(s["amount"]) >= t.montant;
		if (!conforme) {
			console.error("Flutterwave : montant, devise ou référence inattendus", t.reference);
			await echouer(t, "Flutterwave", "montant, devise ou référence inattendus");
			return "failed";
		}
		await encaisser(t, texteDe(s["flw_ref"]) || texteDe(s["id"]), "Flutterwave");
		return "paid";
	}
	if (statut === "failed") {
		await echouer(t, "Flutterwave", "refusé");
		return "failed";
	}
	// Tant que le client n'a rien tenté, Flutterwave ne connaît pas la référence. Un jour plus tard, il a renoncé.
	if (!s && Date.now() - t.cree_le > ABANDON) {
		await echouer(t, "Flutterwave", "abandonné");
		return "failed";
	}
	return "pending";
}
/** Contrôle plusieurs paiements. Flutterwave injoignable : ils restent en attente, et seront revus. */
export async function controlerTous(liste: Array<Transaction>): Promise<Array<string>> {
	return Promise.all(
		liste.map((t) =>
			controler(t).catch((error: unknown) => {
				console.error(error);
				return "erreur";
			}),
		),
	);
}

/** Flutterwave renvoie tel quel, dans l'en-tête verif-hash, le mot secret réglé dans son tableau de bord. */
async function motSecretValable(recu: string) {
	const attendu = secrets().FLUTTERWAVE_WEBHOOK_SECRET;
	if (!attendu || !recu) {
		return false;
	}
	// Comparés par leur empreinte : la durée ne dit rien du mot secret.
	const [a, b] = await Promise.all(
		[attendu, recu].map((x) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(x))),
	);
	return crypto.subtle.timingSafeEqual(a, b);
}

export const notifications = new Hono();
notifications.post("/flutterwave", async (c) => {
	if (!(await motSecretValable(c.req.header("verif-hash") ?? ""))) {
		return c.json({ erreur: "Mot secret invalide." }, 401);
	}
	const corps = await c.req.text();
	if (!enLigne()) {
		return c.json({ recu: false }, 503);
	}
	// La notification dit seulement de quel paiement il s'agit. À défaut, les derniers en attente sont revus.
	const { results: cites } = await env.DB.prepare(
		`SELECT * FROM transactions WHERE prestataire = 'flutterwave' AND statut IN ('pending', 'failed')
		AND cree_le > ?2 AND session <> '' AND instr(?1, reference) LIMIT 5`,
	)
		.bind(corps, Date.now() - 30 * 86_400_000)
		.all<Transaction>();
	const { results } = cites.length
		? { results: cites }
		: await env.DB.prepare(
				"SELECT * FROM transactions WHERE prestataire = 'flutterwave' AND statut = 'pending' AND session <> '' ORDER BY id DESC LIMIT 5",
			).all<Transaction>();
	const suites = await controlerTous(results);
	// Une erreur demande à Flutterwave de renvoyer sa notification plus tard.
	return suites.includes("erreur") ? c.json({ recu: false }, 503) : c.json({ recu: true });
});
