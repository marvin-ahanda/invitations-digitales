/** La grille tarifaire et ses règles : quel forfait pour combien d'invités, et ce qu'il reste à payer. */
import { env } from "cloudflare:workers";

/** Ce qu'un forfait ouvre sur le site. Le propriétaire du site coche ces droits dans Administration > Tarifs. */
export const DROITS = {
	photo: "Votre photo en première page",
	galerie: "Galerie de quatre photos",
	sans_filigrane: "Carton sans filigrane",
	liste: "Liste des invités, avec un lien pour chacun",
	gestion_avancee: "Plan de table, filtres et relances",
	import_export: "Import et export de la liste",
	suivi_rsvp: "Tableau de suivi des réponses",
	qr_evenement: "QR code de l'événement",
	accompagnateurs: "Accompagnateurs sur l'invitation d'un invité",
	qr_invites: "QR code pour chaque invité",
	entree: "Contrôle des entrées",
	statistiques: "Tableau de bord avancé et statistiques",
	livre_or: "Livre d'or des invités, à garder et à imprimer",
	priorite: "Traitement et assistance prioritaires",
} as const;
export type Droit = keyof typeof DROITS;
export const TOUS_DROITS = Object.keys(DROITS) as Array<Droit>;

/** Ce carton a-t-il ce droit ? */
export const peut = (e: { droits: string }, droit: Droit) => e.droits.includes(`"${droit}"`);

export interface Contenu {
	/** Une phrase sous le nom, sur la page des tarifs. */
	accroche?: string;
	/** Les lignes montrées au client. */
	points: Array<string>;
	droits: Array<Droit>;
	photos: number;
	corrections: number;
}
/** Un forfait tel qu'il est vendu : copié dans la transaction, puis dans la commande. */
export interface Offre {
	id: number | null;
	code: string;
	nom: string;
	capacite: number;
	prix: number;
	contenu: Contenu;
	/** Avant la réduction d'un code promo, déjà retirée de prix. */
	plein?: number;
	promo?: { id: number; code: string; reduction: number; commission: number };
}
export interface Forfait extends Offre {
	id: number;
	min: number;
	actif: boolean;
}

export const requeteForfaits = () => env.DB.prepare("SELECT * FROM forfaits ORDER BY ordre");
type LigneForfait = Omit<Forfait, "contenu" | "actif" | "min" | "capacite"> & {
	contenu: string;
	actif: number;
	min_invites: number;
	max_invites: number;
};
export const forfaits = ({ results }: D1Result): Array<Forfait> =>
	(results as Array<LigneForfait>).map((f) => ({
		id: f.id,
		code: f.code,
		nom: f.nom,
		min: f.min_invites,
		capacite: f.max_invites,
		prix: f.prix,
		contenu: JSON.parse(f.contenu) as Contenu,
		actif: !!f.actif,
	}));
/** Ceux que l'on vend aujourd'hui. */
export const lireGrille = async () =>
	forfaits(await requeteForfaits().all()).filter((f) => f.actif);

/** Le forfait qui correspond à ce nombre d'invités. Rien au-delà de la grille : c'est un devis. */
export const forfaitPour = (grille: Array<Forfait>, nombre: number): Forfait | null =>
	grille.find((f) => f.actif && nombre >= f.min && nombre <= f.capacite) ?? null;

export const NOMBRE_MAX = 100_000;
/** Un forfait qui monte jusque-là se vend sans limite. */
export const illimite = (capacite: number) => capacite >= NOMBRE_MAX;
/**
 * Le point de départ d'un carton quand aucun forfait gratuit n'est en vente : son auteur le compose et le voit en entier,
 * photo et galerie comprises, mais lui seul. Il prend un forfait pour le publier.
 */
export const APERCU: Offre = {
	id: null,
	code: "apercu",
	nom: "Aperçu",
	capacite: 0,
	prix: 0,
	contenu: {
		points: ["Votre carton complet, visible par vous seul"],
		droits: ["photo", "galerie"],
		photos: 0,
		corrections: 0,
	},
};
/** Le forfait gratuit, si le propriétaire du site en vend un. */
export const GRATUIT = "decouverte";
/** Ce carton attend encore son forfait. */
export const enApercu = (e: { capacite: number }) => e.capacite === 0;
/** Un nombre d'invités saisi, ou rien s'il n'est pas valable. */
export function lireNombre(saisie: string): number | null {
	const n = Number(saisie.replaceAll(/\s/g, ""));
	return Number.isInteger(n) && n >= 1 && n <= NOMBRE_MAX ? n : null;
}

/** 16 000 FCFA, sans retour à la ligne au milieu. */
export const nombreLisible = (n: number) => String(n).replaceAll(/\B(?=(\d{3})+$)/g, "\u00A0");
export const fcfa = (n: number) => `${nombreLisible(n)}\u00A0FCFA`;
/** « Jusqu'à 60 invités », ou « Invités illimités ». */
export const capaciteLisible = (n: number) =>
	illimite(n) ? "Invités illimités" : `Jusqu'à ${nombreLisible(n)}\u00A0invité${n > 1 ? "s" : ""}`;
