/** Les commandes de création vues par l'administration : filtres, indicateurs et export. */
import { env } from "cloudflare:workers";
import { PAIEMENTS } from "../forfaits.ts";
import { sansAccents } from "../modele.ts";
import type { Creation } from "./base.ts";
import { ETAPES, GENRES, questionsDe, TOUTES_OFFRES, TYPES } from "./offres.ts";
import type { Etape, Genre, Offre } from "./offres.ts";

const aux = (...etapes: Array<Etape>) =>
	`EXISTS (SELECT 1 FROM creation_taches WHERE creation_id = c.id AND etape IN (${etapes.map((x) => `'${x}'`).join(", ")}))`;
const devis = (etat: string) =>
	`EXISTS (SELECT 1 FROM creation_devis WHERE creation_id = c.id AND etat = '${etat}')`;
const correction = (etat: string) =>
	`EXISTS (SELECT 1 FROM creation_corrections k JOIN creation_taches t ON t.id = k.tache_id WHERE t.creation_id = c.id AND k.etat = '${etat}')`;
/** Chaque indicateur est aussi un filtre : on touche le chiffre pour voir les commandes qu'il compte. */
export const INDICATEURS = {
	recues: ["Demandes reçues", "1"],
	a_etablir: [
		"Devis à établir",
		`(${aux("new_request", "under_review")} OR ${correction("devis")}) AND NOT ${devis("envoye")}`,
	],
	en_attente: ["Devis en attente de réponse", devis("envoye")],
	acceptes: ["Devis acceptés", "c.prix IS NOT NULL"],
	payees: ["Paiements reçus", "c.paye > 0"],
	production: [
		"En production",
		aux("paid", "awaiting_assets", "assets_received", "in_production", "preview_ready"),
	],
	corrections: [
		"Corrections à traiter",
		`${aux("revision_requested")} AND (${correction("demandee")} OR ${correction("acceptee")})`,
	],
	validation: ["En attente du client", aux("awaiting_client_approval")],
	a_livrer: ["Livraisons à effectuer", aux("final_version_ready")],
	livrees: ["Livrées", aux("delivered", "completed")],
} as const satisfies Record<string, readonly [string, string]>;
export type Indicateur = keyof typeof INDICATEURS;

export interface Filtres {
	vue: Offre | "";
	etat: Indicateur | "";
	etape: Etape | "";
	paiement: string;
	type: string;
	/** « musique:makossa » ou « video:royal ». */
	style: string;
	du: string;
	au: string;
	min: string;
	max: string;
	q: string;
}
/** Tous les styles des deux prestations, pour le filtre. */
export const STYLES: Record<string, string> = Object.fromEntries(
	GENRES.flatMap((g) =>
		Object.entries(questionsDe(g)[g === "musique" ? "univers" : "style"].choix ?? {}).map(
			([cle, x]) => [`${g}:${cle}`, x.nom],
		),
	),
);
export const TOUS_TYPES: Record<string, string> = Object.assign(
	{},
	...TOUTES_OFFRES.map((o) => TYPES[o]),
) as Record<string, string>;

/** Garde ce qui a un sens dans une adresse ou une demande d'assistant, et oublie le reste. */
export function lireFiltres(lire: (cle: string) => string | undefined): Filtres {
	const s = (cle: string) => (lire(cle) ?? "").trim(),
		parmi = <T extends string>(cle: string, permis: object) =>
			(Object.hasOwn(permis, s(cle)) ? s(cle) : "") as T | "",
		date = (cle: string) => (/^20\d\d-\d\d-\d\d$/.test(s(cle)) ? s(cle) : ""),
		somme = (cle: string) => (/^\d{1,9}$/.test(s(cle)) ? s(cle) : "");
	return {
		vue: TOUTES_OFFRES.find((o) => o === s("vue")) ?? "",
		etat: parmi<Indicateur>("etat", INDICATEURS),
		etape: parmi<Etape>("etape", ETAPES),
		paiement: parmi("paiement", PAIEMENTS),
		type: parmi("type", TOUS_TYPES),
		style: parmi("style", STYLES),
		du: date("du"),
		au: date("au"),
		min: somme("min"),
		max: somme("max"),
		q: s("q").slice(0, 80),
	};
}
/** Un jour de Douala, en millisecondes. */
const debut = (jour: string) => Date.parse(`${jour}T00:00+01:00`);
function conditions(f: Partial<Filtres>): { sql: string; valeurs: Array<string | number> } {
	const sql = ["1"],
		valeurs: Array<string | number> = [],
		ajouter = (condition: string, ...v: Array<string | number>) => {
			sql.push(condition);
			valeurs.push(...v);
		};
	if (f.vue) {
		ajouter("c.offre = ?", f.vue);
	}
	if (f.etat) {
		ajouter(INDICATEURS[f.etat][1]);
	}
	if (f.etape) {
		ajouter(aux(f.etape));
	}
	if (f.paiement) {
		ajouter("c.paiement = ?", f.paiement);
	}
	if (f.type) {
		ajouter("c.type = ?", f.type);
	}
	if (f.style) {
		const [genre, cle] = f.style.split(":");
		ajouter(
			`EXISTS (SELECT 1 FROM creation_taches WHERE creation_id = c.id AND genre = ? AND json_extract(brief, '$.${genre === "musique" ? "univers" : "style"}') = ?)`,
			genre,
			cle,
		);
	}
	if (f.du) {
		ajouter("c.cree_le >= ?", debut(f.du));
	}
	if (f.au) {
		ajouter("c.cree_le < ?", debut(f.au) + 86_400_000);
	}
	if (f.min) {
		ajouter("COALESCE(c.prix, c.prix_depart) >= ?", Number(f.min));
	}
	if (f.max) {
		ajouter("COALESCE(c.prix, c.prix_depart) <= ?", Number(f.max));
	}
	if (f.q) {
		ajouter("instr(c.cherche, ?)", sansAccents(f.q));
	}
	return { sql: sql.map((x) => `(${x})`).join(" AND "), valeurs };
}

