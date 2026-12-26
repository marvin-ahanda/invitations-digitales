/**
 * Paiement en ligne par SasPay : mobile money et carte, sur sa propre page. Ni le navigateur ni le contenu d'une
 * notification ne suffisent à valider un paiement : le statut, le montant et la devise sont relus auprès de SasPay.
 */
import { env, waitUntil } from "cloudflare:workers";
import { Hono } from "hono";
import { prevenirProprietaire } from "./alertes.tsx";
import { echouer, encaisser } from "./commandes.ts";
import { nomTransaction } from "./extras.ts";
import { fcfa } from "./forfaits.ts";
import type { Transaction } from "./forfaits.ts";

const API = "https://api.saspay.me/api/v1";
/** Secrets posés sur Cloudflare. Sans la clé, le client paie en écrivant sur WhatsApp. */
const secrets = () =>
	env as unknown as { SASPAY_SECRET_KEY?: string; SASPAY_WEBHOOK_SECRET?: string };
const cleApi = () => secrets().SASPAY_SECRET_KEY?.trim() ?? "";
/**
 * Clé réelle seulement. Sur cette adresse, SasPay débite aussi de l'argent réel avec une clé sk_test_ : ce préfixe
 * n'est qu'une étiquette, et l'accepter laisserait croire à un essai.
 */
export const enLigne = () => cleApi().startsWith("sk_live_");
export const etatPaiement = () => ({
	actif: enLigne(),
	cleRefusee: !!cleApi() && !enLigne(),
	webhook: !!secrets().SASPAY_WEBHOOK_SECRET,
});

type Reponse = Record<string, unknown>;
async function appeler(chemin: string, corps?: object): Promise<Reponse> {
	const r = await fetch(`${API}${chemin}`, {
		method: corps ? "POST" : "GET",
		headers: {
			Authorization: `Bearer ${cleApi()}`,
			"Content-Type": "application/json",
			Accept: "application/json",
		},
		...(corps ? { body: JSON.stringify(corps) } : null),
		signal: AbortSignal.timeout(15_000),
	});
	if (!r.ok) {
		await r.body?.cancel();
		throw new Error(`SasPay : erreur ${r.status}`);
	}
	const d = await r.json<Reponse & { data?: Reponse }>();
	return d.data && !d["id"] ? d.data : d; // certaines réponses sont enveloppées : { success, data }
}
const majuscules = (x: unknown) => (typeof x === "string" ? x.toUpperCase() : "");
const texteDe = (x: unknown) => (typeof x === "string" || typeof x === "number" ? String(x) : "");

const VALIDITE = 24 * 3_600_000;
/** Ouvre la page de paiement. Son adresse est gardée : un client qui revient reprend la même. */
export async function ouvrirSession(
	t: Transaction,
	client: { email: string; prenom: string },
	description: string,
	retour: string,
): Promise<string> {
	const s = await appeler("/checkout-sessions/", {
		amount: `${t.montant}.00`,
		currency: t.devise,
		country: "CM",
		description: description.slice(0, 200),
		customer_email: client.email,
		customer_name: client.prenom,
		return_url: retour,
		metadata: { reference: t.reference },
		// Une page abandonnée se ferme d'elle-même : le paiement ne reste pas « en attente » pour toujours.
		expires_at: new Date(t.cree_le + VALIDITE).toISOString(),
	});
	const id = texteDe(s["id"]),
		adresse = texteDe(s["checkout_url"]);
	if (!id || !adresse.startsWith("https://")) {
		throw new Error("SasPay : page de paiement absente");
	}
	await env.DB.prepare("UPDATE transactions SET session = ?, adresse = ? WHERE id = ?")
		.bind(id, adresse, t.id)
		.run();
	return adresse;
}