/** « de 61 à 100 invités », ou « à partir de 101 invités ». */
export const tranche = (f: { min: number; capacite: number }) =>
	illimite(f.capacite)
		? `à partir de ${nombreLisible(f.min)} invités`
		: `de ${nombreLisible(f.min)} à ${nombreLisible(f.capacite)} invités`;
export const prixLisible = (n: number) => (n ? fcfa(n) : "Gratuit");

export type Paiement =
	| "unpaid"
	| "pending"
	| "partially_paid"
	| "paid"
	| "failed"
	| "refunded"
	| "partially_refunded";
/** Les étapes de la production d'un carton, sans lien avec son paiement. */
export type Production =
	| "received"
	| "awaiting_assets"
	| "assets_received"
	| "in_production"
	| "draft_ready"
	| "awaiting_client_approval"
	| "revision_requested"
	| "approved"
	| "published"
	| "completed";
export const PRODUCTION: Record<Production, string> = {
	received: "Commande reçue",
	awaiting_assets: "Photo en attente",
	assets_received: "Photo reçue",
	in_production: "Montage en cours",
	draft_ready: "Brouillon prêt",
	awaiting_client_approval: "En attente du client",
	revision_requested: "Correction demandée",
	approved: "Validé par le client",
	published: "Publié",
	completed: "Terminé",
};
/** Celles que l'administration choisit. Les autres suivent les versions : envoi, réponse du client, publication. */
export const ETAPES_MANUELLES: Array<Production> = [
	"received",
	"awaiting_assets",
	"assets_received",
	"in_production",
	"draft_ready",
	"completed",
];
/** Le propriétaire du site a quelque chose à faire. */
export const A_FAIRE: Array<Production> = [
	"awaiting_assets",
	"assets_received",
	"in_production",
	"draft_ready",
	"revision_requested",
];
export const PAIEMENTS: Record<Paiement, string> = {
	unpaid: "Non payé",
	pending: "Paiement en attente",
	partially_paid: "Acompte versé",
	paid: "Payé",
	failed: "Paiement échoué",
	refunded: "Remboursé",
	partially_refunded: "Remboursé en partie",
};

export interface Commande {
	id: number;
	evenement_id: number | null;
	utilisateur_id: number | null;
	titre: string;
	nombre_invites: number;
	forfait_id: number | null;
	forfait_code: string;
	forfait_nom: string;
	capacite: number;
	prix: number;
	devise: string;
	contenu: string;
	paye: number;
	rembourse: number;
	paiement: Paiement;
	production: Production;
	corrections: number;
	devis: string | null;
	/** Le code promo saisi avant le premier paiement, et ses taux de ce jour-là. */
	promo_id: number | null;
	promo_code: string;
	promo_reduction: number;
	promo_commission: number;
	cree_le: number;
	modifie_le: number;
}
export type Nature = "acompte" | "total" | "solde" | "complement";
export const NATURES: Record<Nature, string> = {
	acompte: "Acompte",
	total: "Paiement complet",
	solde: "Solde",
	complement: "Complément",
};
export interface Transaction {
	id: number;
	reference: string;
	commande_id: number;
	nature: Nature;
	montant: number;
	devise: string;
	statut: "pending" | "paid" | "failed" | "refunded" | "partially_refunded";
	rembourse: number;
	prestataire: "saspay" | "manuel";
	session: string;
	adresse: string;
	transaction_externe: string;
	forfait: string | null;
	promo_id: number | null;
	promo_commission: number;
	cree_le: number;
	confirme_le: number | null;
}
/** Le numéro que le client cite sur WhatsApp. */
export const numero = (c: Pick<Commande, "id">) => `CT-${String(c.id).padStart(5, "0")}`;
export const contenuDe = (c: Pick<Commande, "contenu">) => JSON.parse(c.contenu) as Contenu;

/**
 * Ce compte (u) peut avoir un code promo : il a payé un forfait, son accès est offert, ou il était ouvert avant les codes.
 * Un forfait offert à un seul carton, ou entièrement remboursé, ne compte pas.
 */
export const PEUT_PARTAGER =
	"(u.promo_permis OR u.formule = 'pro' OR EXISTS (SELECT 1 FROM commandes WHERE utilisateur_id = u.id AND capacite > 0 AND paye > 0))";
/** Un code promo se saisit avant le premier paiement. Il vaut ensuite pour toute la commande, compléments compris. */
export const promoPossible = (c: Pick<Commande, "paye" | "prix">) => c.paye === 0 && c.prix === 0;
/** Le forfait au prix de cette commande : moins cher si elle a un code promo. */
export const auPrixDe = <T extends Offre>(c: Commande, o: T): T =>
	c.promo_id
		? {
				...o,
				prix: Math.round((o.prix * (100 - c.promo_reduction)) / 100),
				plein: o.prix,
				promo: {
					id: c.promo_id,
					code: c.promo_code,
					reduction: c.promo_reduction,
					commission: c.promo_commission,
				},
			}
		: o;

