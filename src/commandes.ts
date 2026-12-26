/** Les commandes dans la base : création, forfait en vigueur, paiements reçus et remboursés, historique. */
import { env } from "cloudflare:workers";
import { nomTransaction } from "./extras.ts";
import type { Achat, Extra } from "./extras.ts";
import { APERCU, bilan, fcfa, forfaits, GRATUIT, PRODUCTION, requeteForfaits } from "./forfaits.ts";
import type { Commande, Forfait, Nature, Offre, Production, Transaction } from "./forfaits.ts";
import { jeton } from "./modele.ts";
import { reglages, requeteReglages } from "./reglages.ts";
import type { Reglages } from "./reglages.ts";

const db = () => env.DB;

/**
 * Crée la commande du carton qui vient d'être inséré. Il commence par le forfait gratuit s'il est en vente, sinon par un
 * aperçu que son auteur est seul à voir. Un compte Pro reçoit d'office le forfait le plus complet.
 */
export const requeteCommande = (code: string, nombre: number, offert: boolean) =>
	db()
		.prepare(
			`INSERT INTO commandes (evenement_id, utilisateur_id, titre, nombre_invites, forfait_id, forfait_code, forfait_nom, capacite, prix, contenu, paiement, cree_le, modifie_le)
			SELECT e.id, utilisateur_id, titre, ?2, f.id, f.code, f.nom, max_invites, 0, contenu, iif(?3, 'paid', 'unpaid'), ?4, ?4
			FROM evenements e JOIN (SELECT id, code, nom, max_invites, contenu FROM forfaits WHERE ?3 OR (code = ?5 AND actif)
				UNION ALL SELECT NULL, ?6, ?7, ${APERCU.capacite}, ?8 ORDER BY max_invites DESC LIMIT 1) f
			WHERE e.code = ?1`,
		)
		.bind(
			code,
			nombre,
			offert ? 1 : 0,
			Date.now(),
			GRATUIT,
			APERCU.code,
			APERCU.nom,
			JSON.stringify(APERCU.contenu),
		);
/**
 * Recopie sur l'événement les droits de sa commande. Le filigrane ne part qu'une fois tout payé, après le solde.
 * L'image pour WhatsApp est à refaire : elle peut le porter. Un carton qui n'a plus de forfait quitte le site.
 */
const recopier = (evenement: string, valeur: string | number) =>
	db()
		.prepare(
			`UPDATE evenements SET (capacite, droits) = (SELECT capacite, CASE WHEN paye + rembourse >= prix THEN contenu -> '$.droits'
				ELSE (SELECT json_group_array(value) FROM json_each(contenu, '$.droits') WHERE value <> 'sans_filigrane') END
				FROM commandes WHERE evenement_id = evenements.id),
			publie = publie AND (SELECT capacite FROM commandes WHERE evenement_id = evenements.id) > 0,
			modifie_le = MAX(modifie_le + 1, ?2) WHERE id = (${evenement})`,
		)
		.bind(valeur, Date.now());
export const recopierDroits = (code: string) =>
	recopier("SELECT id FROM evenements WHERE code = ?1", code);
const recopierCommande = (id: number) =>
	recopier("SELECT evenement_id FROM commandes WHERE id = ?1", id);

export interface Dossier {
	commande: Commande;
	transactions: Array<Transaction>;
	historique: Array<Entree>;
	/** Musiques et vidéos commandées à part, de la plus récente à la plus ancienne. */
	extras: Array<Extra>;
	/** Personnes dans la liste. */
	inscrits: number;
	grille: Array<Forfait>;
	r: Reglages;
}
export interface Entree {
	auteur: string;
	action: string;
	detail: string;
	note: string;
	le: number;
}
/** Tout ce qu'il faut pour montrer et régler une commande, en un aller-retour vers la base. */
export async function lireDossier(
	valeur: number,
	par: "evenement_id" | "id" = "evenement_id",
): Promise<Dossier> {
	const LA_COMMANDE = `commande_id = (SELECT id FROM commandes WHERE ${par} = ?)`;
	const [c, t, h, i, x, f, r] = await db().batch([
		db().prepare(`SELECT * FROM commandes WHERE ${par} = ?`).bind(valeur),
		db().prepare(`SELECT * FROM transactions WHERE ${LA_COMMANDE} ORDER BY id DESC`).bind(valeur),
		db()
			.prepare(`SELECT * FROM historique WHERE ${LA_COMMANDE} ORDER BY id DESC LIMIT 100`)
			.bind(valeur),
		db()
			.prepare(
				`SELECT COALESCE(SUM(places), 0) n FROM invites WHERE evenement_id = (SELECT evenement_id FROM commandes WHERE ${par} = ?)`,
			)
			.bind(valeur),
		db().prepare(`SELECT * FROM extras WHERE ${LA_COMMANDE} ORDER BY id DESC`).bind(valeur),
		requeteForfaits(),
		requeteReglages(),
	]);
	return {
		commande: c.results[0] as Commande,
		transactions: t.results as Array<Transaction>,
		historique: h.results as Array<Entree>,
		extras: x.results as unknown as Array<Extra>,
		inscrits: (i.results[0] as { n: number }).n,
		grille: forfaits(f).filter((x) => x.actif),
		r: reglages(r),
	};
}

