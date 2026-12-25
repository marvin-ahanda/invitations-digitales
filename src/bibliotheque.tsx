/**
 * La bibliothèque du propriétaire du site : montages, couvertures et photos retouchées, en un seul endroit. Le
 * Studio et les assistants y prennent leurs images. Ses fichiers restent privés tant qu'aucun carton ne les montre.
 */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import {
	COLONNES_FICHIER,
	lireEnvoi,
	preparer,
	raison,
	Refus,
	servir,
	taille,
} from "./fichiers.ts";
import type { Envoi, Fichier } from "./fichiers.ts";
import { sansAccents } from "./modele.ts";
import { lireReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { FicheFichier, PageBibliotheque } from "./vues/bibliotheque.tsx";

type C = Context<Env>;

/** Un fichier et le carton auquel il est rattaché. */
export type Range = Fichier & {
	code: string | null;
	titre: string | null;
	commande: number | null;
	/** Combien de fois son carton, ou l'une de ses versions, s'en sert. */
	usages: number;
};
const LIRE = `${COLONNES_FICHIER.split(", ")
	.map((x) => `f.${x}`)
	.join(", ")}, e.code, e.titre, c.id commande,
	(SELECT COUNT(*) FROM galerie_photos WHERE fichier_id = f.id) + (SELECT COUNT(*) FROM evenements WHERE f.id IN (couverture_id, calque_id))
	+ (SELECT COUNT(*) FROM versions WHERE evenement_id = f.evenement_id AND (instr(contenu, f.id) OR instr(etapes, f.id))) usages`;
const DEPUIS =
	"fichiers f LEFT JOIN evenements e ON e.id = f.evenement_id LEFT JOIN commandes c ON c.evenement_id = f.evenement_id";

export const PAR_PAGE = 48;
export interface Recherche {
	q?: string;
	dossier?: string;
	archives?: boolean;
	/** Numéro interne du carton. */
	evenement?: number;
	page?: number;
	parPage?: number;
}
export async function chercherFichiers(r: Recherche) {
	const n = r.parPage ?? PAR_PAGE,
		page = Math.max(1, r.page ?? 1);
	const [liste, dossiers] = await env.DB.batch([
		env.DB.prepare(
			`SELECT ${LIRE}, COUNT(*) OVER () trouves FROM ${DEPUIS} WHERE origine = 'admin' AND instr(f.cherche || ' ' || f.id, ?1)
			AND (?2 = '' OR f.dossier = ?2) AND (f.archive_le IS NOT NULL) = ?3 AND (?4 = 0 OR f.evenement_id = ?4)
			ORDER BY f.cree_le DESC, f.id LIMIT ?5 OFFSET ?6`,
		).bind(
			sansAccents((r.q ?? "").trim().slice(0, 60)),
			r.dossier ?? "",
			r.archives ? 1 : 0,
			r.evenement ?? 0,
			n,
			(page - 1) * n,
		),
		env.DB.prepare(
			"SELECT dossier nom, COUNT(*) n FROM fichiers WHERE origine = 'admin' AND archive_le IS NULL AND dossier <> '' GROUP BY 1 ORDER BY 1",
		),
	]);
	const fichiers = liste.results as Array<Range & { trouves: number }>,
		trouves = fichiers[0]?.trouves ?? 0;
	return {
		fichiers,
		trouves,
		page,
		pages: Math.max(1, Math.ceil(trouves / n)),
		dossiers: dossiers.results as Array<{ nom: string; n: number }>,
		occupe: liste.meta.size_after ?? 0,
	};
}
export const lireFichier = (id: string) =>
	env.DB.prepare(`SELECT ${LIRE} FROM ${DEPUIS} WHERE f.id = ? AND origine = 'admin'`)
		.bind(id)
		.first<Range>();
/** Le fichier demandé, ou une phrase. */
export async function exigerFichier(id: string): Promise<Range> {
	const f = await lireFichier(id);
	if (!f) {
		throw new Refus("Ce fichier n'est pas dans la bibliothèque.");
	}
	return f;
}

const MAX_NOM = 120,
	MAX_DOSSIER = 60;
/** Le carton que désigne « CT-00012 », « 12 » ou la référence du carton. Rien si rien n'est écrit. */
export async function cartonDe(saisie: string): Promise<number | null> {
	const s = saisie.trim();
	if (!s) {
		return null;
	}
	const numero = /^(?:CT-?)?0*(\d+)$/i.exec(s)?.[1];
	const id = await env.DB.prepare(
		numero
			? "SELECT evenement_id FROM commandes WHERE id = ?"
			: "SELECT id evenement_id FROM evenements WHERE code = ?",
	)
		.bind(numero ? Number(numero) : s.toLowerCase())
		.first<number | null>("evenement_id");
	if (!id) {
		throw new Refus(`Aucun carton ne correspond à « ${s.slice(0, 30)} ».`);
	}
	return id;
}

export async function ajouterFichier(
	envoi: Envoi,
	auteur: string,
	{ dossier = "", evenement = null }: { dossier?: string; evenement?: number | null } = {},
): Promise<Fichier> {
	const { fichier, requete } = preparer(envoi, {
		origine: "admin",
		auteur,
		evenement_id: evenement,
		dossier: dossier.trim().slice(0, MAX_DOSSIER),
	});
	await requete.run();
	return fichier;
}

export async function modifierFichier(
	f: Range,
	x: { nom?: string; dossier?: string; evenement?: number | null },
): Promise<void> {
	const nom = (x.nom ?? f.nom).trim(),
		dossier = (x.dossier ?? f.dossier).trim();
	if (!nom || nom.length > MAX_NOM) {
		throw new Refus(`Donnez un nom, en ${MAX_NOM} caractères au maximum.`);
	}
	if (dossier.length > MAX_DOSSIER) {
		throw new Refus(`Le nom du dossier compte ${MAX_DOSSIER} caractères au maximum.`);
	}
	if (x.evenement !== undefined && x.evenement !== f.evenement_id && f.usages) {
		throw new Refus("Un carton utilise ce fichier : il reste rattaché à sa commande.");
	}
	await env.DB.prepare(
		"UPDATE fichiers SET nom = ?, dossier = ?, evenement_id = ?, cherche = ? WHERE id = ?",
	)
		.bind(
			nom,
			dossier,
			x.evenement === undefined ? f.evenement_id : x.evenement,
			sansAccents(`${nom} ${dossier}`),
			f.id,
		)
		.run();
}
/** Archivé, un fichier n'est plus proposé, mais les cartons qui le montrent le gardent. */
export const archiverFichier = (id: string, oui: boolean) =>
	env.DB.prepare("UPDATE fichiers SET archive_le = ? WHERE id = ? AND origine = 'admin'")
		.bind(oui ? Date.now() : null, id)
		.run();
/** Efface pour de bon. Refusé tant qu'un carton, ou l'une de ses versions, s'en sert. */
export async function effacerFichier(f: Range): Promise<void> {
	if (f.usages) {
		throw new Refus("Un carton utilise ce fichier ou en garde une version. Archivez-le plutôt.");
	}
	await env.DB.prepare("DELETE FROM fichiers WHERE id = ? AND origine = 'admin'").bind(f.id).run();
}

/** Protégée par admin.tsx, qui la monte. */
export const bibliotheque = new Hono<Env>();
const ICI = "/admin/bibliotheque";

bibliotheque.get("/", async (c) => {
	const q = c.req.query("q") ?? "",
		dossier = c.req.query("dossier") ?? "",
		archives = c.req.query("archives") !== undefined;
	const [r, reglages] = await Promise.all([
		chercherFichiers({ q, dossier, archives, page: Number(c.req.query("page")) || 1 }),
		lireReglages(),
	]);
	return afficher(
		c,
		<PageBibliotheque
			{...r}
			q={q}
			dossier={dossier}
			archives={archives}
			poidsMax={reglages.photo_max}
		/>,
	);
});
/** Une image à la fois : la page en envoie autant qu'on en choisit (public/js/bibliotheque.js). */
bibliotheque.post("/", async (c) => {
	try {
		const { envoi, champs } = await lireEnvoi(c),
			lire = (nom: string) => String(champs.get(nom) ?? "");
		const f = await ajouterFichier(envoi, c.var.utilisateur!.prenom, {
			dossier: lire("dossier"),
			evenement: await cartonDe(lire("commande")),
		});
		return c.json({ id: f.id });
	} catch (error) {
		return c.text(raison(error), 422);
	}
});

const fiche = async (c: C) => lireFichier(c.req.param("id") ?? "");
bibliotheque.get("/:id", async (c) => {
	const f = await fiche(c);
	return f ? afficher(c, <FicheFichier f={f} />) : c.notFound();
});
bibliotheque.get("/:id/image", async (c) =>
	servir(
		c,
		await env.DB.prepare(`SELECT ${taille(c)} image FROM fichiers WHERE id = ?`)
			.bind(c.req.param("id"))
			.first<string>("image"),
		"private, max-age=86400",
	),
);
bibliotheque.post("/:id", async (c) => {
	const f = await fiche(c);
	if (!f) {
		return c.notFound();
	}
	const saisie = (await c.req.parseBody()) as Formulaire;
	try {
		const suite = texte(saisie, "suite");
		if (suite === "effacer") {
			await effacerFichier(f);
			message(c, `« ${f.nom} » est supprimé.`);
			return c.redirect(ICI, 303);
		}
		if (suite === "archiver" || suite === "ressortir") {
			await archiverFichier(f.id, suite === "archiver");
			message(c, suite === "archiver" ? "Fichier archivé." : "Fichier de nouveau proposé.");
		} else {
			await modifierFichier(f, {
				nom: texte(saisie, "nom"),
				dossier: texte(saisie, "dossier"),
				evenement: await cartonDe(texte(saisie, "commande")),
			});
			message(c, "Fichier enregistré.");
		}
	} catch (error) {
		message(c, raison(error), true);
	}
	return c.redirect(`${ICI}/${f.id}`, 303);
});
