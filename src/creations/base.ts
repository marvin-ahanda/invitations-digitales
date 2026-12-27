/**
 * Les créations dans la base : la demande, le devis, le paiement, la création et la livraison. Chaque geste vérifie dans sa
 * propre requête qu'il est encore permis : deux envois en même temps, ou une page restée ouverte, ne changent rien de plus.
 */
import { env } from "cloudflare:workers";
import { fcfa } from "../forfaits.ts";
import type { Paiement as StatutPaiement } from "../forfaits.ts";
import { jeton, sansAccents } from "../modele.ts";
import {
	AVANT_DEVIS,
	AVANT_PAIEMENT,
	avecFichiers,
	CORRECTIONS,
	ETAPES,
	FICHIERS,
	FINIES,
	MANUELLES,
	MAX_PRIX,
	OFFRES,
	resume,
	TYPES,
} from "./offres.ts";
import type { Brief, EtatFichiers, Etape, Genre, Offre, TypeCorrection } from "./offres.ts";

export interface Creation {
	id: number;
	reference: string;
	utilisateur_id: number | null;
	evenement_id: number | null;
	offre: Offre;
	type: string;
	nom_type: string;
	noms: string;
	/** AAAA-MM-JJ, ou rien. */
	date: string;
	description: string;
	client: string;
	whatsapp: string;
	email: string;
	ville: string;
	pays: string;
	prix_depart: number;
	conditions_le: number;
	prix: number | null;
	du: number;
	paye: number;
	rembourse: number;
	paiement: StatutPaiement;
	livraison_le: string;
	nouveau_admin: number;
	nouveau_client: number;
	cree_le: number;
	modifie_le: number;
}
export interface Tache {
	id: number;
	creation_id: number;
	genre: Genre;
	brief: Brief;
	etape: Etape;
	fichiers: EtatFichiers;
	corrections: number;
	modifie_le: number;
}
export interface LigneDevis {
	genre: Genre;
	nom: string;
	prix: number;
}
export interface Devis {
	id: number;
	version: number;
	etat: "brouillon" | "envoye" | "accepte" | "refuse" | "remplace";
	lignes: Array<LigneDevis>;
	total: number;
	corrections: Partial<Record<Genre, number>>;
	complexite: string;
	commentaire: string;
	livraison_le: string;
	motif: string;
	cree_le: number;
	repondu_le: number | null;
}
export interface PaiementCreation {
	id: number;
	reference: string;
	creation_id: number;
	devis_id: number;
	montant: number;
	parts: string;
	devise: string;
	statut: "pending" | "paid" | "failed" | "refunded" | "partially_refunded";
	rembourse: number;
	prestataire: "saspay" | "manuel";
	session: string;
	adresse: string;
	transaction_externe: string;
	cree_le: number;
	confirme_le: number | null;
}
export interface Version {
	id: number;
	tache_id: number;
	numero: number;
	finale: number;
	formats: string;
	commentaire: string;
	avis: "attente" | "acceptee" | "correction" | "remplacee";
	envoye_le: number;
	avis_le: number | null;
}
export interface Correction {
	id: number;
	tache_id: number;
	version_id: number;
	type: TypeCorrection;
	demande: string;
	etat: "demandee" | "acceptee" | "devis" | "refusee" | "faite";
	incluse: number;
	reponse: string;
	cree_le: number;
}
export interface LigneJournal {
	id: number;
	genre: Genre | null;
	cote: "client" | "studio" | "site";
	auteur: string;
	nature: "etape" | "devis" | "paiement" | "message" | "note";
	texte: string;
	le: number;
}
/** Une commande entière. Pour le client, sans les notes ni les devis en préparation. */
export interface Dossier {
	c: Creation;
	taches: Array<Tache>;
	/** Du plus récent au plus ancien. */
	devis: Array<Devis>;
	paiements: Array<PaiementCreation>;
	versions: Array<Version>;
	corrections: Array<Correction>;
	journal: Array<LigneJournal>;
	/** Le carton d'où elle vient, s'il existe encore. */
	carton: { code: string; titre: string } | null;
}

const db = () => env.DB;
const inscrire = (etapes: ReadonlyArray<Etape>) => etapes.map((x) => `'${x}'`).join(", ");
const AVANT = inscrire(AVANT_PAIEMENT);

// ---------- Lire ----------