export const noterCommande = (id: number, auteur: string, action: string, detail = "", note = "") =>
	db()
		.prepare(
			"INSERT INTO historique (commande_id, auteur, action, detail, note, le) VALUES (?, ?, ?, ?, ?, ?)",
		)
		.bind(id, auteur, action, detail, note, Date.now());

/** Le nombre d'invités annoncé, jamais sous le nombre déjà inscrit. Il ne change rien à ce qui est payé. */
export async function changerNombre(
	c: Commande,
	nombre: number,
	inscrits: number,
	auteur: string,
): Promise<number> {
	const n = Math.max(nombre, inscrits);
	if (n !== c.nombre_invites) {
		await db().batch([
			db()
				.prepare("UPDATE commandes SET nombre_invites = ?, modifie_le = ? WHERE id = ?")
				.bind(n, Date.now(), c.id),
			noterCommande(c.id, auteur, "Nombre d'invités", `${c.nombre_invites} → ${n}`),
		]);
	}
	return n;
}

const STATUT = `paiement = CASE WHEN prix > 0 AND paye >= prix THEN 'paid'
	WHEN rembourse > 0 THEN iif(paye <= 0, 'refunded', 'partially_refunded')
	WHEN paye > 0 THEN 'partially_paid' ELSE paiement END`;

/** Met un forfait en vigueur. garde : condition de plus, pour n'agir qu'une fois. */
const mettreEnVigueur = (id: number, o: Offre, garde = "1", prix = o.prix) =>
	db()
		.prepare(
			`UPDATE commandes SET forfait_id = ?2, forfait_code = ?3, forfait_nom = ?4, capacite = ?5, prix = ?6, contenu = ?7,
			devis = NULL, modifie_le = ?8 WHERE id = ?1 AND ${garde}`,
		)
		.bind(id, o.id, o.code, o.nom, o.capacite, prix, JSON.stringify(o.contenu), Date.now());

/** Les numéros des extras que règle un paiement, donnés en premier paramètre. */
const REGLES = "(SELECT value ->> '$.id' FROM json_each(?1))";
/** Plus aucun paiement en attente ne porte sur cet extra. */
export const PLUS_ATTENDU = `NOT EXISTS (SELECT 1 FROM transactions t, json_each(t.extras) a
	WHERE t.commande_id = extras.commande_id AND t.statut = 'pending' AND a.value ->> '$.id' = extras.id)`;

/** Ouvre une transaction, avec une copie du forfait acheté, ou des extras. */
export async function ouvrirTransaction(
	c: Commande,
	nature: Nature,
	montant: number,
	offre: Offre | null,
	prestataire: Transaction["prestataire"],
	achats: Array<Achat> = [],
): Promise<Transaction> {
	const extras = achats.length ? JSON.stringify(achats) : null;
	const [t] = await db().batch([
		db()
			.prepare(
				`INSERT INTO transactions (reference, commande_id, nature, montant, devise, prestataire, forfait, extras, cree_le)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING *`,
			)
			.bind(
				jeton(20),
				c.id,
				nature,
				montant,
				c.devise,
				prestataire,
				offre && JSON.stringify(offre),
				extras,
				Date.now(),
			),
		extras
			? db()
					.prepare(
						`UPDATE extras SET paiement = 'pending', modifie_le = ?2 WHERE id IN ${REGLES} AND paiement IN ('unpaid', 'failed')`,
					)
					.bind(extras, Date.now())
			: db()
					.prepare(
						"UPDATE commandes SET paiement = 'pending', modifie_le = ? WHERE id = ? AND paiement IN ('unpaid', 'failed', 'refunded')",
					)
					.bind(Date.now(), c.id),
	]);
	return t.results[0] as Transaction;
}

/**
 * Un paiement est reçu. Tout se fait d'un bloc et une seule fois : une notification répétée, ou deux contrôles en
 * même temps, n'ajoutent rien. Un paiement d'abord échoué ou expiré peut encore aboutir.
 */
