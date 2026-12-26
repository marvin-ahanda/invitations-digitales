/** Les commandes de musique et de vidéo dans la base : ce que fait le client, puis le propriétaire du site. */
import { env } from "cloudflare:workers";
import { encaisser, noterCommande, ouvrirTransaction, PLUS_ATTENDU } from "./commandes.ts";
import type { Dossier } from "./commandes.ts";
import {
	achatsDe,
	annonces,
	attendPaiement,
	avecExtras,
	ETAPES,
	GENRES,
	lireVentes,
	minuscule,
} from "./extras.ts";
import type { Achat, Etape, Extra, Genre, Ventes } from "./extras.ts";
import { fcfa } from "./forfaits.ts";
import type { Commande } from "./forfaits.ts";
import type { Evenement } from "./modele.ts";

const db = () => env.DB;

const EN_COURS = "production IN ('a_faire', 'en_cours') AND paiement <> 'refunded'";
/** Rien n'a été versé : le prix peut encore changer, et la commande s'annuler. */
const LIBRE = `paye = 0 AND rembourse = 0 AND ${EN_COURS}`;
/** Assez pour quiconque, pas assez pour remplir la base. */
export const MAX_EXTRAS = 20;
export const MAX_PRIX = 100_000_000;
export const PRIX_REFUSE =
	"Ce prix ne peut pas être enregistré : indiquez un nombre entier, et seulement avant tout paiement.";

/** Ce que la page d'un carton propose en plus de lui. Rien, tant que son forfait est gratuit. */
export interface Options {
	ventes: Ventes;
	extras: Array<Pick<Extra, "id" | "genre" | "prix" | "paiement" | "production">>;
}
export async function lireOptions(code: string): Promise<Options | null> {
	const x = await db()
		.prepare(
			`SELECT forfait_code, (SELECT valeur FROM reglages WHERE cle = 'ventes') ventes, (SELECT json_group_array(
				json_object('id', id, 'genre', genre, 'prix', prix, 'paiement', paiement, 'production', production))
				FROM (SELECT * FROM extras WHERE commande_id = c.id ORDER BY id DESC)) extras
			FROM commandes c WHERE evenement_id = (SELECT id FROM evenements WHERE code = ?)`,
		)
		.bind(code)
		.first<{ forfait_code: string; ventes: string | null; extras: string }>();
	return x && avecExtras(x)
		? {
				ventes: lireVentes(x.ventes ?? undefined),
				extras: JSON.parse(x.extras) as Options["extras"],
			}
		: null;
}

export type Demande = Pick<Extra, "genre" | "style" | "souhaits" | "prix">;
/** Enregistre ce que le client commande. Un formulaire envoyé deux fois ne crée rien de plus. */
export async function commanderExtras(
	c: Commande,
	demandes: Array<Demande>,
	whatsapp: string,
	auteur: string,
): Promise<Array<Extra>> {
	const r = await db().batch<Extra>(
		demandes.map((x) =>
			db()
				.prepare(
					`INSERT INTO extras (commande_id, genre, style, souhaits, whatsapp, prix, cree_le, modifie_le)
					SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?7
					WHERE NOT EXISTS (SELECT 1 FROM extras WHERE commande_id = ?1 AND genre = ?2 AND ${EN_COURS})
					AND (SELECT COUNT(*) FROM extras WHERE commande_id = ?1) < ${MAX_EXTRAS} RETURNING *`,
				)
				.bind(c.id, x.genre, x.style, x.souhaits, whatsapp, x.prix, Date.now()),
		),
	);
	const faites = r.flatMap((x) => x.results);
	if (faites.length) {
		await db().batch(
			faites.map((x) =>
				noterCommande(c.id, auteur, "Commande à part", `${GENRES[x.genre].nom}, ${x.style}`),
			),
		);
	}
	return faites;
}

/** Le client précise sa demande, tant que la création n'a pas commencé. */
export async function preciserExtra(
	x: Extra,
	neuf: Pick<Extra, "style" | "souhaits" | "whatsapp">,
	auteur: string,
): Promise<boolean> {
	const r = await db()
		.prepare(
			"UPDATE extras SET style = ?, souhaits = ?, whatsapp = ?, modifie_le = ? WHERE id = ? AND production = 'a_faire'",
		)
		.bind(neuf.style, neuf.souhaits, neuf.whatsapp, Date.now(), x.id)
		.run();
	const fait = r.meta.changes > 0;
	if (fait) {
		await noterCommande(x.commande_id, auteur, "Demande précisée", GENRES[x.genre].nom).run();
	}
	return fait;
}