/** « qui » : le client, à qui la commande doit appartenir. Rien pour l'administration, qui voit tout. */
export async function lireCreation(reference: string, qui?: number): Promise<Dossier | null> {
	const LA = `creation_id = (SELECT id FROM creations WHERE reference = ?1${qui === undefined ? "" : " AND utilisateur_id = ?2"})`,
		cles = qui === undefined ? [reference] : [reference, qui],
		client = qui !== undefined,
		lire = (sql: string) =>
			db()
				.prepare(sql)
				.bind(...cles),
		TACHES = `tache_id IN (SELECT id FROM creation_taches WHERE ${LA})`;
	const [c, t, d, p, v, k, j, e] = await db().batch([
		lire(`SELECT * FROM creations WHERE reference = ?1${client ? " AND utilisateur_id = ?2" : ""}`),
		lire(`SELECT * FROM creation_taches WHERE ${LA} ORDER BY genre`),
		lire(
			`SELECT * FROM creation_devis WHERE ${LA}${client ? " AND etat <> 'brouillon'" : ""} ORDER BY version DESC`,
		),
		lire(`SELECT * FROM creation_paiements WHERE ${LA} ORDER BY id DESC`),
		lire(`SELECT * FROM creation_versions WHERE ${TACHES} ORDER BY id DESC`),
		lire(`SELECT * FROM creation_corrections WHERE ${TACHES} ORDER BY id DESC`),
		lire(
			`SELECT * FROM creation_journal WHERE ${LA}${client ? " AND nature <> 'note'" : ""} ORDER BY id DESC LIMIT 200`,
		),
		lire(
			`SELECT code, titre FROM evenements WHERE id = (SELECT evenement_id FROM creations WHERE reference = ?1${client ? " AND utilisateur_id = ?2" : ""})`,
		),
	]);
	const la = c.results[0] as Creation | undefined;
	return la
		? {
				c: la,
				taches: (t.results as Array<Omit<Tache, "brief"> & { brief: string }>).map((x) => ({
					...x,
					brief: JSON.parse(x.brief) as Brief,
				})),
				devis: (
					d.results as Array<
						Omit<Devis, "lignes" | "corrections"> & { lignes: string; corrections: string }
					>
				).map(({ lignes, corrections, ...x }) => ({
					...x,
					// Ne regarde que l'administration.
					complexite: client ? "" : x.complexite,
					lignes: JSON.parse(lignes) as Array<LigneDevis>,
					corrections: JSON.parse(corrections) as Devis["corrections"],
				})),
				paiements: p.results as Array<PaiementCreation>,
				versions: v.results as Array<Version>,
				corrections: k.results as Array<Correction>,
				journal: j.results as Array<LigneJournal>,
				carton: (e.results[0] as Dossier["carton"] | undefined) ?? null,
			}
		: null;
}
export const devisEn = (d: Pick<Dossier, "devis">, etat: Devis["etat"]) =>
	d.devis.find((x) => x.etat === etat);
/** La création a commencé, ou peut commencer : elle est payée, au moins en partie, ou offerte. */
export const lancee = (c: Pick<Creation, "paye" | "prix">) => c.paye > 0 || c.prix === 0;
export const nomEvenement = (c: Pick<Creation, "offre" | "type" | "nom_type">) =>
	c.nom_type || (TYPES[c.offre][c.type] ?? c.type);
/** Le paiement hors ligne que le client a annoncé, à confirmer. */
export const annonce = (d: Pick<Dossier, "paiements">) =>
	d.paiements.find((p) => p.statut === "pending" && p.prestataire === "manuel");
/** Les corrections comprises dans le devis, et celles déjà demandées. */
export const correctionsDe = (d: Pick<Dossier, "corrections">, t: Tache) => {
	const prises = d.corrections.filter(
		(x) => x.tache_id === t.id && x.incluse && x.etat !== "refusee",
	).length;
	return { prises, restent: Math.max(0, t.corrections - prises) };
};
/** La dernière version envoyée, tant qu'aucune autre ne l'a remplacée. */
export const derniere = (d: Pick<Dossier, "versions">, t: Tache) =>
	d.versions.find((x) => x.tache_id === t.id);

// ---------- Écrire le journal ----------

export interface Acteur {
	cote: LigneJournal["cote"];
	nom: string;
}
export const SITE: Acteur = { cote: "site", nom: env.NOM_SITE };
/** Une ligne du journal. Avec une garde, seulement si le geste qu'elle raconte a lieu. */
function noter(
	id: number,
	{ cote, nom }: Acteur,
	nature: LigneJournal["nature"],
	texte: string,
	genre: Genre | null = null,
	garde = "1",
) {
	return db()
		.prepare(
			`INSERT INTO creation_journal (creation_id, genre, cote, auteur, nature, texte, le) SELECT ?, ?, ?, ?, ?, ?, ? WHERE ${garde}`,
		)
		.bind(id, genre, cote, nom, nature, texte, Date.now());
}
/** Dit à l'autre côté qu'il y a du nouveau. */
const signaler = (id: number, a: Acteur, garde = "1") =>
	db()
		.prepare(
			`UPDATE creations SET modifie_le = ?, ${a.cote === "client" ? "nouveau_admin" : "nouveau_client"} = 1 WHERE id = ? AND ${garde}`,
		)
		.bind(Date.now(), id);
export const marquerLu = (id: number, cote: "client" | "admin") =>
	db()
		.prepare(
			`UPDATE creations SET ${cote === "client" ? "nouveau_client" : "nouveau_admin"} = 0 WHERE id = ?`,
		)
		.bind(id)
		.run();

/** Un message, lu des deux côtés, ou une note que l'administration garde pour elle. */
export async function ecrire(
	d: Dossier,
	a: Acteur,
	texte: string,
	nature: "message" | "note" = "message",
): Promise<void> {
	await db().batch([
		noter(d.c.id, a, nature, texte),
		...(nature === "message" ? [signaler(d.c.id, a)] : []),
	]);
}

// ---------- La demande ----------

export type Demande = Pick<
	Creation,
	| "offre"
	| "type"
	| "nom_type"
	| "noms"
	| "date"
	| "description"
	| "client"
	| "whatsapp"
	| "email"
	| "ville"
	| "pays"
	| "prix_depart"
	| "evenement_id"
> & { envoi: string; briefs: Partial<Record<Genre, Brief>> };
/** Assez pour quiconque, pas assez pour remplir la base. */
export const MAX_OUVERTES = 15;
/** Sans voyelle ni caractère qui se confond : une référence se dicte au téléphone. */
const LETTRES = "BCDFGHJKLMNPQRSTVWXZ2345679";
const tirer = () =>
	`CR-${Array.from(crypto.getRandomValues(new Uint8Array(6)), (x) => LETTRES[x % LETTRES.length]).join("")}`;