export async function encaisser(t: Transaction, externe: string, auteur: string): Promise<boolean> {
	const ENCORE = `EXISTS (SELECT 1 FROM transactions WHERE id = ${t.id} AND statut IN ('pending', 'failed'))`;
	const offre = t.forfait ? (JSON.parse(t.forfait) as Offre) : null,
		detail = `${nomTransaction(t)} : ${fcfa(t.montant)}${offre ? `, forfait ${offre.nom}` : ""}`;
	const effets = t.extras
		? [
				// Au prix convenu à l'ouverture du paiement. Une commande annulée entre-temps, mais payée, est à faire.
				db()
					.prepare(
						`UPDATE extras SET prix = a.prix, paye = paye + a.prix, paiement = 'paid',
						production = iif(production = 'annulee', 'a_faire', production), modifie_le = ?2
						FROM (SELECT value ->> '$.id' id, value ->> '$.prix' prix FROM json_each(?1)) a WHERE extras.id = a.id AND ${ENCORE}`,
					)
					.bind(t.extras, Date.now()),
			]
		: [
				// Jamais vers un forfait plus petit : un vieux paiement peut arriver après un plus récent.
				...(offre
					? [
							mettreEnVigueur(
								t.commande_id,
								offre,
								`capacite < ${Number(offre.capacite)} AND ${ENCORE}`,
							),
						]
					: []),
				db()
					.prepare(
						`UPDATE commandes SET paye = paye + ?, modifie_le = ? WHERE id = ? AND ${ENCORE}`,
					)
					.bind(t.montant, Date.now(), t.commande_id),
				db()
					.prepare(`UPDATE commandes SET ${STATUT} WHERE id = ? AND ${ENCORE}`)
					.bind(t.commande_id),
				recopierCommande(t.commande_id),
			];
	const r = await db().batch([
		...effets,
		db()
			.prepare(
				`INSERT INTO historique (commande_id, auteur, action, detail, le) SELECT ?, ?, 'Paiement reçu', ?, ? WHERE ${ENCORE}`,
			)
			.bind(t.commande_id, auteur, detail, Date.now()),
		db()
			.prepare(
				"UPDATE transactions SET statut = 'paid', transaction_externe = ?, confirme_le = ? WHERE id = ? AND statut IN ('pending', 'failed')",
			)
			.bind(externe, Date.now(), t.id),
	]);
	return r.at(-1)!.meta.changes > 0;
}
/** Note un paiement reçu hors ligne, parmi ceux que la commande attend. Rend son montant, ou rien. */
export async function encaisserPrevu(
	d: Dossier,
	nature: string,
	auteur: string,
): Promise<number | null> {
	const b = bilan(d.commande, d.grille, d.r.acompte),
		choix = b.choix.find((x) => x.nature === nature);
	if (!choix?.montant) {
		return null;
	}
	const attendue = d.transactions.find(
		(t) =>
			!t.extras &&
			t.statut === "pending" &&
			t.prestataire === "manuel" &&
			t.nature === nature &&
			t.montant === choix.montant,
	);
	await encaisser(
		attendue ??
			(await ouvrirTransaction(
				d.commande,
				choix.nature,
				choix.montant,
				nature === "solde" ? null : b.cible,
				"manuel",
			)),
		"",
		auteur,
	);
	return choix.montant;
}
export const echouer = (t: Transaction, auteur: string, detail: string) =>
	db().batch([
		db()
			.prepare(
				`INSERT INTO historique (commande_id, auteur, action, detail, le)
				SELECT ?2, ?3, 'Paiement échoué', ?4, ?5 WHERE EXISTS (SELECT 1 FROM transactions WHERE id = ?1 AND statut = 'pending')`,
			)
			.bind(t.id, t.commande_id, auteur, `${fcfa(t.montant)}, ${detail}`, Date.now()),
		db()
			.prepare("UPDATE transactions SET statut = 'failed' WHERE id = ? AND statut = 'pending'")
			.bind(t.id),
		t.extras
			? db()
					.prepare(
						`UPDATE extras SET paiement = 'failed' WHERE id IN ${REGLES} AND paiement = 'pending' AND ${PLUS_ATTENDU}`,
					)
					.bind(t.extras)
			: db()
					.prepare(
						`UPDATE commandes SET paiement = 'failed' WHERE id = ?1 AND paiement = 'pending'
						AND NOT EXISTS (SELECT 1 FROM transactions WHERE commande_id = ?1 AND statut = 'pending' AND extras IS NULL)`,
					)
					.bind(t.commande_id),
	]);