/** Le paiement hors ligne que le client a annoncé pour cette commande. */
export const annonceDe = (d: Dossier, x: Pick<Extra, "id">) =>
	annonces(d.transactions).find((t) => achatsDe(t).some((a) => a.id === x.id));

/** La commande s'arrête là, tant que rien n'est versé. Un paiement annoncé pour elle n'est plus attendu. */
export async function annulerExtra(d: Dossier, x: Extra, auteur: string): Promise<boolean> {
	const t = annonceDe(d, x),
		ANNULEE = `EXISTS (SELECT 1 FROM extras WHERE id = ${Number(x.id)} AND production = 'annulee')`;
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE extras SET production = 'annulee', paiement = 'unpaid', modifie_le = ? WHERE id = ? AND ${LIBRE}`,
			)
			.bind(Date.now(), x.id),
		...(t
			? [
					db()
						.prepare(
							`UPDATE transactions SET statut = 'failed' WHERE id = ? AND statut = 'pending' AND ${ANNULEE}`,
						)
						.bind(t.id),
					// Ce qui devait être payé avec elle redevient à payer.
					db()
						.prepare(
							`UPDATE extras SET paiement = 'unpaid' WHERE id IN (SELECT value ->> '$.id' FROM json_each(?))
							AND paiement = 'pending' AND ${PLUS_ATTENDU}`,
						)
						.bind(t.extras),
				]
			: []),
	]);
	const fait = r[0].meta.changes > 0;
	if (fait) {
		await noterCommande(d.commande.id, auteur, "Commande annulée", GENRES[x.genre].nom).run();
	}
	return fait;
}

/** Le prix convenu avec le client, tant que rien n'est versé ni annoncé. Zéro : c'est offert. */
export async function fixerPrix(
	d: Dossier,
	x: Extra,
	prix: number,
	auteur: string,
): Promise<boolean> {
	if (!Number.isInteger(prix) || prix < 0 || prix > MAX_PRIX || annonceDe(d, x)) {
		return false;
	}
	const r = await db()
		.prepare(
			`UPDATE extras SET prix = ?1, modifie_le = ?2,
			paiement = CASE WHEN ?1 = 0 THEN 'paid' WHEN paiement = 'paid' THEN 'unpaid' ELSE paiement END
			WHERE id = ?3 AND ${LIBRE}`,
		)
		.bind(prix, Date.now(), x.id)
		.run();
	const fait = r.meta.changes > 0;
	if (fait) {
		await noterCommande(
			x.commande_id,
			auteur,
			prix ? "Prix fixé" : "Offert",
			`${GENRES[x.genre].nom}${prix ? `, ${fcfa(prix)}` : ""}`,
		).run();
	}
	return fait;
}

/** Ce qu'un paiement hors ligne règlerait : celui que le client a annoncé, sinon cette seule commande. */
export function paiementAttendu(d: Dossier, x: Extra): Array<Achat> | null {
	const t = annonceDe(d, x);
	if (t) {
		return achatsDe(t);
	}
	return attendPaiement(x) && x.prix ? [{ id: x.id, genre: x.genre, prix: x.prix }] : null;
}
/** Note que l'argent est arrivé. Rend le montant, ou rien si aucun paiement n'est attendu. */
export async function recevoirExtra(d: Dossier, x: Extra, auteur: string): Promise<number | null> {
	const achats = paiementAttendu(d, x);
	if (!achats) {
		return null;
	}
	const t =
		annonceDe(d, x) ??
		(await ouvrirTransaction(d.commande, "total", x.prix!, null, "manuel", achats));
	return (await encaisser(t, "", auteur)) ? t.montant : null;
}

/** L'étape de la création. Elle ne dépend pas du paiement : c'est le propriétaire du site qui décide. */
export async function avancerExtra(
	x: Extra,
	etape: Exclude<Etape, "annulee">,
	auteur: string,
): Promise<boolean> {
	const r = await db()
		.prepare(
			"UPDATE extras SET production = ?1, modifie_le = ?2 WHERE id = ?3 AND production NOT IN (?1, 'annulee') AND paiement <> 'refunded'",
		)
		.bind(etape, Date.now(), x.id)
		.run();
	const fait = r.meta.changes > 0;
	if (fait) {
		await noterCommande(
			x.commande_id,
			auteur,
			GENRES[x.genre].nom,
			ETAPES[etape].toLowerCase(),
		).run();
	}
	return fait;
}

/**
 * Note un remboursement déjà fait par le propriétaire du site : rien ne part d'ici. Une création rendue en entier avant
 * d'être envoyée ne se fera pas. Rend la raison d'un refus.
 */
export async function rembourserExtra(
	d: Dossier,
	x: Extra,
	montant: number,
	auteur: string,
): Promise<string | null> {
	if (!Number.isInteger(montant) || montant < 1 || montant > x.paye) {
		return "Ce montant dépasse ce qui a été payé.";
	}
	const t = d.transactions.find(
		(y) =>
			(y.statut === "paid" || y.statut === "partially_refunded") &&
			y.montant - y.rembourse >= montant &&
			achatsDe(y).some((a) => a.id === x.id),
	);
	if (!t) {
		return "Cette commande a été payée en plusieurs fois : notez chaque remboursement à part.";
	}
	const POSSIBLE = `EXISTS (SELECT 1 FROM transactions WHERE id = ${t.id} AND rembourse = ${t.rembourse})`;
	const r = await db().batch([
		db()
			.prepare(
				`UPDATE extras SET paye = paye - ?1, rembourse = rembourse + ?1, modifie_le = ?2 WHERE id = ?3 AND paye >= ?1 AND ${POSSIBLE}`,
			)
			.bind(montant, Date.now(), x.id),
		db()
			.prepare(
				`UPDATE extras SET paiement = CASE WHEN paye <= 0 THEN 'refunded' WHEN paye >= prix THEN 'paid' ELSE 'partially_refunded' END,
				production = iif(paye <= 0 AND production <> 'envoyee', 'annulee', production) WHERE id = ? AND ${POSSIBLE}`,
			)
			.bind(x.id),
		db()
			.prepare(
				`INSERT INTO historique (commande_id, auteur, action, detail, le) SELECT ?, ?, 'Remboursement', ?, ? WHERE ${POSSIBLE}`,
			)
			.bind(
				d.commande.id,
				auteur,
				`${fcfa(montant)}, ${minuscule(GENRES[x.genre].nom)}`,
				Date.now(),
			),
		db()
			.prepare(
				`UPDATE transactions SET rembourse = rembourse + ?1, statut = iif(rembourse + ?1 >= montant, 'refunded', 'partially_refunded')
				WHERE id = ?2 AND rembourse = ?3`,
			)
			.bind(montant, t.id, t.rembourse),
	]);
	return r.at(-1)!.meta.changes > 0 ? null : "Ce paiement a changé entre-temps.";
}

/** Une ligne de la liste du propriétaire du site. Le carton a pu être supprimé depuis. */
export type LigneExtra = Extra & {
	nom: string;
	code: string | null;
	date: string | null;
	client: number | null;
	prenom: string | null;
	/** Le client dit avoir payé hors ligne : à confirmer. */
	annonce: number;
} & Partial<Pick<Evenement, "type" | "nom_type">>;
export const FILTRES_EXTRAS = { "": "En cours", envoyees: "Envoyées", toutes: "Toutes" };
const CONDITIONS: Record<string, string> = {
	"": `x.${EN_COURS.replace("paiement", "x.paiement")}`,
	envoyees: "x.production = 'envoyee'",
	toutes: "1",
};
/** En cours : d'abord ce qui attend le propriétaire du site, et la fête la plus proche. Ailleurs, les plus récentes. */
export async function listerExtras(
	filtre = "",
	{
		page = 1,
		parPage = 50,
		genre = "",
	}: { page?: number; parPage?: number; genre?: Genre | "" } = {},
) {
	const choisi = Object.hasOwn(CONDITIONS, filtre) ? filtre : "";
	const { results } = await db()
		.prepare(
			`SELECT x.*, COALESCE(e.titre, c.titre) nom, e.code, e.date, e.type, e.nom_type, u.id client, prenom, COUNT(*) OVER () trouves,
			(SELECT COUNT(*) FROM transactions t, json_each(t.extras) a WHERE t.commande_id = x.commande_id AND statut = 'pending'
				AND prestataire = 'manuel' AND a.value ->> '$.id' = x.id) annonce
			FROM extras x JOIN commandes c ON c.id = x.commande_id LEFT JOIN evenements e ON e.id = c.evenement_id
			LEFT JOIN utilisateurs u ON u.id = c.utilisateur_id WHERE ${CONDITIONS[choisi]} AND (?3 = '' OR genre = ?3)
			ORDER BY ${choisi ? "" : "CASE WHEN x.prix IS NULL OR annonce THEN 0 WHEN x.paiement IN ('paid', 'partially_refunded') THEN 1 ELSE 2 END, e.date IS NULL, e.date,"}
			x.id DESC LIMIT ?1 OFFSET ?2`,
		)
		.bind(parPage, (page - 1) * parPage, genre)
		.all<LigneExtra & { trouves: number }>();
	const trouves = results[0]?.trouves ?? 0;
	return {
		lignes: results,
		trouves,
		filtre: choisi,
		page,
		pages: Math.max(1, Math.ceil(trouves / parPage)),
	};
}