/** Enregistre la demande et rend sa référence. Rien si le client en a déjà trop d'ouvertes. */
export async function demander(x: Demande, utilisateur: number): Promise<string | null> {
	const genres = OFFRES[x.offre].genres,
		reference = tirer(),
		maintenant = Date.now(),
		NEUVE = `(SELECT id FROM creations WHERE reference = '${reference}')`;
	const [r] = await db().batch([
		db()
			.prepare(
				`INSERT INTO creations (reference, envoi, utilisateur_id, evenement_id, offre, type, nom_type, noms, date, description,
					client, whatsapp, email, ville, pays, prix_depart, conditions_le, cherche, cree_le, modifie_le)
				SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?17, ?17
				WHERE (SELECT COUNT(DISTINCT c.id) FROM creations c JOIN creation_taches t ON t.creation_id = c.id
					WHERE c.utilisateur_id = ?3 AND t.etape NOT IN (${inscrire(FINIES)})) < ${MAX_OUVERTES}
				ON CONFLICT (envoi) DO NOTHING RETURNING id`,
			)
			.bind(
				reference,
				x.envoi,
				utilisateur,
				x.evenement_id,
				x.offre,
				x.type,
				x.nom_type,
				x.noms,
				x.date,
				x.description,
				x.client,
				x.whatsapp,
				x.email,
				x.ville,
				x.pays,
				x.prix_depart,
				maintenant,
				sansAccents(
					[reference, x.noms, x.client, x.email, x.whatsapp, x.ville, x.nom_type].join(" "),
				),
			),
		...genres.map((g) =>
			db()
				.prepare(
					`INSERT INTO creation_taches (creation_id, genre, brief, fichiers, modifie_le) SELECT id, ?, ?, ?, ? FROM creations WHERE id = ${NEUVE}`,
				)
				.bind(
					g,
					JSON.stringify(x.briefs[g] ?? {}),
					avecFichiers(x.briefs[g] ?? {}) ? "attendus" : "inutiles",
					maintenant,
				),
		),
		db()
			.prepare(
				`INSERT INTO creation_journal (creation_id, cote, auteur, nature, texte, le) SELECT id, 'client', ?, 'etape', ?, ? FROM creations WHERE id = ${NEUVE}`,
			)
			.bind(x.client, `Demande envoyée : ${OFFRES[x.offre].nom}`, maintenant),
	]);
	if (r.results.length) {
		return reference;
	}
	// Le même formulaire, envoyé deux fois : la commande existe déjà.
	return db()
		.prepare("SELECT reference FROM creations WHERE envoi = ? AND utilisateur_id = ?")
		.bind(x.envoi, utilisateur)
		.first<string>("reference");
}

// ---------- Le devis ----------

export type Proposition = Pick<
	Devis,
	"lignes" | "corrections" | "complexite" | "commentaire" | "livraison_le"
>;
export const totalDe = (lignes: Array<LigneDevis>) => lignes.reduce((n, x) => n + x.prix, 0);
/** Pourquoi ce devis ne peut pas partir, ou rien. */
export function refusDevis(d: Dossier, p: Proposition): string | null {
	const total = totalDe(p.lignes),
		{ c } = d,
		genres = new Set(d.taches.map((t) => t.genre));
	if (d.taches.every((t) => t.etape === "cancelled")) {
		return "Cette commande est annulée.";
	}
	if (
		!p.lignes.length ||
		p.lignes.some(
			(x) => !x.nom || !genres.has(x.genre) || !Number.isInteger(x.prix) || x.prix < 0,
		) ||
		total > MAX_PRIX
	) {
		return "Donnez un nom et un prix entier, en francs, à chaque ligne du devis.";
	}
	if (total < c.paye) {
		return `Le client a déjà payé ${fcfa(c.paye)} : notez d'abord un remboursement pour descendre sous ce montant.`;
	}
	return null;
}
/**
 * Enregistre un devis, et l'envoie si « envoyer » est vrai. Un devis déjà envoyé mais pas encore accepté est remplacé. Un
 * devis accepté ne change jamais : le nouveau est une révision, qui ne vaut que si le client l'accepte. Rend un refus.
 */
