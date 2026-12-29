/** Ce que le propriétaire du site règle depuis l'administration, sans toucher au code. */
import { env } from "cloudflare:workers";

export interface Reglages {
	/** Comment payer hors ligne : service, numéro, nom du compte. Vide, c'est dit sur WhatsApp. */
	paiement: string;
	/** Part du prix demandée à la commande, en pourcentage. Le reste se règle après la livraison du montage. */
	acompte: number;
	/** Taille permise pour une photo choisie par un client ou par l'administration, en Mo. */
	photo_max: number;
	/** Code promo : ce que gagne qui l'utilise, et la part de son paiement pour qui l'a partagé, en pourcentage. */
	promo_reduction: number;
	promo_commission: number;
	/** Autres adresses où un assistant peut recevoir son accès (src/oauth.tsx), une par ligne. */
	mcp_hotes: string;
}
export const MAX_PAIEMENT = 400;
export const ACOMPTE = 50;
export const PHOTO_MAX = 5;
export const PROMO = 15;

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
		promo_reduction: Number(lus.get("promo_reduction") ?? PROMO),
		promo_commission: Number(lus.get("promo_commission") ?? PROMO),
		mcp_hotes: lus.get("mcp_hotes") ?? "",
	};
}
export const lireReglages = async () => reglages(await requeteReglages().all());

/** Contrôle et enregistre les réglages. Rend ce qui ne va pas ; rien n'est alors écrit. */
export async function ecrireReglages(r: Reglages): Promise<Record<string, string>> {
	const erreurs: Record<string, string> = {};
	if (r.paiement.length > MAX_PAIEMENT) {
		erreurs["paiement"] = `${MAX_PAIEMENT} caractères au maximum.`;
	}
	if (!Number.isInteger(r.acompte) || r.acompte < 10 || r.acompte > 100) {
		erreurs["acompte"] = "Entre 10 et 100.";
	}
	if (!Number.isInteger(r.photo_max) || r.photo_max < 1 || r.photo_max > 20) {
		erreurs["photo_max"] = "Entre 1 et 20.";
	}
	for (const cle of ["promo_reduction", "promo_commission"] as const) {
		if (!Number.isInteger(r[cle]) || r[cle] < 1 || r[cle] > 50) {
			erreurs[cle] = "Entre 1 et 50.";
		}
	}
	if (!Object.keys(erreurs).length) {
		await env.DB.batch(
			Object.entries(r).map(([cle, valeur]) =>
				env.DB.prepare("INSERT OR REPLACE INTO reglages VALUES (?, ?)").bind(cle, String(valeur)),
			),
		);
	}
	return erreurs;
}
