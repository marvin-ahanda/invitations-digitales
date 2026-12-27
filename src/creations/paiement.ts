/** Payer une création : sur la page de SasPay, ou par un message WhatsApp que l'administration confirme. */
import { env } from "cloudflare:workers";
import type { Context } from "hono";
import { fcfa } from "../forfaits.ts";
import { message } from "../rendu.tsx";
import type { Env } from "../rendu.tsx";
import { controlerTous, enLigne, ouvrirSession } from "../saspay.ts";
import { ecrireStudio } from "./avis.ts";
import { echouerCreation, lireCreation, ouvrirPaiement } from "./base.ts";
import type { Dossier } from "./base.ts";
import { OFFRES } from "./offres.ts";

type C = Context<Env>;
/** La commande, une fois ses paiements ouverts revus auprès de SasPay : l'adresse où revient le client ne prouve rien. */
export async function creationAJour(
	c: C,
	reference: string,
	qui?: number,
): Promise<Dossier | null> {
	const d = await lireCreation(reference, qui),
		ouverts = (d?.paiements ?? [])
			.filter((p) => p.prestataire === "saspay" && p.statut === "pending" && p.session)
			.slice(0, 3),
		suites =
			enLigne() && ouverts.length ? await controlerTous(ouverts, new URL(c.req.url).origin) : [];
	return suites.some((x) => x === "paid" || x === "failed") ? lireCreation(reference, qui) : d;
}
export const lienReglement = (d: Dossier, moyens: string) =>
	ecrireStudio(
		d.c,
		`Je règle ${fcfa(d.c.du)}.${moyens ? " Voici la preuve de mon paiement." : " Comment puis-je payer ?"}`,
	);

const REPRISE = 30 * 60_000;
/** Envoie le client payer tout ce qu'il doit. Un paiement déjà ouvert pour la même somme est repris. */
export async function payerCreation(c: C, d: Dossier, moyens: string): Promise<Response> {
	const page = `/mes-creations/${d.c.reference}`,
		prestataire = enLigne() ? "saspay" : "manuel",
		ouvert = d.paiements.find(
			(p) => p.statut === "pending" && p.prestataire === prestataire && p.montant === d.c.du,
		);
	if (prestataire === "manuel") {
		if (!ouvert) {
			await ouvrirPaiement(d, "manuel");
		}
		return c.redirect(lienReglement(d, moyens), 303);
	}
	if (ouvert?.adresse && Date.now() - ouvert.cree_le < REPRISE) {
		return c.redirect(ouvert.adresse, 303);
	}
	const p = await ouvrirPaiement(d, "saspay"),
		moi = c.var.utilisateur!;
	try {
		return c.redirect(
			await ouvrirSession(
				p,
				{ email: moi.email, prenom: moi.prenom },
				`${env.NOM_SITE}, commande ${d.c.reference} : ${OFFRES[d.c.offre].nom}`,
				new URL(`${page}?paiement=${p.reference}`, c.req.url).href,
			),
			303,
		);
	} catch (error) {
		console.error(error);
		await echouerCreation(p, "SasPay", "page de paiement indisponible");
		message(
			c,
			"La page de paiement ne répond pas. Rien n'a été prélevé : réessayez dans un instant.",
			true,
		);
		return c.redirect(page, 303);
	}
}
