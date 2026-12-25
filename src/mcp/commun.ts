/** Ce que partagent tous les outils des assistants. */
import { z } from "zod";
import { cartonDe } from "../bibliotheque.tsx";
import { lireDossier } from "../commandes.ts";
import type { Dossier } from "../commandes.ts";
import { Refus } from "../fichiers.ts";
import { numero } from "../forfaits.ts";
import { lireAtelier } from "../versions.ts";
import type { Atelier } from "../versions.ts";

export interface Contexte {
	/** Ce que l'historique affiche : « Bob, avec Claude ». */
	auteur: string;
	origine: string;
	/** L'administrateur vient d'approuver cette opération sur le site. */
	approuve?: boolean;
}
export interface Resultat {
	donnees: Record<string, unknown>;
	/** Ce que l'opération a touché, pour le journal. */
	ressource?: string;
	/** Une petite image, en base64, que l'assistant peut regarder. */
	image?: { data: string; mimeType: string } | null;
}
export type Risque = "lecture" | "modification" | "sensible";
export interface Outil {
	nom: string;
	titre: string;
	description: string;
	schema: z.ZodObject;
	risque: Risque;
	/**
	 * La phrase soumise à l'administrateur, qui approuve sur le site. Rien : l'outil agit tout de suite.
	 * Elle dit tout ce qui sera fait : si elle change entre la demande et l'accord, l'accord ne vaut plus.
	 */
	confirmer?: (a: never, x: Contexte) => Promise<string | null>;
	faire: (a: never, x: Contexte) => Promise<Resultat>;
}
/** Déclare un outil, avec des arguments typés par son schéma. */
export function outil<S extends z.ZodRawShape>(
	nom: string,
	titre: string,
	description: string,
	champs: S,
	risque: Risque,
	faire: (a: z.output<z.ZodObject<S>>, x: Contexte) => Promise<Resultat>,
	confirmer?: (a: z.output<z.ZodObject<S>>, x: Contexte) => Promise<string | null>,
): Outil {
	return {
		nom,
		titre,
		description,
		schema: z.object(champs).strict(),
		risque,
		faire,
		...(confirmer && { confirmer }),
	};
}

export const COMMANDE = z
	.string()
	.min(1)
	.max(30)
	.describe("Numéro de commande (CT-00012) ou référence du carton (10 caractères).");
export const PAGE = z.number().int().min(1).max(1000).optional().describe("Page, à partir de 1.");
export const RECHERCHE = z.string().max(500).optional();
export const JOUR = z
	.string()
	.regex(/^20\d\d-\d\d-\d\d$/)
	.describe("AAAA-MM-JJ");

const evenementDe = async (saisie: string): Promise<number> => {
	const id = await cartonDe(saisie);
	if (!id) {
		throw new Refus("Indiquez une commande.");
	}
	return id;
};
export async function atelierDe(saisie: string): Promise<Atelier> {
	const a = await lireAtelier(await evenementDe(saisie), "id");
	if (!a) {
		throw new Refus("Ce carton n'existe plus.");
	}
	return a;
}
/** Une commande survit à son carton : elle se lit aussi par son seul numéro. */
export async function dossierDe(saisie: string): Promise<Dossier> {
	const n = /^(?:CT-?)?0*(\d+)$/i.exec(saisie.trim())?.[1],
		d = n ? await lireDossier(Number(n), "id") : await lireDossier(await evenementDe(saisie));
	if (!d.commande) {
		throw new Refus(`Aucune commande ne correspond à « ${saisie.slice(0, 30)} ».`);
	}
	return d;
}

export const CT = (id: number) => numero({ id });
/** Un instant, à l'heure de Douala. */
export const quand = (t: number | null | undefined) =>
	t ? `${new Date(t + 3_600_000).toISOString().slice(0, 16)}+01:00` : null;
export const oui = (x: unknown) => !!x;
export const studioDe = (x: Contexte, code: string) => `${x.origine}/admin/studio/${code}`;
export const pagination = (l: { trouves: number; page: number; pages: number }) => ({
	total: l.trouves,
	page: l.page,
	pages: l.pages,
});