export async function deviser(
	d: Dossier,
	p: Proposition,
	envoyer: boolean,
	a: Acteur,
): Promise<string | null> {
	const total = totalDe(p.lignes),
		{ c } = d,
		revision = !!devisEn(d, "accepte"),
		refus = refusDevis(d, p);
	if (refus) {
		return refus;
	}
	const version = (d.devis[0]?.version ?? 0) + 1,
		// Le brouillon, et le devis envoyé qu'il corrige, laissent la place.
		r = await db()
			.batch([
				db()
					.prepare("DELETE FROM creation_devis WHERE creation_id = ? AND etat = 'brouillon'")
					.bind(c.id),
				...(envoyer
					? [
							db()
								.prepare(
									"UPDATE creation_devis SET etat = 'remplace' WHERE creation_id = ? AND etat = 'envoye'",
								)
								.bind(c.id),
						]
					: []),
				db()
					.prepare(
						`INSERT INTO creation_devis (creation_id, version, etat, lignes, total, corrections, complexite, commentaire, livraison_le, cree_le)
						SELECT ?, COALESCE(MAX(version), 0) + 1, ?, ?, ?, ?, ?, ?, ?, ? FROM creation_devis WHERE creation_id = ? RETURNING version`,
					)
					.bind(
						c.id,
						envoyer ? "envoye" : "brouillon",
						JSON.stringify(p.lignes),
						total,
						JSON.stringify(p.corrections),
						p.complexite,
						p.commentaire,
						p.livraison_le,
						Date.now(),
						c.id,
					),
				...(envoyer
					? [
							db()
								.prepare(
									`UPDATE creation_taches SET etape = 'quote_sent', modifie_le = ? WHERE creation_id = ? AND etape IN (${inscrire(AVANT_DEVIS)})`,
								)
								.bind(Date.now(), c.id),
							noter(
								c.id,
								a,
								"devis",
								`${revision ? "Devis révisé" : version > 1 ? "Devis modifié" : "Devis envoyé"} : ${total ? fcfa(total) : "offert"}`,
							),
							signaler(c.id, a),
						]
					: [
							// Commencer un devis, c'est étudier la demande.
							db()
								.prepare(
									"UPDATE creation_taches SET etape = 'under_review', modifie_le = ? WHERE creation_id = ? AND etape = 'new_request'",
								)
								.bind(Date.now(), c.id),
						]),
			])
			.catch((error: unknown) => {
				console.error(error);
				return null;
			});
	return r ? null : "Le devis a changé entre-temps. Rechargez la page, puis réessayez.";
}

/** Une fois tout payé ou offert, chaque création attend ses fichiers ou peut commencer. */
const DEMARRER = `etape = CASE WHEN fichiers IN ('attendus', 'annonces', 'incomplets') THEN 'awaiting_assets' WHEN fichiers = 'recus' THEN 'assets_received' ELSE 'paid' END`;

/** Le client accepte ce devis, au prix qu'il a vu. Il devient la référence, avec une copie de la demande. */
export async function accepterDevis(
	d: Dossier,
	id: number,
	vu: number,
	a: Acteur,
): Promise<boolean> {
	const q = devisEn(d, "envoye"),
		{ c } = d;
	if (!q || q.id !== id || q.total !== vu) {
		return false;
	}
	const ENCORE = `EXISTS (SELECT 1 FROM creation_devis WHERE id = ${q.id} AND etat = 'envoye')`,
		maintenant = Date.now(),
		instantane = {
			offre: OFFRES[c.offre].nom,
			evenement: nomEvenement(c),
			noms: c.noms,
			date: c.date,
			demandes: Object.fromEntries(d.taches.map((t) => [t.genre, resume(t.genre, t.brief)])),
		};
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE creation_devis SET etat = 'remplace' WHERE creation_id = ? AND etat = 'accepte' AND ${ENCORE}`,
			)
			.bind(c.id),
		// Un paiement hors ligne annoncé pour l'ancien prix n'est plus attendu.
		db()
			.prepare(
				`UPDATE creation_paiements SET statut = 'failed' WHERE creation_id = ? AND statut = 'pending' AND prestataire = 'manuel' AND ${ENCORE}`,
			)
			.bind(c.id),
		db()
			.prepare(
				`UPDATE creations SET prix = ?1, du = MAX(0, ?1 - paye), livraison_le = ?2, modifie_le = ?3, nouveau_admin = 1,
				paiement = CASE WHEN ?1 <= paye THEN 'paid' WHEN paye > 0 THEN 'partially_paid' ELSE 'unpaid' END WHERE id = ?4 AND ${ENCORE}`,
			)
			.bind(q.total, q.livraison_le, maintenant, c.id),
		...d.taches.map((t) =>
			db()
				.prepare(
					`UPDATE creation_taches SET corrections = ?1, modifie_le = ?2,
					etape = iif(etape IN (${AVANT}), 'quote_accepted', etape) WHERE id = ?3 AND ${ENCORE}`,
				)
				.bind(q.corrections[t.genre] ?? 0, maintenant, t.id),
		),
		db()
			.prepare(
				`UPDATE creation_corrections SET etat = 'acceptee', traite_le = ? WHERE etat = 'devis' AND tache_id IN (SELECT id FROM creation_taches WHERE creation_id = ?) AND ${ENCORE}`,
			)
			.bind(maintenant, c.id),
		db()
			.prepare(
				`UPDATE creation_taches SET ${DEMARRER} WHERE creation_id = ?1 AND etape = 'quote_accepted' AND ${ENCORE}
				AND EXISTS (SELECT 1 FROM creations WHERE id = ?1 AND du = 0)`,
			)
			.bind(c.id),
		noter(c.id, a, "devis", `Devis accepté : ${q.total ? fcfa(q.total) : "offert"}`, null, ENCORE),
		db()
			.prepare(
				"UPDATE creation_devis SET etat = 'accepte', instantane = ?, repondu_le = ? WHERE id = ? AND etat = 'envoye'",
			)
			.bind(JSON.stringify(instantane), maintenant, q.id),
	]);
	return r.at(-1)!.meta.changes > 0;
}

/** Une correction n'aura pas lieu : la version envoyée attend de nouveau l'avis du client. */
const RENDRE_AVIS = `UPDATE creation_versions SET avis = 'attente', avis_le = NULL WHERE avis = 'correction'
	AND id = (SELECT MAX(id) FROM creation_versions v WHERE v.tache_id = creation_versions.tache_id)`;
const RENDRE_ETAPE = `UPDATE creation_taches SET etape = iif((SELECT finale FROM creation_versions WHERE tache_id = creation_taches.id ORDER BY id DESC LIMIT 1), 'delivered', 'awaiting_client_approval')
	WHERE etape = 'revision_requested'`;

/** Le client ne veut pas de ce devis. Le précédent, s'il était accepté, reste valable. */
export async function refuserDevis(
	d: Dossier,
	id: number,
	motif: string,
	a: Acteur,
): Promise<boolean> {
	const ENCORE = `EXISTS (SELECT 1 FROM creation_devis WHERE id = ${Number(id)} AND creation_id = ${d.c.id} AND etat = 'envoye')`,
		MIENNES = `tache_id IN (SELECT id FROM creation_taches WHERE creation_id = ${d.c.id})
			AND tache_id IN (SELECT tache_id FROM creation_corrections WHERE etat = 'devis')`;
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE creation_taches SET etape = 'under_review', modifie_le = ? WHERE creation_id = ? AND etape = 'quote_sent' AND ${ENCORE}`,
			)
			.bind(Date.now(), d.c.id),
		db().prepare(`${RENDRE_AVIS} AND ${MIENNES} AND ${ENCORE}`),
		db().prepare(`${RENDRE_ETAPE} AND ${MIENNES.replaceAll("tache_id IN", "id IN")} AND ${ENCORE}`),
		db()
			.prepare(
				`UPDATE creation_corrections SET etat = 'refusee', traite_le = ? WHERE etat = 'devis' AND ${MIENNES} AND ${ENCORE}`,
			)
			.bind(Date.now()),
		noter(d.c.id, a, "devis", `Devis refusé${motif ? ` : ${motif}` : ""}`, null, ENCORE),
		signaler(d.c.id, a, ENCORE),
		db()
			.prepare(
				"UPDATE creation_devis SET etat = 'refuse', motif = ?, repondu_le = ? WHERE id = ? AND creation_id = ? AND etat = 'envoye'",
			)
			.bind(motif, Date.now(), id, d.c.id),
	]);
	return r.at(-1)!.meta.changes > 0;
}

