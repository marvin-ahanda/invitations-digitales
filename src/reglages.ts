/** Ce que le propriétaire du site règle depuis l'administration, sans toucher au code. */
import { env } from "cloudflare:workers";

export interface Reglages {
	/** Comment payer hors ligne : service, numéro, nom du compte. Vide, c'est dit sur WhatsApp. */
	paiement: string;
	/** Part du prix demandée à la commande, en pourcentage. Le reste se règle après la livraison du montage. */
	acompte: number;
}
export const MAX_PAIEMENT = 400;
export const ACOMPTE = 50;

export const requeteReglages = () => env.DB.prepare("SELECT cle, valeur FROM reglages");
/** Les lignes de requeteReglages(), quand la page la joint à ses autres requêtes. */
export function reglages({ results }: D1Result): Reglages {
	const lus = new Map(
		(results as Array<{ cle: string; valeur: string }>).map((x) => [x.cle, x.valeur]),
	);
	return {
		paiement: lus.get("paiement") ?? "",
		acompte: Number(lus.get("acompte") ?? ACOMPTE),
	};
}
export const lireReglages = async () => reglages(await requeteReglages().all());