export interface Bilan {
	/** Le forfait à prendre pour le nombre d'invités annoncé. Rien si celui en vigueur suffit. */
	cible: Offre | null;
	/** Au-delà de la grille, et sans proposition encore : le client doit nous écrire. */
	surDevis: boolean;
	/** Ce qui reste dû sur le forfait en vigueur. */
	solde: number;
	/** Les paiements possibles maintenant, le plus courant en premier. */
	choix: Array<{ nature: Nature; montant: number }>;
}
/**
 * Tout ce qu'il y a à payer, calculé ici et nulle part ailleurs : le navigateur n'envoie jamais de montant.
 * Le premier achat se règle par un acompte puis un solde, ou en une fois. Pour changer de forfait, on ne paie
 * que la différence avec ce qui est déjà versé.
 */
export function bilan(c: Commande, grille: Array<Forfait>, acompte: number): Bilan {
	const devis = c.devis ? (JSON.parse(c.devis) as Offre) : null,
		solde = Math.max(0, c.prix - c.paye - c.rembourse);
	if (c.nombre_invites <= c.capacite) {
		return {
			cible: null,
			surDevis: false,
			solde,
			choix: solde ? [{ nature: "solde", montant: solde }] : [],
		};
	}
	const choisi =
		devis && devis.capacite >= c.nombre_invites ? devis : forfaitPour(grille, c.nombre_invites);
	if (!choisi) {
		return {
			cible: null,
			surDevis: true,
			solde,
			choix: solde ? [{ nature: "solde", montant: solde }] : [],
		};
	}
	const cible = auPrixDe(c, choisi),
		premier = promoPossible(c),
		part = Math.ceil((cible.prix * acompte) / 100);
	return {
		cible,
		surDevis: false,
		solde,
		choix: !premier
			? [{ nature: "complement", montant: Math.max(0, cible.prix - c.paye) }]
			: part < cible.prix
				? [
						{ nature: "acompte", montant: part },
						{ nature: "total", montant: cible.prix },
					]
				: [{ nature: "total", montant: cible.prix }],
	};
}

/** Le premier forfait en vente qui ouvre ce droit. */
export const premierAvec = (grille: Array<Forfait>, droit: Droit) =>
	grille.find((f) => f.actif && f.contenu.droits.includes(droit)) ?? null;

/** Contrôle un forfait modifié et l'enregistre. Rend ce qui ne va pas ; rien n'est alors écrit. */
export async function ecrireForfait(
	grille: Array<Forfait>,
	neuf: Forfait,
): Promise<Record<string, string>> {
	const erreurs: Record<string, string> = {};
	if (!neuf.nom || neuf.nom.length > 40) {
		erreurs["nom"] = "Entre 1 et 40 caractères.";
	}
	if (
		neuf.code !== GRATUIT &&
		!(Number.isInteger(neuf.prix) && neuf.prix >= 1 && neuf.prix <= 100_000_000)
	) {
		erreurs["prix"] = "Indiquez un prix en francs, sans centimes.";
	}
	if (!Number.isInteger(neuf.min) || neuf.min < 1) {
		erreurs["min"] = "Indiquez un nombre à partir de 1.";
	}
	if (!Number.isInteger(neuf.capacite) || neuf.capacite < neuf.min || neuf.capacite > NOMBRE_MAX) {
		erreurs["max"] = "Indiquez un nombre au moins égal au minimum.";
	}
	if (!neuf.contenu.points.length || neuf.contenu.points.length > 20) {
		erreurs["points"] = "Entre 1 et 20 lignes.";
	}
	if ((neuf.contenu.accroche ?? "").length > 60) {
		erreurs["accroche"] = "60 caractères au plus.";
	}
	const autre = grille.find(
		(x) =>
			x.id !== neuf.id && x.actif && neuf.actif && neuf.min <= x.capacite && x.min <= neuf.capacite,
	);
	if (autre && !erreurs["min"] && !erreurs["max"]) {
		erreurs[autre.min < neuf.min ? "min" : "max"] = `Chevauche ${autre.nom}, ${tranche(autre)}.`;
	}
	if (neuf.code === GRATUIT && neuf.min !== 1) {
		erreurs["min"] = "Le forfait gratuit commence à 1 invité.";
	}
	if (!Object.keys(erreurs).length) {
		await env.DB.prepare(
			"UPDATE forfaits SET nom = ?, min_invites = ?, max_invites = ?, prix = ?, contenu = ?, actif = ?, modifie_le = ? WHERE id = ?",
		)
			.bind(
				neuf.nom,
				neuf.min,
				neuf.capacite,
				neuf.prix,
				JSON.stringify(neuf.contenu),
				neuf.actif ? 1 : 0,
				Date.now(),
				neuf.id,
			)
			.run();
	}
	return erreurs;
}