// ---------- Le paiement ----------

/** Ce que chaque prestation prend dans un paiement : son prix, moins ce qu'elle a déjà reçu. */
export function partager(d: Dossier): Partial<Record<Genre, number>> {
	const lignes = devisEn(d, "accepte")?.lignes ?? [];
	return Object.fromEntries(
		d.taches.map((t) => [
			t.genre,
			totalDe(lignes.filter((x) => x.genre === t.genre)) -
				d.paiements.reduce((n, p) => {
					const part = (JSON.parse(p.parts) as Partial<Record<Genre, number>>)[t.genre] ?? 0;
					return p.confirme_le ? n + Math.round((part * (p.montant - p.rembourse)) / p.montant) : n;
				}, 0),
		]),
	);
}
/** Ouvre un paiement de tout ce qui reste dû. Le montant vient de la base, jamais du navigateur. */
export async function ouvrirPaiement(
	d: Dossier,
	prestataire: PaiementCreation["prestataire"],
): Promise<PaiementCreation> {
	const q = devisEn(d, "accepte")!;
	const [p] = await db().batch([
		db()
			.prepare(
				`INSERT INTO creation_paiements (reference, creation_id, devis_id, montant, parts, prestataire, cree_le)
				SELECT ?, id, ?, du, ?, ?, ? FROM creations WHERE id = ? RETURNING *`,
			)
			.bind(jeton(20), q.id, JSON.stringify(partager(d)), prestataire, Date.now(), d.c.id),
		db()
			.prepare(
				"UPDATE creations SET paiement = 'pending', modifie_le = ? WHERE id = ? AND paiement IN ('unpaid', 'failed')",
			)
			.bind(Date.now(), d.c.id),
		db()
			.prepare(
				"UPDATE creation_taches SET etape = 'payment_pending', modifie_le = ? WHERE creation_id = ? AND etape = 'quote_accepted'",
			)
			.bind(Date.now(), d.c.id),
	]);
	return p.results[0] as PaiementCreation;
}
const PAYEE = `paiement = CASE WHEN paye <= 0 AND rembourse > 0 THEN 'refunded' WHEN du = 0 AND paye >= COALESCE(prix, 0) THEN 'paid'
	WHEN du = 0 AND rembourse > 0 THEN 'partially_refunded' WHEN paye > 0 THEN 'partially_paid' ELSE paiement END`;
