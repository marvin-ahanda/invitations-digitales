/** Les images gardées dans la base : photos de galerie des clients, et bibliothèque du propriétaire du site. */
import { env } from "cloudflare:workers";
import type { Context } from "hono";
import { examiner } from "./images.ts";
import { jeton, sansAccents } from "./modele.ts";
import type { Env } from "./rendu.tsx";

export interface Fichier {
	id: string;
	evenement_id: number | null;
	origine: "client" | "admin";
	auteur: string;
	nom: string;
	dossier: string;
	type: string;
	largeur: number;
	hauteur: number;
	poids: number;
	cree_le: number;
	archive_le: number | null;
}
/** Tout sauf l'image elle-même, lourde à lire. */
export const COLONNES_FICHIER =
	"id, evenement_id, origine, auteur, nom, dossier, type, largeur, hauteur, poids, cree_le, archive_le";

/** Ce que la base garde. Le navigateur réduit d'abord l'image choisie (public/js/photos.js), d'après le réglage « photo_max ». */
export const POIDS_MAX = 900_000;
/** Offre gratuite de D1 : 500 Mo par base. */
export const ESPACE = 500_000_000;
const POIDS_MINI = 120_000;
/** Dossier des photos de première page : celle qu'un formulaire ouvert n'a pas encore enregistrée ne s'efface pas. */
export const PREMIERE = "premiere";
/** Dossier des photos de galerie choisies dans le formulaire, jusqu'à son enregistrement. */
export const GALERIE = "galerie";
/** Au-delà, les plus anciennes photos en attente d'un dossier s'effacent : huit essais, chacun avec sa silhouette. */
export const EN_ATTENTE = 16;

export interface Envoi {
	image: Uint8Array;
	mini: Uint8Array;
	nom: string;
}
/** Une demande refusée, avec la phrase à montrer. */
export class Refus extends Error {
	override readonly name = "Refus";
}
/** La phrase d'un refus. Toute autre erreur continue son chemin. */
export function raison(error: unknown): string {
	if ((error as Error).name === "Refus") {
		return (error as Error).message;
	}
	throw error;
}

/** Contrôle une image et prépare son enregistrement. Le contenu est examiné ici, quoi qu'en dise le navigateur. */
export function preparer(
	{ image, mini, nom }: Envoi,
	qui: Pick<Fichier, "origine" | "auteur" | "evenement_id"> & {
		dossier?: string;
		/** Le compte à qui elle appartient, tant qu'elle n'est sur aucun carton. */
		utilisateur_id?: number;
	},
): { fichier: Fichier; requete: D1PreparedStatement } {
	const lue = examiner(image),
		petite = mini.length ? examiner(mini) : lue;
	if (!lue || !petite) {
		throw new Refus("Ce fichier n'est pas une image JPEG, PNG ou WebP valable.");
	}
	if (image.length > POIDS_MAX || mini.length > POIDS_MINI) {
		throw new Refus("Cette image est trop lourde.");
	}
	const { utilisateur_id: utilisateur = null, ...reste } = qui;
	const fichier: Fichier = {
		...reste,
		id: jeton(16),
		nom: nom.trim().slice(0, 120) || "Image",
		dossier: qui.dossier ?? "",
		...lue,
		poids: image.length,
		cree_le: Date.now(),
		archive_le: null,
	};
	const donnees = image.toBase64();
	return {
		fichier,
		requete: env.DB.prepare(
			`INSERT INTO fichiers (${COLONNES_FICHIER}, utilisateur_id, cherche, mini, donnees) VALUES (${"?, ".repeat(15)}?)`,
		).bind(
			fichier.id,
			fichier.evenement_id,
			fichier.origine,
			fichier.auteur,
			fichier.nom,
			fichier.dossier,
			fichier.type,
			fichier.largeur,
			fichier.hauteur,
			fichier.poids,
			fichier.cree_le,
			null,
			utilisateur,
			sansAccents(`${fichier.nom} ${fichier.dossier}`),
			// Sans miniature, et si l'image est déjà légère, elle en tient lieu.
			mini.length ? mini.toBase64() : image.length <= POIDS_MINI ? "" : donnees,
			donnees,
		),
	};
}

/** L'image envoyée par un formulaire, avec sa miniature. */
export async function lireEnvoi(c: Context<Env>): Promise<{ envoi: Envoi; champs: FormData }> {
	const champs = await c.req.formData(),
		octets = async (nom: string) => {
			const f = champs.get(nom);
			return f && typeof f !== "string" ? new Uint8Array(await f.arrayBuffer()) : new Uint8Array();
		},
		image = await octets("image");
	if (!image.length) {
		throw new Refus("Choisissez une image.");
	}
	return {
		envoi: { image, mini: await octets("mini"), nom: String(champs.get("nom") ?? "") },
		champs,
	};
}

/** L'adresse d'une image demandée en petit finit par « ?mini ». */
export const taille = (c: Context<Env>) =>
	c.req.query("mini") === undefined ? "donnees" : "iif(mini = '', donnees, mini)";
/** Le type est relu dans les octets : la miniature peut en avoir un autre que l'original. */
export function servir(c: Context<Env>, base64: string | null | undefined, cache: string) {
	if (!base64) {
		return c.notFound();
	}
	const o = Uint8Array.fromBase64(base64);
	return c.body(o, 200, {
		"Content-Type": examiner(o)?.type ?? "application/octet-stream",
		"Content-Security-Policy": "default-src 'none'",
		"Cache-Control": cache,
	});
}
