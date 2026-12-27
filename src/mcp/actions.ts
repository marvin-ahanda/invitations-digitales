/**
 * Fait agir un outil : contrôle, accord de l'administrateur quand il en faut un, journal. Tout passe par ici, que
 * l'opération parte d'un assistant ou de son approbation sur le site.
 */
import { env } from "cloudflare:workers";
import { raison } from "../fichiers.ts";
import { jeton } from "../modele.ts";
import type { Connexion } from "../oauth.tsx";
import { OUTILS_CARTONS } from "./cartons.ts";
import { OUTILS_CLIENTS } from "./clients.ts";
import { OUTILS_CREATIONS } from "./creations.ts";
import { outil } from "./commun.ts";
import type { Contexte, Outil, Resultat } from "./commun.ts";
import { OUTILS_INVITES } from "./invites.ts";
import { z } from "zod";

export const DUREE_DEMANDE = 24 * 3_600_000;
/** Celui pour qui l'outil agit. */
export type Acteur = Pick<Connexion, "id" | "fournisseur" | "prenom">;

export type Statut = "attente" | "faite" | "refusee" | "echouee";
export interface Demande {
	id: string;
	connexion_id: number;
	outil: string;
	arguments: string;
	phrase: string;
	statut: Statut;
	resultat: string;
	cree_le: number;
	expire_le: number;
}

const OUTILS_SUIVI = [
	outil(
		"get_confirmation",
		"Suivre une demande d'accord",
		"Dit si l'administrateur a approuvé une opération sensible, et ce qu'elle a donné. status : attente, faite, refusee, echouee, expiree.",
		{ confirmation_id: z.string().max(20) },
		"lecture",
		async (a) => {
			const d = await env.DB.prepare("SELECT * FROM mcp_demandes WHERE id = ?")
				.bind(a.confirmation_id)
				.first<Demande>();
			return {
				donnees: d
					? {
							confirmation_id: d.id,
							operation: d.phrase,
							status: d.statut === "attente" && d.expire_le < Date.now() ? "expiree" : d.statut,
							result: d.resultat,
						}
					: { confirmation_id: a.confirmation_id, status: "inconnue" },
			};
		},
	),
	outil(
		"list_assistant_log",
		"Journal des assistants",
		"Les dernières opérations faites par Claude ou Grok : outil, ressource, résultat, risque, accord.",
		{ page: z.number().int().min(1).max(1000).optional() },
		"lecture",
		async (a) => {
			const { results } = await env.DB.prepare(
				"SELECT id, fournisseur provider, auteur admin, outil tool, parametres parameters, ressource resource, risque risk, resultat result, erreur error, confirmation, le at FROM mcp_journal ORDER BY id DESC LIMIT 50 OFFSET ?",
			)
				.bind(((a.page ?? 1) - 1) * 50)
				.all<{ at: number }>();
			return {
				donnees: {
					operations: results.map((j) => ({ ...j, at: new Date(j.at).toISOString() })),
				},
			};
		},
	),
];

export const OUTILS: Array<Outil> = [
	...OUTILS_CLIENTS,
	...OUTILS_CREATIONS,
	...OUTILS_CARTONS,
	...OUTILS_INVITES,
	...OUTILS_SUIVI,
];
export const parNom = new Map(OUTILS.map((o) => [o.nom, o]));

// ---------- Journal ----------