/** Un paiement est arrivé. Une seule fois, même si la nouvelle en vient deux fois. Faux s'il était déjà noté. */
export async function encaisserCreation(
	p: PaiementCreation,
	externe: string,
	auteur: string,
): Promise<boolean> {
	const ENCORE = `EXISTS (SELECT 1 FROM creation_paiements WHERE id = ${p.id} AND statut IN ('pending', 'failed'))`;
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE creations SET paye = paye + ?1, du = MAX(0, du - ?1), modifie_le = ?2, nouveau_admin = 1, nouveau_client = 1 WHERE id = ?3 AND ${ENCORE}`,
			)
			.bind(p.montant, Date.now(), p.creation_id),
		db().prepare(`UPDATE creations SET ${PAYEE} WHERE id = ? AND ${ENCORE}`).bind(p.creation_id),
		// Annulée entre-temps, mais payée : elle est à faire.
		db()
			.prepare(
				`UPDATE creation_taches SET ${DEMARRER}, modifie_le = ? WHERE creation_id = ? AND etape IN (${AVANT}, 'cancelled') AND ${ENCORE}`,
			)
			.bind(Date.now(), p.creation_id),
		noter(
			p.creation_id,
			{ cote: "site", nom: auteur },
			"paiement",
			`Paiement reçu : ${fcfa(p.montant)}`,
			null,
			ENCORE,
		),
		db()
			.prepare(
				"UPDATE creation_paiements SET statut = 'paid', transaction_externe = ?, confirme_le = ? WHERE id = ? AND statut IN ('pending', 'failed')",
			)
			.bind(externe, Date.now(), p.id),
	]);
	return r.at(-1)!.meta.changes > 0;
}
/** Le paiement n'a pas abouti. Le client peut recommencer. */
export async function echouerCreation(
	p: PaiementCreation,
	auteur: string,
	detail: string,
): Promise<void> {
	const ENCORE = `EXISTS (SELECT 1 FROM creation_paiements WHERE id = ${p.id} AND statut = 'pending')`,
		SEUL = `NOT EXISTS (SELECT 1 FROM creation_paiements WHERE creation_id = ${p.creation_id} AND statut = 'pending')`;
	await db().batch([
		noter(
			p.creation_id,
			{ cote: "site", nom: auteur },
			"paiement",
			`Paiement non abouti : ${fcfa(p.montant)}, ${detail}`,
			null,
			ENCORE,
		),
		db()
			.prepare(
				"UPDATE creation_paiements SET statut = 'failed' WHERE id = ? AND statut = 'pending'",
			)
			.bind(p.id),
		db()
			.prepare(
				`UPDATE creations SET paiement = 'failed' WHERE id = ? AND paiement = 'pending' AND ${SEUL}`,
			)
			.bind(p.creation_id),
		db()
			.prepare(
				`UPDATE creation_taches SET etape = 'quote_accepted' WHERE creation_id = ? AND etape = 'payment_pending' AND ${SEUL}`,
			)
			.bind(p.creation_id),
	]);
}
/** L'administration note l'argent reçu hors ligne : celui que le client a annoncé, sinon tout ce qui reste dû. */
export async function recevoir(d: Dossier, a: Acteur): Promise<PaiementCreation | null> {
	if (!d.c.du) {
		return null;
	}
	const p = annonce(d) ?? (await ouvrirPaiement(d, "manuel"));
	return (await encaisserCreation(p, "", a.nom)) ? p : null;
}
/** Note un remboursement déjà fait : rien ne part d'ici. Rendue en entier avant sa livraison, la commande s'arrête. */
export async function rembourserCreation(
	d: Dossier,
	p: PaiementCreation,
	montant: number,
	a: Acteur,
): Promise<string | null> {
	if (
		!p.confirme_le ||
		!Number.isInteger(montant) ||
		montant < 1 ||
		montant > p.montant - p.rembourse
	) {
		return "Ce montant dépasse ce qui a été payé.";
	}
	const POSSIBLE = `EXISTS (SELECT 1 FROM creation_paiements WHERE id = ${p.id} AND rembourse = ${p.rembourse})`,
		id = d.c.id;
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE creations SET paye = paye - ?1, rembourse = rembourse + ?1, modifie_le = ?2, nouveau_client = 1 WHERE id = ?3 AND ${POSSIBLE}`,
			)
			.bind(montant, Date.now(), id),
		db().prepare(`UPDATE creations SET ${PAYEE} WHERE id = ? AND ${POSSIBLE}`).bind(id),
		db()
			.prepare(
				`UPDATE creation_taches SET etape = 'cancelled' WHERE creation_id = ?1 AND etape NOT IN (${inscrire(FINIES)}) AND ${POSSIBLE}
				AND EXISTS (SELECT 1 FROM creations WHERE id = ?1 AND paye <= 0)`,
			)
			.bind(id),
		noter(id, a, "paiement", `Remboursement : ${fcfa(montant)}`, null, POSSIBLE),
		db()
			.prepare(
				`UPDATE creation_paiements SET rembourse = rembourse + ?1, statut = iif(rembourse + ?1 >= montant, 'refunded', 'partially_refunded')
				WHERE id = ?2 AND rembourse = ?3`,
			)
			.bind(montant, p.id, p.rembourse),
	]);
	return r.at(-1)!.meta.changes > 0 ? null : "Ce paiement a changé entre-temps.";
}

