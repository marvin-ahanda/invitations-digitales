/** Le plan de table : créer les tables, y placer les invités. La page se dessine dans public/js/tables.js. */
import { env } from "cloudflare:workers";
import type { Context } from "hono";
import { noter } from "./acces.ts";
import type { Gere } from "./acces.ts";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";

export const MAX_TABLES = 150;
export const MAX_PLACES = 60;

/** Les tables écrites à la main chez les invités entrent dans le plan. */
const adopter = (id: number) =>
	env.DB.prepare(
		`INSERT OR IGNORE INTO plan_tables (evenement_id, nom, places)
		SELECT ?1, numero_table, MAX(10, MIN(SUM(places), ${MAX_PLACES})) FROM invites i WHERE evenement_id = ?1 AND numero_table <> ''
		AND NOT EXISTS (SELECT 1 FROM plan_tables t WHERE t.evenement_id = ?1 AND t.nom = i.numero_table)
		GROUP BY numero_table COLLATE NOCASE LIMIT ${MAX_TABLES}`,
	).bind(id);
/** Écrit par la base en une seule valeur : 1 000 invités ne coûtent presque aucun calcul au site. */
const lire = (id: number) =>
	env.DB.prepare(
		`SELECT json_object(
			'visibles', (SELECT tables_visibles FROM evenements WHERE id = ?1),
			'tables', (SELECT json_group_array(json_array(id, nom, places, reservee)) FROM (SELECT * FROM plan_tables WHERE evenement_id = ?1 ORDER BY id)),
			'invites', (SELECT json_group_array(json_array(id, nom, places, reponse, presents, tab)) FROM
				(SELECT i.*, t.id tab FROM invites i LEFT JOIN plan_tables t ON t.evenement_id = ?1 AND t.nom = numero_table
				WHERE i.evenement_id = ?1 ORDER BY i.nom COLLATE NOCASE))) plan`,
	).bind(id);
/** Le plan entier, en JSON. */
export async function lirePlan(id: number): Promise<string> {
	const [, plan] = await env.DB.batch([adopter(id), lire(id)]);
	return (plan.results[0] as { plan: string }).plan;
}

const entier = (s: string, max: number) => {
	const n = Math.trunc(Number(s));
	return n >= 1 && n <= max ? n : 0;
};
const DEJA = "Une autre table porte déjà ce nom.";

/** Une action sur le plan. Rend ce qui ne va pas, ou rien. */
async function agir(e: Gere, action: string, f: Formulaire): Promise<string | null> {
	const { DB } = env,
		id = Number(texte(f, "id")) || 0,
		nom = texte(f, "nom").replaceAll(/\s+/g, " "),
		places = entier(texte(f, "places"), MAX_PLACES);
	if (action === "ajouter" || action === "changer") {
		if (!nom || nom.length > 40) {
			return "Donnez un nom à la table, en 40 caractères au plus.";
		}
		if (!places) {
			return `Indiquez entre 1 et ${MAX_PLACES} places.`;
		}
	}
	if (action === "ajouter") {
		const nombre = entier(texte(f, "nombre") || "1", MAX_TABLES);
		if (!nombre) {
			return `Indiquez entre 1 et ${MAX_TABLES} tables.`;
		}
		const { results } = await DB.prepare("SELECT nom FROM plan_tables WHERE evenement_id = ?")
			.bind(e.id)
			.all<{ nom: string }>();
		if (results.length + nombre > MAX_TABLES) {
			return `Un plan compte ${MAX_TABLES} tables au plus.`;
		}
		const pris = new Set(results.map((t) => t.nom.toLowerCase())),
			noms: Array<string> = [];
		if (nombre === 1 && !pris.has(nom.toLowerCase())) {
			noms.push(nom);
		} else {
			// « Table » trois fois : Table 1, Table 2, Table 3, à la suite de celles qui existent.
			for (let n = 1; noms.length < nombre; n++) {
				if (!pris.has(`${nom} ${n}`.toLowerCase())) {
					noms.push(`${nom} ${n}`);
				}
			}
		}
		await DB.prepare(
			"INSERT OR IGNORE INTO plan_tables (evenement_id, nom, places, reservee) SELECT ?, value, ?, ? FROM json_each(?)",
		)
			.bind(e.id, places, texte(f, "reservee") ? 1 : 0, JSON.stringify(noms))
			.run();
	} else if (action === "changer") {
		const autre = await DB.prepare(
			"SELECT 1 FROM plan_tables WHERE evenement_id = ? AND nom = ? AND id <> ?",
		)
			.bind(e.id, nom, id)
			.first();
		if (autre) {
			return DEJA;
		}
		await DB.batch([
			DB.prepare(
				`UPDATE invites SET numero_table = ?3 WHERE evenement_id = ?1
				AND numero_table = (SELECT nom FROM plan_tables WHERE id = ?2 AND evenement_id = ?1) COLLATE NOCASE`,
			).bind(e.id, id, nom),
			DB.prepare(
				"UPDATE plan_tables SET nom = ?, places = ?, reservee = ? WHERE id = ? AND evenement_id = ?",
			).bind(nom, places, texte(f, "reservee") ? 1 : 0, id, e.id),
		]);
	} else if (action === "supprimer") {
		await DB.batch([
			DB.prepare(
				`UPDATE invites SET numero_table = '' WHERE evenement_id = ?1
				AND numero_table = (SELECT nom FROM plan_tables WHERE id = ?2 AND evenement_id = ?1) COLLATE NOCASE`,
			).bind(e.id, id),
			DB.prepare("DELETE FROM plan_tables WHERE id = ? AND evenement_id = ?").bind(id, e.id),
		]);
	} else if (action === "placer") {
		// [[invité, table], …] ; sans table, l'invité redevient à placer.
		const lus = texte(f, "choix");
		let paires: Array<[number, number]>;
		try {
			paires = (JSON.parse(lus) as Array<[unknown, unknown]>).map(([i, t]) => [
				Number(i) || 0,
				Number(t) || 0,
			]);
		} catch {
			return "Ce placement n'a pas été compris.";
		}
		if (!paires.length) {
			return "Choisissez au moins un invité.";
		}
		// Autant que les tables peuvent en recevoir.
		if (paires.length > MAX_TABLES * MAX_PLACES) {
			return "Placez moins d'invités à la fois.";
		}
		await DB.prepare(
			`UPDATE invites SET numero_table = COALESCE(j.nom, '') FROM
			(SELECT value->>0 invite, t.nom FROM json_each(?2) LEFT JOIN plan_tables t ON t.id = value->>1 AND t.evenement_id = ?1) j
			WHERE invites.id = j.invite AND evenement_id = ?1`,
		)
			.bind(e.id, JSON.stringify(paires))
			.run();
	} else if (action === "montrer") {
		await DB.prepare("UPDATE evenements SET tables_visibles = ? WHERE id = ?")
			.bind(texte(f, "oui") === "1" ? 1 : 0, e.id)
			.run();
	} else {
		return "Action inconnue.";
	}
	return null;
}

/** Fait ce que demande la page, puis lui rend le plan tel qu'il est : quelqu'un d'autre a pu le changer. */
export async function changerPlan(c: Context<Env>, e: Gere): Promise<Response> {
	const refus = await agir(e, c.req.param("action") ?? "", (await c.req.parseBody()) as Formulaire);
	if (refus) {
		return c.text(refus, 422);
	}
	await noter(e, "tables");
	return c.body(await lirePlan(e.id), 200, { "Content-Type": "application/json" });
}
