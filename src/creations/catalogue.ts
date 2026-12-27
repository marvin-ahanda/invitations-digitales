/** Les réalisations et les images de style que l'administration montre aux visiteurs. */
import { env } from "cloudflare:workers";
import type { Genre } from "./offres.ts";

export interface Exemple {
	id: number;
	genre: Genre;
	titre: string;
	detail: string;
	lien: string;
	image_id: string | null;
	actif: number;
	ordre: number;
}
export const requeteExemples = (tous = false) =>
	env.DB.prepare(
		`SELECT * FROM creation_exemples ${tous ? "" : "WHERE actif = 1"} ORDER BY genre, ordre, id`,
	);
export const requeteStyles = () => env.DB.prepare("SELECT cle, image_id FROM creation_styles");
/** Style de vidéo, puis son image. */
export const imagesStyles = (lignes: Array<unknown>): Record<string, string> =>
	Object.fromEntries(
		(lignes as Array<{ cle: string; image_id: string }>).map((x) => [x.cle, x.image_id]),
	);
/** Une image de la bibliothèque n'est publique que si elle illustre un style ou une réalisation. « colonne » : fichiers.ts, taille(). */
export const lireImage = (id: string, colonne: string) =>
	env.DB.prepare(
		`SELECT ${colonne} image FROM fichiers WHERE id = ?1 AND origine = 'admin' AND (EXISTS (SELECT 1 FROM creation_styles WHERE image_id = ?1)
		OR EXISTS (SELECT 1 FROM creation_exemples WHERE image_id = ?1 AND actif = 1))`,
	)
		.bind(id)
		.first<string>("image");