/** Arrête une commande que rien n'a payée. */
export async function annulerCreation(d: Dossier, a: Acteur): Promise<boolean> {
	const LIBRE = `EXISTS (SELECT 1 FROM creations WHERE id = ${d.c.id} AND paye <= 0)
		AND EXISTS (SELECT 1 FROM creation_taches WHERE creation_id = ${d.c.id} AND etape NOT IN (${inscrire(FINIES)}))
		${a.cote === "client" ? `AND NOT EXISTS (SELECT 1 FROM creation_taches WHERE creation_id = ${d.c.id} AND etape NOT IN (${AVANT}))` : ""}`;
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE creation_devis SET etat = 'remplace' WHERE creation_id = ? AND etat IN ('envoye', 'brouillon') AND ${LIBRE}`,
			)
			.bind(d.c.id),
		db()
			.prepare(
				`UPDATE creation_paiements SET statut = 'failed' WHERE creation_id = ? AND statut = 'pending' AND prestataire = 'manuel' AND ${LIBRE}`,
			)
			.bind(d.c.id),
		db()
			.prepare(
				`UPDATE creations SET paiement = iif(paiement = 'pending', 'unpaid', paiement) WHERE id = ? AND ${LIBRE}`,
			)
			.bind(d.c.id),
		noter(d.c.id, a, "etape", "Commande annulée", null, LIBRE),
		signaler(d.c.id, a, LIBRE),
		db()
			.prepare(
				`UPDATE creation_taches SET etape = 'cancelled', modifie_le = ? WHERE creation_id = ? AND etape NOT IN (${inscrire(FINIES)}) AND ${LIBRE}`,
			)
			.bind(Date.now(), d.c.id),
	]);
	return r.at(-1)!.meta.changes > 0;
}

// ---------- La création ----------

/** L'étape que l'administration pose elle-même. Avant le paiement, elle peut seulement étudier la demande. */
export async function avancer(d: Dossier, t: Tache, etape: Etape, a: Acteur): Promise<boolean> {
	const permise = lancee(d.c)
		? MANUELLES.includes(etape)
		: etape === "under_review" && t.etape === "new_request";
	if (!permise) {
		return false;
	}
	const NEUVE = `EXISTS (SELECT 1 FROM creation_taches WHERE id = ${t.id} AND etape NOT IN ('${etape}', 'cancelled'))`;
	const r = await db().batch([
		noter(d.c.id, a, "etape", ETAPES[etape], t.genre, NEUVE),
		signaler(d.c.id, a, NEUVE),
		db()
			.prepare(
				`UPDATE creation_taches SET etape = ?1, modifie_le = ?2, fichiers = CASE ?1 WHEN 'awaiting_assets' THEN 'attendus' WHEN 'assets_received' THEN 'recus' ELSE fichiers END
				WHERE id = ?3 AND etape NOT IN (?1, 'cancelled')`,
			)
			.bind(etape, Date.now(), t.id),
	]);
	return r.at(-1)!.meta.changes > 0;
}
/** Où en sont les photos et vidéos du client. Il ne peut dire qu'une chose : qu'il les a envoyées. */
export async function noterFichiers(
	d: Dossier,
	t: Tache,
	etat: EtatFichiers,
	a: Acteur,
	mot = "",
): Promise<boolean> {
	if (
		etat === t.fichiers ||
		t.etape === "cancelled" ||
		(a.cote === "client" &&
			!(etat === "annonces" && (t.fichiers === "attendus" || t.fichiers === "incomplets")))
	) {
		return false;
	}
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE creation_taches SET fichiers = ?1, modifie_le = ?2,
				etape = CASE WHEN etape = 'awaiting_assets' AND ?1 = 'recus' THEN 'assets_received' WHEN etape = 'awaiting_assets' AND ?1 = 'inutiles' THEN 'paid'
					WHEN etape IN ('paid', 'assets_received') AND ?1 IN ('attendus', 'incomplets') THEN 'awaiting_assets' ELSE etape END
				WHERE id = ?3 AND fichiers = ?4`,
			)
			.bind(etat, Date.now(), t.id, t.fichiers),
		noter(
			d.c.id,
			a,
			"etape",
			a.cote === "client" ? "Fichiers envoyés sur WhatsApp" : FICHIERS[etat],
			t.genre,
		),
		...(mot ? [noter(d.c.id, a, "message", mot, t.genre)] : []),
		signaler(d.c.id, a),
	]);
	return r[0].meta.changes > 0;
}

/** Note qu'un aperçu ou la version finale vient de partir sur WhatsApp. Le site ne reçoit jamais le fichier. */
export async function noterEnvoi(
	d: Dossier,
	t: Tache,
	v: { finale: boolean; formats: Array<string>; commentaire: string },
	a: Acteur,
): Promise<string | null> {
	if (!lancee(d.c) || t.etape === "cancelled") {
		return "Cette commande n'est pas encore payée.";
	}
	if (v.finale && d.c.du > 0) {
		return `Il reste ${fcfa(d.c.du)} à payer avant la version finale.`;
	}
	if (v.finale && !v.formats.length) {
		return "Cochez au moins un format livré.";
	}
	await db().batch([
		db()
			.prepare(
				"UPDATE creation_versions SET avis = 'remplacee' WHERE tache_id = ? AND avis = 'attente'",
			)
			.bind(t.id),
		db()
			.prepare(
				"UPDATE creation_corrections SET etat = 'faite', traite_le = ? WHERE tache_id = ? AND etat IN ('demandee', 'acceptee')",
			)
			.bind(Date.now(), t.id),
		db()
			.prepare(
				`INSERT INTO creation_versions (tache_id, numero, finale, formats, commentaire, envoye_le)
				SELECT ?1, COALESCE(MAX(numero), 0) + 1, ?2, ?3, ?4, ?5 FROM creation_versions WHERE tache_id = ?1`,
			)
			.bind(t.id, v.finale ? 1 : 0, v.formats.join(", "), v.commentaire, Date.now()),
		db()
			.prepare("UPDATE creation_taches SET etape = ?, modifie_le = ? WHERE id = ?")
			.bind(v.finale ? "delivered" : "awaiting_client_approval", Date.now(), t.id),
		noter(
			d.c.id,
			a,
			"etape",
			v.finale
				? `Version finale envoyée sur WhatsApp (${v.formats.join(", ")})`
				: "Aperçu envoyé sur WhatsApp",
			t.genre,
		),
		signaler(d.c.id, a),
	]);
	return null;
}
/** L'aperçu convient, ou la version finale est bien arrivée. */
export async function approuver(d: Dossier, v: Version, a: Acteur): Promise<boolean> {
	const t = d.taches.find((x) => x.id === v.tache_id)!,
		ENCORE = `EXISTS (SELECT 1 FROM creation_versions WHERE id = ${v.id} AND avis = 'attente')`;
	const r = await db().batch([
		db()
			.prepare(`UPDATE creation_taches SET etape = ?, modifie_le = ? WHERE id = ? AND ${ENCORE}`)
			.bind(v.finale ? "completed" : "final_version_ready", Date.now(), t.id),
		noter(
			d.c.id,
			a,
			"etape",
			v.finale ? "Création bien reçue" : `Aperçu V${v.numero} validé`,
			t.genre,
			ENCORE,
		),
		signaler(d.c.id, a, ENCORE),
		db()
			.prepare(
				"UPDATE creation_versions SET avis = 'acceptee', avis_le = ? WHERE id = ? AND avis = 'attente'",
			)
			.bind(Date.now(), v.id),
	]);
	return r.at(-1)!.meta.changes > 0;
}
/**
 * Le client demande une correction sur la dernière version. Comprise dans le devis, elle est acceptée d'office ; sinon,
 * l'administration décide. Rend vrai si elle est comprise, faux si elle attend une décision, rien si elle arrive trop tard.
 */
