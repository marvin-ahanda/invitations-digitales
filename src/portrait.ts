/**
 * La photo que le client choisit pour la première page. Son navigateur l'allège, Cloudflare Images détache la personne du
 * fond, puis le navigateur renvoie sa silhouette (public/js/photo.js) : le grand titre passe derrière elle.
 */
import { env } from "cloudflare:workers";
import type { Context } from "hono";
import { tropDEnvois, tropDeVisites } from "./comptes.tsx";
import { lireEnvoi, preparer, PREMIERE, raison } from "./fichiers.ts";
import type { Qui } from "./galerie.tsx";
import { nettoyer } from "./galerie.tsx";
import { jour } from "./modele.ts";
import type { Evenement } from "./modele.ts";
import type { Env } from "./rendu.tsx";

/** Largeur de la silhouette : la même que dans public/js/portrait.js. */
const LARGEUR = 540;

/**
 * La personne sans son fond, ou rien. L'offre gratuite détoure 5 000 photos par mois, sans jamais facturer au-delà : une
 * photo qui n'a pas pu l'être garde sa mise en page « Signature », où aucun texte ne passe derrière.
 */
async function detourer(image: Uint8Array): Promise<ReadableStream<Uint8Array> | null> {
	try {
		const r = await env.IMAGES.input(new Blob([image]).stream() as ReadableStream<Uint8Array>)
			.transform({ width: LARGEUR, segment: "foreground" })
			.output({ format: "image/webp", quality: 80 });
		return r.image();
	} catch (error) {
		console.warn("Détourage impossible", error);
		return null;
	}
}

/**
 * Range une photo, ou la silhouette qu'en a tirée le navigateur. L'identifiant revient dans l'en-tête X-Fichier, et la
 * personne détourée dans le corps de la réponse.
 */
export async function recevoirPortrait(c: Context<Env>, qui: Qui): Promise<Response> {
	if (await tropDEnvois(c)) {
		return c.text("Trop d'envois. Patientez une minute.", 429);
	}
	try {
		const { envoi, champs } = await lireEnvoi(c),
			{ fichier, requete } = preparer(envoi, { ...qui, origine: "client", dossier: PREMIERE });
		await env.DB.batch([requete, nettoyer(qui)]);
		// Une photo choisie avant de créer son compte arrive déjà détourée.
		const personne =
			champs.has("silhouette") || champs.has("detouree") ? null : await detourer(envoi.image);
		c.header("X-Fichier", fichier.id);
		return personne ? c.body(personne, 200, { "Content-Type": "image/webp" }) : c.body(null, 204);
	} catch (error) {
		return c.text(raison(error), 422);
	}
}

/** Photos détourées chaque jour pour des visiteurs : 3 100 par mois au plus, le reste est pour les clients. */
export const DETOURAGES_PAR_JOUR = 100;
/**
 * Un visiteur sans compte compose son carton : sa photo revient sans son fond, et rien n'est gardé ici. Au-delà du quota du
 * jour, elle s'affiche entière.
 */
export async function detourerPourVisiteur(c: Context<Env>): Promise<Response> {
	if (await tropDeVisites(c)) {
		return c.text("Trop d'envois. Patientez une minute.", 429);
	}
	try {
		const { envoi } = await lireEnvoi(c);
		preparer(envoi, { origine: "client", auteur: "", evenement_id: null });
		const n = await env.DB.prepare(
			"INSERT INTO detourages VALUES (?, 1) ON CONFLICT DO UPDATE SET nombre = nombre + 1 RETURNING nombre",
		)
			.bind(jour())
			.first<number>("nombre");
		const personne = n! > DETOURAGES_PAR_JOUR ? null : await detourer(envoi.image);
		return personne ? c.body(personne, 200, { "Content-Type": "image/webp" }) : c.body(null, 204);
	} catch (error) {
		return c.text(raison(error), 422);
	}
}

const desImages = (e: Evenement) =>
	JSON.stringify([e.portrait_id, e.silhouette_id].filter((x) => x !== null));
/** Ces images viennent-elles bien de cette personne, ou de ce carton ? Le formulaire ne dit que leur numéro. */
export async function portraitPermis(
	e: Evenement,
	utilisateur: number,
	evenement = 0,
): Promise<boolean> {
	if (!e.portrait_id) {
		return true;
	}
	const n = await env.DB.prepare(
		`SELECT COUNT(*) FROM fichiers WHERE id IN (SELECT value FROM json_each(?1))
		AND (evenement_id = ?3 OR (evenement_id IS NULL AND utilisateur_id = ?2))`,
	)
		.bind(desImages(e), utilisateur, evenement)
		.first<number>("COUNT(*)");
	return n === (e.silhouette_id ? 2 : 1);
}
/** Une fois le carton enregistré, la photo lui appartient : elle part avec lui. */
export const rattacher = (e: Evenement, code: string) =>
	env.DB.prepare(
		`UPDATE fichiers SET evenement_id = (SELECT id FROM evenements WHERE code = ?1), utilisateur_id = NULL
		WHERE evenement_id IS NULL AND id IN (SELECT value FROM json_each(?2))
		AND EXISTS (SELECT 1 FROM evenements WHERE code = ?1)`,
	).bind(code, desImages(e));
