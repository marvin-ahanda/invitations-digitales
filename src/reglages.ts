/** Ce que le propriétaire du site règle depuis l'administration, sans toucher au code. */
import { env } from "cloudflare:workers";

export interface Reglages {
	/** Comment payer hors ligne : service, numéro, nom du compte. Vide, c'est dit sur WhatsApp. */
	paiement: string;
	/** Part du prix demandée à la commande, en pourcentage. Le reste se règle après la livraison du montage. */
	acompte: number;
	/** Taille permise pour une photo choisie par un client ou par l'administration, en Mo. */
	photo_max: number;
}
export const MAX_PAIEMENT = 400;
export const ACOMPTE = 50;
export const PHOTO_MAX = 5;

export const requeteReglages = () => env.DB.prepare("SELECT cle, valeur FROM reglages");
/** Les lignes de requeteReglages(), quand la page la joint à ses autres requêtes. */
export function reglages({ results }: D1Result): Reglages {
	const lus = new Map(
		(results as Array<{ cle: string; valeur: string }>).map((x) => [x.cle, x.valeur]),
	);
	return {
		paiement: lus.get("paiement") ?? "",
		acompte: Number(lus.get("acompte") ?? ACOMPTE),
		photo_max: Number(lus.get("photo_max") ?? PHOTO_MAX),
	};
}
export const lireReglages = async () => reglages(await requeteReglages().all());