/** Ces valeurs identifient une personne, ou n'ont rien à faire dans un journal. */
const MASQUES = new Set([
	"data",
	"list",
	"phone",
	"contact",
	"offline_payment_instructions",
	"whatsapp_message",
]);
/** Les paramètres, sans contenu de fichier, coordonnées ni textes longs. */
export function assainir(a: Record<string, unknown>): string {
	return JSON.stringify(a, (cle, v: unknown) => {
		if (MASQUES.has(cle)) {
			return "(masqué)";
		}
		if (typeof v !== "string") {
			return v;
		}
		// Une adresse peut contenir une clé d'accès : seul le site est gardé. Une recherche peut être un numéro ou un e-mail.
		if (cle === "url") {
			return URL.canParse(v) ? new URL(v).hostname : "(adresse)";
		}
		if (cle === "query" && (v.includes("@") || v.replaceAll(/\D/g, "").length > 6)) {
			return "(coordonnées)";
		}
		return v.length > 120 ? `${v.slice(0, 120)}…` : v;
	}).slice(0, 2000);
}
type Issue = "fait" | "refus" | "erreur" | "a_confirmer";
const consigner = (
	q: Acteur,
	o: Outil,
	a: Record<string, unknown>,
	issue: Issue,
	x: { ressource?: string | undefined; erreur?: string; confirmation?: string } = {},
) =>
	env.DB.prepare(
		`INSERT INTO mcp_journal (connexion_id, fournisseur, auteur, outil, parametres, ressource, risque, resultat, erreur, confirmation, le)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
	).bind(
		q.id,
		q.fournisseur,
		q.prenom,
		o.nom,
		assainir(a),
		x.ressource ?? "",
		o.risque,
		issue,
		(x.erreur ?? "").slice(0, 300),
		x.confirmation ?? "",
		Date.now(),
	);

const PANNE = "Une erreur est survenue sur le site. Rien n'indique que l'opération a été faite.";
/** Un refus rend sa phrase. Une vraie panne est notée dans les journaux du serveur, jamais montrée. */
function motif(error: unknown): { phrase: string; issue: Issue } {
	try {
		return { phrase: raison(error), issue: "refus" };
	} catch {
		console.error(error);
		return { phrase: PANNE, issue: "erreur" };
	}
}
export type Reponse = Resultat | { refus: string };

/** Un assistant demande une opération. */
export async function agir(
	o: Outil,
	a: Record<string, unknown>,
	q: Acteur,
	origine: string,
): Promise<Reponse> {
	const x: Contexte = { auteur: `${q.prenom}, avec ${q.fournisseur}`, origine };
	try {
		const phrase = (await o.confirmer?.(a as never, x)) ?? null;
		if (phrase) {
			const id = jeton(12);
			await env.DB.batch([
				env.DB.prepare(
					"INSERT INTO mcp_demandes (id, connexion_id, outil, arguments, phrase, cree_le, expire_le) VALUES (?, ?, ?, ?, ?, ?, ?)",
				).bind(id, q.id, o.nom, JSON.stringify(a), phrase, Date.now(), Date.now() + DUREE_DEMANDE),
				consigner(q, o, a, "a_confirmer", { confirmation: "demandee", ressource: `Demande ${id}` }),
			]);
			return {
				donnees: {
					status: "a_confirmer",
					done: false,
					confirmation_id: id,
					operation: phrase,
					approve_at: `${origine}/admin/assistants#demandes`,
					expires: new Date(Date.now() + DUREE_DEMANDE).toISOString(),
					next: "Rien n'est fait. Donnez ce lien à l'administrateur : lui seul peut approuver, sur le site. get_confirmation dira ensuite le résultat.",
				},
			};
		}
		const r = await o.faire(a as never, x);
		await consigner(q, o, a, "fait", { ressource: r.ressource }).run();
		return r;
	} catch (error) {
		const m = motif(error);
		await consigner(q, o, a, m.issue, { erreur: m.phrase }).run();
		return { refus: m.phrase };
	}
}

/** L'administrateur répond à une demande. Rend la phrase à lui montrer. */
export async function trancher(
	id: string,
	accord: boolean,
	admin: string,
	origine: string,
): Promise<{ phrase: string; bien: boolean }> {
	// Prise d'abord : deux touchers n'exécutent pas deux fois.
	const d = await env.DB.prepare(
		`UPDATE mcp_demandes SET statut = ? WHERE id = ? AND statut = 'attente' AND expire_le > ?
		AND connexion_id IN (SELECT id FROM mcp_connexions WHERE revoque_le IS NULL) RETURNING *,
		(SELECT fournisseur FROM mcp_connexions WHERE id = connexion_id) fournisseur`,
	)
		.bind(accord ? "faite" : "refusee", id, Date.now())
		.first<Demande & { fournisseur: string }>();
	const o = d && parNom.get(d.outil);
	if (!d || !o) {
		return { phrase: "Cette demande n'attend plus de réponse.", bien: false };
	}
	const a = JSON.parse(d.arguments) as Record<string, unknown>,
		q: Acteur = { id: d.connexion_id, fournisseur: d.fournisseur, prenom: admin };
	// Les arguments ont servi : ils ne sont pas gardés.
	const clore = (statut: Statut, resultat: string) =>
		env.DB.prepare(
			"UPDATE mcp_demandes SET statut = ?, resultat = ?, arguments = '{}' WHERE id = ?",
		).bind(statut, resultat, id);
	if (!accord) {
		await env.DB.batch([
			clore("refusee", "Refusée par l'administrateur."),
			consigner(q, o, a, "refus", { confirmation: "refusee", ressource: `Demande ${id}` }),
		]);
		return { phrase: "Demande refusée. Rien n'a été fait.", bien: true };
	}
	const x: Contexte = { auteur: `${admin}, avec ${d.fournisseur}`, origine, approuve: true };
	try {
		// La situation a pu changer depuis : ce qui a été lu doit être ce qui se fait.
		if ((await o.confirmer?.(a as never, x)) !== d.phrase) {
			const phrase = "La situation a changé depuis cette demande : rien n'a été fait. Refaites-la.";
			await env.DB.batch([
				clore("echouee", phrase),
				consigner(q, o, a, "refus", { erreur: phrase, confirmation: "donnee" }),
			]);
			return { phrase, bien: false };
		}
		const r = await o.faire(a as never, x);
		await env.DB.batch([
			clore("faite", JSON.stringify(r.donnees).slice(0, 2000)),
			consigner(q, o, a, "fait", { ressource: r.ressource, confirmation: "donnee" }),
		]);
		return { phrase: "Opération approuvée et faite.", bien: true };
	} catch (error) {
		const m = motif(error);
		await env.DB.batch([
			clore("echouee", m.phrase),
			consigner(q, o, a, m.issue, { erreur: m.phrase, confirmation: "donnee" }),
		]);
		return { phrase: m.phrase, bien: false };
	}
}
