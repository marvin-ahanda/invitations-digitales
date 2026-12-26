/** La liste des invités dans la base : ajouts sans doublon ni dépassement, modifications, export. */
import { env } from "cloudflare:workers";
import { format, jeton } from "./modele.ts";
import type { Evenement, Invite } from "./modele.ts";
import { Presents } from "./saisie.ts";
import type { SaisieInvite } from "./saisie.ts";

/** Les accompagnateurs sur une même invitation sont réservés au forfait qui les gère. */
export const SEUL =
	"Votre forfait prévoit une personne par invitation : ajoutez chaque accompagnateur à part.";

/** Le nom de qui, dans la liste, est la même personne : même numéro, ou même nom quand l'un des deux n'a pas de numéro. */
export const doublon = (id: number, i: Pick<SaisieInvite, "cle_nom" | "cle_tel">, sauf = 0) =>
	env.DB.prepare(
		`SELECT nom FROM invites WHERE evenement_id = ?1 AND id <> ?4 AND ((?3 <> '' AND cle_tel = ?3)
			OR (cle_nom = ?2 AND (cle_tel = '' OR ?3 = ''))) LIMIT 1`,
	)
		.bind(id, i.cle_nom, i.cle_tel, sauf)
		.first<string>("nom");

/** Retire d'une liste les personnes déjà inscrites, ou écrites deux fois. */
export async function nouveaux(id: number, lus: Array<SaisieInvite>): Promise<Array<SaisieInvite>> {
	const presents = new Presents();
	const { results } = await env.DB.prepare(
		"SELECT cle_nom, cle_tel FROM invites WHERE evenement_id = ?",
	)
		.bind(id)
		.all<Pick<SaisieInvite, "cle_nom" | "cle_tel">>();
	for (const i of results) {
		presents.ajouter(i);
	}
	return lus.filter((i) => {
		const nouveau = !presents.connait(i);
		presents.ajouter(i);
		return nouveau;
	});
}
export const compterPersonnes = (invites: Array<Pick<SaisieInvite, "places">>) =>
	invites.reduce((n, i) => n + i.places, 0);

/** Ajoute tous ces invités, ou aucun si la capacité du forfait serait dépassée. */
export async function inscrire(id: number, invites: Array<SaisieInvite>): Promise<boolean> {
	// Un seul paramètre JSON : D1 limite une requête à 100 paramètres.
	const r = await env.DB.prepare(
		`INSERT INTO invites (evenement_id, jeton, nom, telephone, places, numero_table, cherche, cle_nom, cle_tel)
		SELECT ?1, value->>'jeton', value->>'nom', value->>'telephone', value->>'places', value->>'numero_table', value->>'cherche', value->>'cle_nom', value->>'cle_tel'
		FROM json_each(?2) WHERE (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?1) + ?3
			<= (SELECT capacite FROM evenements WHERE id = ?1)`,
	)
		.bind(
			id,
			JSON.stringify(invites.map((i) => ({ ...i, jeton: jeton(16) }))),
			compterPersonnes(invites),
		)
		.run();
	return r.meta.changes > 0;
}

/** Une réponse choisie par l'organisateur : « attente », « non » ou le nombre de personnes présentes. */
export function lireReponse(choix: string, places: number) {
	const presents = Math.max(0, Math.min(Math.trunc(Number(choix)) || 0, places));
	return { presents, reponse: presents ? "oui" : choix === "non" ? "non" : "attente" } as const;
}
/** Enregistre un invité. Faux si ses places dépasseraient la capacité du forfait. */
export async function changerInvite(
	ancien: Pick<Invite, "id" | "evenement_id" | "libre">,
	i: SaisieInvite,
	{ reponse, presents }: ReturnType<typeof lireReponse>,
): Promise<boolean> {
	// Qui a répondu « non » par le lien commun ne prend aucune place. Un nombre fixé par l'organisateur le devient pour l'invité.
	const places = ancien.libre && reponse === "non" ? 0 : i.places;
	const r = await env.DB.prepare(
		`UPDATE invites SET nom = ?1, telephone = ?2, places = ?3, numero_table = ?4, cherche = ?9, arrives = MIN(arrives, ?3),
			repondu_le = CASE WHEN reponse = ?5 AND presents = ?6 THEN repondu_le ELSE ?7 END, reponse = ?5, presents = ?6,
			cle_nom = ?10, cle_tel = ?11, libre = iif(?3 IN (0, places), libre, 0) WHERE id = ?8 AND (?3 <= places OR ?3 +
			(SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?12 AND id <> ?8) <= (SELECT capacite FROM evenements WHERE id = ?12))`,
	)
		.bind(
			i.nom,
			i.telephone,
			places,
			i.numero_table,
			reponse,
			presents,
			reponse === "attente" ? null : Date.now(),
			ancien.id,
			i.cherche,
			i.cle_nom,
			i.cle_tel,
			ancien.evenement_id,
		)
		.run();
	return r.meta.changes > 0;
}

/** Empêche Excel d'exécuter un texte saisi par un invité. */
export const cellule = (saisi: string) => {
	const s = /^(?:[=@\t\r]|[+-](?![\d\s]+$))/.test(saisi) ? `'${saisi}` : saisi;
	return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
type LigneExport = [
	string,
	string,
	number,
	string,
	string,
	number | null,
	number,
	number,
	string,
	string,
];
/** La liste entière, à ouvrir dans Excel. */
export async function csvInvites(
	e: Pick<Evenement, "id" | "code" | "fuseau">,
	origine: string,
): Promise<string> {
	const lignes = await env.DB.prepare(
		`SELECT nom, telephone, places, numero_table, CASE reponse WHEN 'oui' THEN 'Présent' WHEN 'non' THEN 'Absent' ELSE 'En attente' END,
			repondu_le, presents, arrives, message, jeton FROM invites WHERE evenement_id = ? ORDER BY nom COLLATE NOCASE`,
	)
		.bind(e.id)
		.raw<LigneExport>();
	// Le suédois écrit « 2027-02-21 15:00 », qu'Excel reconnaît comme une date.
	const quand = format("sv-SE", {
		timeZone: e.fuseau,
		dateStyle: "short",
		timeStyle: "short",
	});
	let csv = "\uFEFFNom;Téléphone;Places;Table;Réponse;Répondu le;Présents;Arrivés;Message;Lien\r\n";
	for (const [nom, tel, places, table, reponse, le, presents, arrives, mot, cle] of lignes) {
		csv += `${cellule(nom)};${cellule(tel)};${places};${cellule(table)};${reponse};${le ? quand.format(le) : ""};${presents};${arrives};${cellule(mot)};${origine}/i/${e.code}/${cle}\r\n`;
	}
	return csv;
}
