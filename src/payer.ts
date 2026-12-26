/** Envoyer un client payer : sur la page de SasPay, ou par un message WhatsApp que le propriétaire du site confirme. */
import { env } from "cloudflare:workers";
import type { Context } from "hono";
import type { Gere } from "./acces.ts";
import { echouer, lireDossier, ouvrirTransaction } from "./commandes.ts";
import type { Dossier } from "./commandes.ts";
import type { Achat } from "./extras.ts";
import { numero } from "./forfaits.ts";
import type { Nature, Offre } from "./forfaits.ts";
import { lienWhatsapp, messageCommande } from "./modele.ts";
import { message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { controlerTous, enLigne, ouvrirSession } from "./saspay.ts";

type C = Context<Env>;

/** La commande, une fois ses paiements ouverts revus : c'est SasPay qu'on interroge, pas l'adresse où revient le client. */
export async function dossierAJour(c: C, id: number): Promise<Dossier> {
	const d = await lireDossier(id),
		ouverts = d.transactions
			.filter((t) => t.prestataire === "saspay" && t.statut === "pending" && t.session)
			.slice(0, 3),
		suites =
			enLigne() && ouverts.length ? await controlerTous(ouverts, new URL(c.req.url).origin) : [];
	return suites.some((x) => x === "paid" || x === "failed") ? lireDossier(id) : d;
}

/** Ce que le client a accepté de régler : une part de son forfait, ou des extras. */
export interface Reglement {
	nature: Nature;
	montant: number;
	offre?: Offre | null;
	achats?: Array<Achat>;
	/** Sur la page de paiement : « acompte, forfait Essentiel ». */
	objet: string;
	/** Dans le message WhatsApp, après « je règle » : « le forfait Essentiel (acompte : 3 500 FCFA) ». */
	phrase: string;
	/** La page du site où revenir ensuite. */
	page: string;
}

const REPRISE = 30 * 60_000;
/** Un paiement déjà ouvert pour la même chose : on le reprend, plutôt que d'en laisser deux. */
function reprendre(d: Dossier, r: Reglement, prestataire: string) {
	const forfait = r.offre ? JSON.stringify(r.offre) : null,
		extras = r.achats ? JSON.stringify(r.achats) : null;
	return d.transactions.find(
		(t) =>
			t.statut === "pending" &&
			t.prestataire === prestataire &&
			t.nature === r.nature &&
			t.montant === r.montant &&
			t.forfait === forfait &&
			t.extras === extras,
	);
}

export async function allerPayer(c: C, e: Gere, d: Dossier, r: Reglement): Promise<Response> {
	const ouvrir = (prestataire: "saspay" | "manuel") =>
		ouvrirTransaction(d.commande, r.nature, r.montant, r.offre ?? null, prestataire, r.achats);
	if (!enLigne()) {
		// La demande est notée, puis WhatsApp s'ouvre. Le propriétaire du site confirme.
		if (!reprendre(d, r, "manuel")) {
			await ouvrir("manuel");
		}
		return c.redirect(lienReglement(e, d, r.phrase), 303);
	}
	const ouverte = reprendre(d, r, "saspay");
	if (ouverte?.adresse && Date.now() - ouverte.cree_le < REPRISE) {
		return c.redirect(ouverte.adresse, 303);
	}
	const client = await env.DB.prepare("SELECT email, prenom FROM utilisateurs WHERE id = ?")
		.bind(e.utilisateur_id)
		.first<{ email: string; prenom: string }>();
	const t = await ouvrir("saspay");
	try {
		return c.redirect(
			await ouvrirSession(
				t,
				client!,
				`${env.NOM_SITE}, commande ${numero(d.commande)} : ${r.objet}`,
				new URL(`${r.page}?paiement=${t.reference}`, c.req.url).href,
			),
			303,
		);
	} catch (error) {
		console.error(error);
		await echouer(t, "SasPay", "page de paiement indisponible");
		message(
			c,
			"La page de paiement ne répond pas. Rien n'a été prélevé : réessayez dans un instant.",
			true,
		);
		return c.redirect(r.page, 303);
	}
}

/** WhatsApp, avec le message qui annonce un paiement hors ligne. */
export const lienReglement = (e: Gere, d: Dossier, phrase: string) =>
	lienWhatsapp(
		env.WHATSAPP,
		messageCommande(
			e,
			numero(d.commande),
			`je règle ${phrase}.${d.r.paiement ? " Voici la preuve de mon paiement." : " Comment puis-je payer ?"}`,
		),
	);
