/**
 * La photo que le client choisit pour la première page. Son navigateur l'allège, Cloudflare Images détache la personne du
 * fond, puis le navigateur renvoie sa silhouette (public/js/photo.js) : le grand titre passe derrière elle.
 */
import { env } from "cloudflare:workers";
import type { Context } from "hono";
import { tropDEnvois } from "./comptes.tsx";
import { EN_ATTENTE, lireEnvoi, preparer, PREMIERE, raison } from "./fichiers.ts";
import type { Fichier } from "./fichiers.ts";
import { effacerInutiles } from "./galerie.tsx";
import type { Evenement } from "./modele.ts";
import type { Env } from "./rendu.tsx";

const JOUR = 86_400_000;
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

type Qui = Pick<Fichier, "auteur" | "evenement_id"> & { utilisateur_id?: number };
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
		await env.DB.batch([
			requete,
			// Les photos essayées puis abandonnées ne s'accumulent pas.
			qui.evenement_id === null
				? env.DB.prepare(
						`DELETE FROM fichiers WHERE utilisateur_id = ?1 AND evenement_id IS NULL AND (cree_le < ?2 OR id NOT IN
						(SELECT id FROM fichiers WHERE utilisateur_id = ?1 AND evenement_id IS NULL
							ORDER BY cree_le DESC, rowid DESC LIMIT ${EN_ATTENTE}))`,
					).bind(qui.utilisateur_id ?? 0, Date.now() - JOUR)
				: effacerInutiles(qui.evenement_id),
		]);
		const personne = champs.has("silhouette") ? null : await detourer(envoi.image);
		c.header("X-Fichier", fichier.id);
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
