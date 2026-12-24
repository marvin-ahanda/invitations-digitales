/** Ce que le propriétaire du site règle depuis l'administration, sans toucher au code. */
import { env } from "cloudflare:workers";

export interface Reglages {
	/** Prix de la photo tel qu'il s'affiche : « 5 000 F CFA ». Vide, il est donné sur WhatsApp. */
	prix_photo: string;
	/** Comment payer : service, numéro, nom du compte. Vide, c'est dit sur WhatsApp. */
	paiement: string;
}
/** Longueur permise pour chacun. */
export const REGLAGES: Record<keyof Reglages, number> = { prix_photo: 40, paiement: 400 };

export async function lireReglages(): Promise<Reglages> {
	const { results } = await env.DB.prepare("SELECT cle, valeur FROM reglages").all<{
		cle: string;
		valeur: string;
	}>();
	const lus = new Map(results.map((x) => [x.cle, x.valeur]));
	return { prix_photo: lus.get("prix_photo") ?? "", paiement: lus.get("paiement") ?? "" };
}