export async function corriger(
	d: Dossier,
	v: Version,
	type: TypeCorrection,
	demande: string,
	a: Acteur,
): Promise<boolean | null> {
	const t = d.taches.find((x) => x.id === v.tache_id)!,
		ENCORE = `EXISTS (SELECT 1 FROM creation_versions WHERE id = ${v.id} AND avis = 'attente')`,
		COMPRISE = `${type === "mineure" ? 1 : 0} AND (SELECT COUNT(*) FROM creation_corrections WHERE tache_id = ${t.id} AND incluse = 1 AND etat <> 'refusee')
			< (SELECT corrections FROM creation_taches WHERE id = ${t.id})`;
	const r = await db().batch<{ incluse: number }>([
		db()
			.prepare(
				`INSERT INTO creation_corrections (tache_id, version_id, type, demande, etat, incluse, cree_le)
				SELECT ?, ?, ?, ?, iif(${COMPRISE}, 'acceptee', 'demandee'), iif(${COMPRISE}, 1, 0), ? WHERE ${ENCORE} RETURNING incluse`,
			)
			.bind(t.id, v.id, type, demande, Date.now()),
		db()
			.prepare(
				`UPDATE creation_taches SET etape = 'revision_requested', modifie_le = ? WHERE id = ? AND ${ENCORE}`,
			)
			.bind(Date.now(), t.id),
		noter(
			d.c.id,
			a,
			"etape",
			`${CORRECTIONS[type].nom} demandée sur la V${v.numero}`,
			t.genre,
			ENCORE,
		),
		signaler(d.c.id, a, ENCORE),
		db()
			.prepare(
				"UPDATE creation_versions SET avis = 'correction', avis_le = ? WHERE id = ? AND avis = 'attente'",
			)
			.bind(Date.now(), v.id),
	]);
	const faite = r[0].results[0];
	return faite ? faite.incluse === 1 : null;
}
/** Ce que l'administration décide d'une correction en plus. « devis » : elle dépend d'un nouveau devis, à envoyer. */
export async function trancher(
	d: Dossier,
	k: Correction,
	etat: "acceptee" | "refusee" | "devis",
	reponse: string,
	a: Acteur,
): Promise<boolean> {
	const ENCORE = `EXISTS (SELECT 1 FROM creation_corrections WHERE id = ${k.id} AND etat IN ('demandee', 'devis'))`,
		t = d.taches.find((x) => x.id === k.tache_id)!;
	const r = await db().batch([
		...(etat === "refusee"
			? [
					db().prepare(`${RENDRE_AVIS} AND tache_id = ${t.id} AND ${ENCORE}`),
					db().prepare(`${RENDRE_ETAPE} AND id = ${t.id} AND ${ENCORE}`),
				]
			: []),
		noter(
			d.c.id,
			a,
			"etape",
			{
				acceptee: "Correction acceptée, sans supplément",
				refusee: "Correction non retenue",
				devis: "Cette correction demande un nouveau devis",
			}[etat] + (reponse ? ` : ${reponse}` : ""),
			t.genre,
			ENCORE,
		),
		signaler(d.c.id, a, ENCORE),
		db()
			.prepare(
				"UPDATE creation_corrections SET etat = ?, reponse = ?, traite_le = ? WHERE id = ? AND etat IN ('demandee', 'devis') AND etat <> ?",
			)
			.bind(etat, reponse, Date.now(), k.id, etat),
	]);
	return r.at(-1)!.meta.changes > 0;
}

/** Une commande passée pour un carton, sur la page de ce carton. Seule la personne qui l'a passée la voit. */
export interface CreationLiee {
	reference: string;
	offre: Offre;
	/** Livrée, terminée ou annulée. */
	finie: number;
}
export const creationsDuCarton = async (code: string): Promise<Array<CreationLiee>> =>
	(
		await db()
			.prepare(
				`SELECT reference, offre, NOT EXISTS (SELECT 1 FROM creation_taches WHERE creation_id = c.id AND etape NOT IN (${inscrire(FINIES)})) finie
				FROM creations c JOIN evenements e ON e.id = c.evenement_id AND e.utilisateur_id = c.utilisateur_id
				WHERE e.code = ? AND EXISTS (SELECT 1 FROM creation_taches WHERE creation_id = c.id AND etape <> 'cancelled')
				ORDER BY c.id DESC LIMIT 5`,
			)
			.bind(code)
			.all<CreationLiee>()
	).results;