export type LigneAdmin = Creation & { etapes: string; attente: number; trouves: number };
/** Les commandes, celles qui ont du nouveau d'abord, puis les dernières qui ont bougé. */
export async function listerCreations(
	f: Partial<Filtres>,
	{ page = 1, parPage = 50 }: { page?: number; parPage?: number } = {},
): Promise<{ lignes: Array<LigneAdmin>; trouves: number; page: number; pages: number }> {
	const { sql, valeurs } = conditions(f);
	const { results } = await env.DB.prepare(
		`SELECT c.*, (SELECT group_concat(etape) FROM (SELECT etape FROM creation_taches WHERE creation_id = c.id ORDER BY genre)) etapes,
			EXISTS (SELECT 1 FROM creation_paiements WHERE creation_id = c.id AND statut = 'pending' AND prestataire = 'manuel') attente,
			COUNT(*) OVER () trouves
		FROM creations c WHERE ${sql} ORDER BY nouveau_admin DESC, modifie_le DESC, id DESC LIMIT ? OFFSET ?`,
	)
		.bind(...valeurs, parPage, (page - 1) * parPage)
		.all<LigneAdmin>();
	if (!results.length && page > 1) {
		return listerCreations(f, { parPage });
	}
	const trouves = results[0]?.trouves ?? 0;
	return { lignes: results, trouves, page, pages: Math.max(1, Math.ceil(trouves / parPage)) };
}

export interface Bilan {
	comptes: Record<Indicateur, number>;
	/** Reçu, remboursements déduits, d'après la part de chaque prestation dans chaque paiement. */
	recettes: Record<Genre, number>;
}
/** La part d'une prestation dans l'argent reçu, remboursements déduits. */
const part = (g: Genre) =>
	`CAST(ROUND(COALESCE(SUM(COALESCE(json_extract(p.parts, '$.${g}'), 0) * 1.0 * (p.montant - p.rembourse) / p.montant), 0)) AS INTEGER) ${g}`;
/** Les indicateurs d'une vue. Une commande annulée sans rien payer ne compte que dans les demandes reçues. */
export async function bilanCreations(vue: Filtres["vue"] = ""): Promise<Bilan> {
	const filtre = vue ? "c.offre = ?" : "1",
		avec = (sql: string) => (vue ? env.DB.prepare(sql).bind(vue) : env.DB.prepare(sql));
	const [n, r] = await env.DB.batch([
		avec(
			`SELECT ${Object.entries(INDICATEURS)
				.map(([cle, [, x]]) => `COALESCE(SUM(${x}), 0) ${cle}`)
				.join(", ")} FROM creations c WHERE ${filtre}`,
		),
		avec(
			`SELECT ${GENRES.map(part).join(", ")} FROM creation_paiements p JOIN creations c ON c.id = p.creation_id WHERE p.confirme_le IS NOT NULL AND ${filtre}`,
		),
	]);
	return {
		comptes: n.results[0] as Bilan["comptes"],
		recettes: r.results[0] as Bilan["recettes"],
	};
}
/** Commandes et argent reçu sur une période, par prestation. Les remboursements sont déduits. */
export async function ventesCreations(du: number, au: number) {
	const [n, r] = await env.DB.batch<Record<string, number>>([
		env.DB.prepare(
			`SELECT ${TOUTES_OFFRES.map((o) => `COALESCE(SUM(offre = '${o}'), 0) ${o}`).join(", ")} FROM creations WHERE cree_le >= ? AND cree_le < ?`,
		).bind(du, au),
		env.DB.prepare(
			`SELECT ${GENRES.map(part).join(", ")} FROM creation_paiements p WHERE confirme_le >= ? AND confirme_le < ?`,
		).bind(du, au),
	]);
	const [commandes] = n.results,
		[recu] = r.results;
	return {
		orders: { music: commandes["musique"], video: commandes["video"], pack: commandes["pack"] },
		net_xaf: { music: recu["musique"], video: recu["video"] },
	};
}
/** Ce qui attend l'administration, pour l'accueil de l'administration. */
export const aTraiter = async (parPage = 5) => {
	const { results } = await env.DB.prepare(
		`SELECT c.*, (SELECT group_concat(etape) FROM creation_taches WHERE creation_id = c.id) etapes,
			EXISTS (SELECT 1 FROM creation_paiements WHERE creation_id = c.id AND statut = 'pending' AND prestataire = 'manuel') attente,
			COUNT(*) OVER () trouves
		FROM creations c WHERE nouveau_admin = 1 OR EXISTS (SELECT 1 FROM creation_taches WHERE creation_id = c.id
			AND etape IN ('new_request', 'under_review', 'paid', 'assets_received', 'in_production', 'preview_ready', 'revision_requested', 'final_version_ready'))
		ORDER BY nouveau_admin DESC, modifie_le DESC LIMIT ?`,
	)
		.bind(parPage)
		.all<LigneAdmin>();
	return { lignes: results, trouves: results[0]?.trouves ?? 0 };
};