/** Le forfait est accordé sans attendre un paiement : son prix devient nul, la commande est en règle. */
export async function offrir(c: Commande, offre: Offre, auteur: string, action = "Forfait offert") {
	await db().batch([
		mettreEnVigueur(c.id, offre, "1", c.paye),
		db()
			.prepare(
				"UPDATE commandes SET paiement = 'paid', nombre_invites = MIN(nombre_invites, capacite) WHERE id = ?",
			)
			.bind(c.id),
		recopierCommande(c.id),
		noterCommande(c.id, auteur, action, offre.nom),
	]);
}

/**
 * Note un remboursement déjà fait par le propriétaire du site : rien ne part d'ici. Quand tout est rendu, la
 * commande revient à son point de départ ; la liste des invités est conservée.
 */
async function rembourser(
	c: Commande,
	t: Transaction,
	montant: number,
	depart: Offre,
	auteur: string,
): Promise<boolean> {
	if (t.statut !== "paid" && t.statut !== "partially_refunded") {
		return false;
	}
	const POSSIBLE = `EXISTS (SELECT 1 FROM transactions WHERE id = ${t.id} AND rembourse = ${t.rembourse})`;
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE commandes SET paye = paye - ?1, rembourse = rembourse + ?1, modifie_le = ?2 WHERE id = ?3 AND ${POSSIBLE}`,
			)
			.bind(montant, Date.now(), c.id),
		db().prepare(`UPDATE commandes SET ${STATUT} WHERE id = ? AND ${POSSIBLE}`).bind(c.id),
		...(c.paye <= montant
			? [
					mettreEnVigueur(c.id, depart, POSSIBLE),
					db()
						.prepare(
							`UPDATE commandes SET paiement = 'refunded', rembourse = 0 WHERE id = ? AND ${POSSIBLE}`,
						)
						.bind(c.id),
					recopierCommande(c.id),
				]
			: []),
		db()
			.prepare(
				`INSERT INTO historique (commande_id, auteur, action, detail, le) SELECT ?, ?, 'Remboursement', ?, ? WHERE ${POSSIBLE}`,
			)
			.bind(c.id, auteur, fcfa(montant), Date.now()),
		db()
			.prepare(
				`UPDATE transactions SET rembourse = rembourse + ?1, statut = iif(rembourse + ?1 >= montant, 'refunded', 'partially_refunded')
				WHERE id = ?2 AND rembourse = ?3`,
			)
			.bind(montant, t.id, t.rembourse),
	]);
	return r.at(-1)!.meta.changes > 0;
}

/** Le même geste, avec ses contrôles. Rend la raison d'un refus. */
export async function rembourserPartie(
	d: Dossier,
	t: Transaction,
	montant: number,
	auteur: string,
): Promise<string | null> {
	if (t.extras) {
		return "Ce paiement règle une musique ou une vidéo : notez son remboursement dans « Musique et vidéo ».";
	}
	if (!Number.isInteger(montant) || montant < 1 || montant > t.montant - t.rembourse) {
		return "Ce montant dépasse ce qui a été payé.";
	}
	const depart = d.grille.find((x) => x.code === GRATUIT) ?? APERCU;
	return (await rembourser(d.commande, t, montant, depart, auteur))
		? null
		: "Ce paiement a changé entre-temps.";
}

/** Un forfait sur mesure, au-delà de la grille. Le client le voit et peut le payer. */
export async function proposerDevis(
	d: Dossier,
	capacite: number,
	prix: number,
	auteur: string,
): Promise<boolean> {
	if (capacite <= d.commande.capacite || !Number.isInteger(prix) || prix < 1) {
		return false;
	}
	const devis: Offre = {
		id: null,
		code: "sur_mesure",
		nom: "Sur mesure",
		capacite,
		prix,
		contenu: d.grille.at(-1)!.contenu,
	};
	await db().batch([
		db()
			.prepare(
				"UPDATE commandes SET devis = ?, nombre_invites = MAX(nombre_invites, capacite + 1), modifie_le = ? WHERE id = ?",
			)
			.bind(JSON.stringify(devis), Date.now(), d.commande.id),
		noterCommande(d.commande.id, auteur, "Devis proposé", `${capacite} invités, ${fcfa(prix)}`),
	]);
	return true;
}

export const changerProduction = (
	id: number,
	etat: Production,
	auteur: string,
	{ detail = "", note = "" } = {},
) => [
	db()
		.prepare("UPDATE commandes SET production = ?, modifie_le = ? WHERE id = ?")
		.bind(etat, Date.now(), id),
	noterCommande(id, auteur, PRODUCTION[etat], detail, note),
];
