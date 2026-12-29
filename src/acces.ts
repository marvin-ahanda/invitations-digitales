/** Qui gère un carton : son créateur, connecté à son compte, et les auxiliaires à qui il le confie par un lien. */
import { env } from "cloudflare:workers";
import type { Context } from "hono";
import { oublierAppareil } from "./comptes.tsx";
import { jour } from "./modele.ts";
import type { Evenement } from "./modele.ts";
import { message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";

type C = Context<Env>;

/** Un événement, lu par quelqu'un qui le gère. */
export interface Gere extends Evenement {
	/** Formule et prénom du créateur : ses limites valent aussi pour ses auxiliaires. */
	formule: string;
	createur: string;
	/** L'auxiliaire qui agit. Rien quand c'est le créateur. */
	auxiliaire: string | null;
	auxiliaire_id: number | null;
	visite: number | null;
	/** Noms de tous les auxiliaires, un par ligne. */
	equipe: string | null;
	/** L'auxiliaire qui l'a supprimé : le carton n'est plus visible que de son créateur, qui peut le restaurer. */
	supprime_par: string | null;
	/** Version du carton que montre l'image pour WhatsApp. */
	version_apercu: number | null;
	/** Une version préparée par le propriétaire du site attend son avis (envoyee) ou sa publication (acceptee). */
	a_valider: string | null;
	/** Réponses d'invités que cette personne n'a pas encore lues. */
	nouvelles: number;
	/** Mots reçus dans le livre d'or. */
	mots: number;
}
/** Cette attente, dans une requête sur evenements. */
export const A_VALIDER =
	"(SELECT statut FROM versions WHERE evenement_id = evenements.id AND statut IN ('envoyee', 'acceptee')) a_valider";
export const nomsEquipe = (e: Gere) => e.equipe?.split("\n") ?? [];
/** Qui agit, tel que l'historique de la commande le nomme. */
export const acteur = (e: Gere) => e.auxiliaire ?? e.createur;

/** Les quatre premiers paramètres des requêtes qui suivent : le code du carton, le compte, l'appareil et l'heure. */
export const cles = (c: C): [string, number, string, number] => [
	c.req.param("code") ?? "",
	c.var.utilisateur?.id ?? 0,
	c.var.appareil ?? "",
	Date.now(),
];
/** Les auxiliaires dont le lien est ouvert sur cet appareil. */
const ICI = "SELECT auxiliaire_id FROM appareils WHERE empreinte = ?3 AND expire_le > ?4";
/** Condition sur un événement : cette personne le gère. */
export const JE_GERE = `(utilisateur_id = ?2 OR (supprime_par IS NULL AND evenements.id IN (SELECT evenement_id FROM auxiliaires WHERE id IN (${ICI}))))`;
/** Condition sur ce qui dépend de l'événement de l'adresse : ses invités, ses auxiliaires, son journal. */
export const DE_CE_CARTON = `evenement_id = (SELECT id FROM evenements WHERE code = ?1 AND ${JE_GERE})`;

const VISITE = 5 * 60_000;
/**
 * L'événement de l'adresse, si cette personne le gère. Chaque aller-retour vers la base coûte de l'attente et
 * du calcul : les autres lectures dont la page a besoin partent en même temps.
 */
export async function lireGere(
	c: C,
	...autres: Array<D1PreparedStatement>
): Promise<{ e: Gere | null; autres: Array<D1Result> }> {
	const [evenement, ...reste] = await env.DB.batch([
		env.DB.prepare(
			`SELECT evenements.*, formule, prenom createur, a.id auxiliaire_id, a.nom auxiliaire, a.vu_le visite,
			(SELECT version FROM apercus WHERE evenement_id = evenements.id) version_apercu, ${A_VALIDER},
			(SELECT COUNT(*) FROM alertes WHERE evenement_id = evenements.id AND le > COALESCE(a.alertes_vues, evenements.alertes_vues)) nouvelles,
			(SELECT COUNT(*) FROM livre_or WHERE evenement_id = evenements.id AND NOT masque) mots,
			(SELECT group_concat(nom, char(10)) FROM auxiliaires WHERE evenement_id = evenements.id) equipe
			FROM evenements JOIN utilisateurs u ON u.id = utilisateur_id
			LEFT JOIN auxiliaires a ON a.evenement_id = evenements.id AND a.id IN (${ICI})
				AND utilisateur_id <> ?2 AND supprime_par IS NULL
			WHERE code = ?1 AND (utilisateur_id = ?2 OR a.id IS NOT NULL) LIMIT 1`,
		).bind(...cles(c)),
		...autres,
	]);
	const e = (evenement.results[0] ?? null) as Gere | null;
	if (e?.auxiliaire_id && Date.now() - (e.visite ?? 0) > VISITE) {
		await env.DB.prepare("UPDATE auxiliaires SET vu_le = ? WHERE id = ?")
			.bind(Date.now(), e.auxiliaire_id)
			.run();
	}
	return { e, autres: reste };
}
export const monEvenement = async (c: C) => (await lireGere(c)).e;
/** Pour le seul créateur : choisir ses auxiliaires, restaurer le carton, le dupliquer dans son compte. */
export async function monCarton(c: C): Promise<Gere | null> {
	const e = await monEvenement(c);
	return e?.auxiliaire_id ? null : e;
}

/** Cette personne gère-t-elle cet événement ? Pour les pages des invités, qui le lisent sans le demander. */
export const jeGere = async (c: C, id: number) =>
	!!(await env.DB.prepare(`SELECT 1 FROM evenements WHERE id = ?1 AND ${JE_GERE}`)
		.bind(id, ...cles(c).slice(1))
		.first());

/**
 * Un auxiliaire sans compte dont l'accès a pris fin (il a été retiré, ou son lien a changé) : on lui dit quoi
 * faire, au lieu d'une page introuvable. Rien pour les autres.
 */
export async function accesPerdu(c: C): Promise<Response | null> {
	if (c.var.utilisateur || !c.var.appareil || !/^\/(evenements|entree)\b/.test(c.req.path)) {
		return null;
	}
	const reste = await env.DB.prepare(`SELECT 1 FROM evenements WHERE ${JE_GERE} LIMIT 1`)
		.bind(...cles(c))
		.first();
	if (reste) {
		return null;
	}
	oublierAppareil(c);
	message(
		c,
		"Aucun carton ne vous est confié sur cet appareil. Rouvrez votre lien d'auxiliaire, ou demandez-en un nouveau.",
		true,
	);
	return c.redirect("/compte/connexion", 303);
}

export type Action =
	| "rejoint"
	| "carton"
	| "publie"
	| "depublie"
	| "photo"
	| "galerie"
	| "version"
	| "tables"
	| "style"
	| "ajout"
	| "modif"
	| "retrait"
	| "envoi"
	| "entree"
	| "livre"
	| "merci"
	| "supprime";
export interface LigneJournal {
	jour: string;
	auteur: string;
	action: Action;
	nombre: number;
	noms: string;
	le: number;
}
/** Note ce que cette personne vient de faire. Rien à noter tant que le créateur est seul. */
export async function noter(
	e: Gere,
	action: Action,
	{ nombre = 1, noms = "", le = Date.now() }: Partial<LigneJournal> = {},
): Promise<void> {
	if (e.equipe) {
		await env.DB.prepare(
			`INSERT INTO journal (evenement_id, jour, auteur, action, nombre, noms, le) VALUES (?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT DO UPDATE SET nombre = nombre + excluded.nombre, le = excluded.le,
			noms = substr(iif(noms = '' OR excluded.noms = '', noms || excluded.noms, noms || ', ' || excluded.noms), 1, 300)`,
		)
			.bind(e.id, jour(0, e.fuseau), e.auxiliaire ?? "", action, nombre, noms, le)
			.run();
	}
}
/** Quelqu'un d'autre a-t-il enregistré le carton depuis qu'on a ouvert le formulaire ? */
export const modifiePar = (e: Gere, depuis: number) =>
	env.DB.prepare(
		"SELECT auteur FROM journal WHERE evenement_id = ? AND action = 'carton' AND auteur <> ? AND le > ? ORDER BY le DESC LIMIT 1",
	)
		.bind(e.id, e.auxiliaire ?? "", depuis)
		.first<string>("auteur");