const ECHECS = new Map([
	["CANCELLED", "annulé"],
	["CANCELED", "annulé"],
	["EXPIRED", "expiré"],
	["FAILED", "refusé"],
]);
/** Demande à SasPay où en est un paiement, et en tire les conséquences. */
async function controler(t: Transaction, origine?: string): Promise<"paid" | "failed" | "pending"> {
	const chemin = `/checkout-sessions/${encodeURIComponent(t.session)}/`;
	const etat = await appeler(`${chemin}status/`),
		statut = majuscules(etat["status"]);
	if (statut === "PAID" && ["", "SUCCESS"].includes(majuscules(etat["transaction_status"]))) {
		const s = await appeler(chemin);
		if (Number(s["amount"]) !== t.montant || majuscules(s["currency"]) !== t.devise) {
			console.error("SasPay : montant ou devise inattendus", t.reference);
			await echouer(t, "SasPay", "montant ou devise inattendus");
			return "failed";
		}
		const fait = await encaisser(
			t,
			texteDe(etat["transaction_reference"]) || texteDe(etat["transaction_id"]),
			"SasPay",
		);
		if (fait && t.extras && origine) {
			waitUntil(
				prevenirProprietaire(
					{
						titre: `Payé : ${nomTransaction(t).toLowerCase()}`,
						texte: `${fcfa(t.montant)} reçus. La création peut commencer.`,
						url: "/admin/musique-video",
						sujet: t.reference,
					},
					origine,
				),
			);
		}
		return "paid";
	}
	const echec = ECHECS.get(statut);
	if (echec) {
		await echouer(t, "SasPay", echec);
		return "failed";
	}
	return "pending";
}
/**
 * Contrôle plusieurs paiements. SasPay injoignable : ils restent en attente, et seront revus. Avec l'adresse du site,
 * son propriétaire est prévenu qu'une musique ou une vidéo vient d'être payée.
 */
export async function controlerTous(
	liste: Array<Transaction>,
	origine?: string,
): Promise<Array<string>> {
	return Promise.all(
		liste.map((t) =>
			controler(t, origine).catch((error: unknown) => {
				console.error(error);
				return "erreur";
			}),
		),
	);
}

const CINQ_MINUTES = 300_000;
async function signatureValable(corps: string, horodatage: string, recue: string) {
	const secret = secrets().SASPAY_WEBHOOK_SECRET?.trim();
	const n = Number(horodatage),
		instant = n < 1e12 ? n * 1000 : n;
	if (!secret || !horodatage || !(Math.abs(Date.now() - instant) <= CINQ_MINUTES)) {
		return false;
	}
	if (!/^[0-9a-f]{64}$/i.test(recue)) {
		return false;
	}
	const cle = await crypto.subtle.importKey(
		"raw",
		new TextEncoder().encode(secret),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["verify"],
	);
	return crypto.subtle.verify(
		"HMAC",
		cle,
		Uint8Array.fromHex(recue),
		new TextEncoder().encode(`${horodatage}.${corps}`),
	);
}

export const notifications = new Hono();
notifications.post("/saspay", async (c) => {
	const corps = await c.req.text();
	const valable = await signatureValable(
		corps,
		c.req.header("X-Webhook-Timestamp") ?? "",
		(c.req.header("X-Webhook-Signature") ?? "").trim(),
	);
	if (!valable) {
		return c.json({ erreur: "Signature invalide." }, 401);
	}
	// Retraits, transferts et message d'essai du tableau de bord : rien à faire.
	const evenement = c.req.header("X-Webhook-Event") ?? "";
	if (evenement && !evenement.startsWith("transaction.")) {
		return c.json({ recu: true });
	}
	if (!enLigne()) {
		return c.json({ recu: false }, 503);
	}
	// SasPay ne cite pas la page de paiement dans ses notifications : les derniers paiements en attente sont revus.
	const { results: cites } = await env.DB.prepare(
		`SELECT * FROM transactions WHERE prestataire = 'saspay' AND statut IN ('pending', 'failed')
		AND cree_le > ?2 AND session <> '' AND (instr(?1, session) OR instr(?1, reference)) LIMIT 5`,
	)
		.bind(corps, Date.now() - 30 * 86_400_000)
		.all<Transaction>();
	const { results } = cites.length
		? { results: cites }
		: await env.DB.prepare(
				"SELECT * FROM transactions WHERE prestataire = 'saspay' AND statut = 'pending' AND session <> '' ORDER BY id DESC LIMIT 10",
			).all<Transaction>();
	const suites = await controlerTous(results, new URL(c.req.url).origin);
	// Une erreur demande à SasPay de renvoyer sa notification plus tard.
	return suites.includes("erreur") ? c.json({ recu: false }, 503) : c.json({ recu: true });
});
