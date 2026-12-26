/** Musique personnalisée et invitation en vidéo : ce que l'on commande et paie à part, une fois le carton payé. */
import { APERCU, fcfa, GRATUIT, NATURES } from "./forfaits.ts";
import type { Commande, Paiement, Transaction } from "./forfaits.ts";

export const GENRES = {
	musique: {
		nom: "Musique personnalisée",
		mon: "ma musique personnalisée",
		votre: "votre musique personnalisée",
		/** Ce que lit le client, tant que l'administration n'écrit pas autre chose. */
		texte:
			"Une chanson écrite pour votre événement, avec les prénoms et l'histoire que vous nous racontez.",
		choix: "Style de musique",
		styles: [
			"Je vous laisse choisir",
			"Afrobeat",
			"Makossa",
			"Bikutsi",
			"Mbolé",
			"Coupé-décalé",
			"Rumba",
			"Zouk",
			"Gospel",
			"R&B",
			"Musique traditionnelle",
			"Ballade douce",
		],
		question: "Que doit raconter la chanson ?",
		exemple: "Les prénoms à citer, une anecdote, votre message, la langue de la chanson.",
	},
	video: {
		nom: "Invitation en vidéo",
		mon: "mon invitation en vidéo",
		votre: "votre invitation en vidéo",
		texte: "Votre carton devient une vidéo, à envoyer sur WhatsApp et à mettre en statut.",
		choix: "Format",
		styles: ["Vertical, pour WhatsApp et les statuts", "Horizontal, pour une télévision"],
		question: "Que doit montrer la vidéo ?",
		exemple: "L'ambiance, ce qu'il faut mettre en avant, une phrase à afficher.",
	},
} as const;
/** Place laissée au client pour raconter ce qu'il veut. */
export const MAX_SOUHAITS = 1500;
export type Genre = keyof typeof GENRES;
export const TOUS_GENRES = Object.keys(GENRES) as Array<Genre>;

/** Où en est la création, sans lien avec le paiement. */
export type Etape = "a_faire" | "en_cours" | "envoyee" | "annulee";
export const ETAPES: Record<Etape, string> = {
	a_faire: "À faire",
	en_cours: "En cours",
	envoyee: "Envoyée",
	annulee: "Annulée",
};
export interface Extra {
	id: number;
	commande_id: number;
	genre: Genre;
	style: string;
	souhaits: string;
	whatsapp: string;
	/** Rien : le propriétaire du site le fixe. Zéro : offert. */
	prix: number | null;
	paye: number;
	rembourse: number;
	paiement: Exclude<Paiement, "partially_paid">;
	production: Etape;
	cree_le: number;
	modifie_le: number;
}

/** Ce que le propriétaire du site règle pour chaque genre, dans Administration > Tarifs. */
export interface Vente {
	/** Rien : le prix se fixe à chaque commande. */
	prix: number | null;
	actif: boolean;
	texte: string;
}
export type Ventes = Record<Genre, Vente>;
export function lireVentes(brut = "{}"): Ventes {
	const lues = JSON.parse(brut) as Partial<Ventes>;
	return Object.fromEntries(
		TOUS_GENRES.map((g) => [
			g,
			{ prix: null, actif: true, ...lues[g], texte: lues[g]?.texte || GENRES[g].texte },
		]),
	) as Ventes;
}
export const prixVente = (v: Pick<Vente, "prix">) => (v.prix ? fcfa(v.prix) : "Prix sur demande");

/** Le carton a un forfait, et mieux que le gratuit, payé ou offert : des extras peuvent s'y ajouter. */
export const avecExtras = (c: Pick<Commande, "forfait_code">) =>
	c.forfait_code !== GRATUIT && c.forfait_code !== APERCU.code;
/** Ni envoyée, ni annulée, ni remboursée. Une seule de chaque genre à la fois ; la même règle est écrite en SQL dans src/commandes-extras.ts. */
export const enCours = (x: Pick<Extra, "production" | "paiement">) =>
	(x.production === "a_faire" || x.production === "en_cours") && x.paiement !== "refunded";
/** Rien n'a encore été reçu pour cette commande, et elle tient toujours. */
export const attendPaiement = (x: Pick<Extra, "production" | "paiement">) =>
	x.production !== "annulee" && ["unpaid", "pending", "failed"].includes(x.paiement);

/** Où en est cette commande, dit au client. Vrai quand il n'a plus rien à faire. */
export function etatExtra(x: Pick<Extra, "prix" | "paiement" | "production">): [string, boolean] {
	if (x.production === "annulee") {
		return ["Annulée", false];
	}
	if (x.paiement === "refunded") {
		return ["Remboursée", false];
	}
	if (x.prix === null) {
		return ["Prix à venir", false];
	}
	if (attendPaiement(x)) {
		return [x.paiement === "pending" ? "Paiement à confirmer" : "À payer", false];
	}
	return [
		{ a_faire: "Bientôt en création", en_cours: "En création", envoyee: "Envoyée" }[x.production],
		true,
	];
}

/** Un extra réglé par un paiement, au prix que le client a vu. */
export interface Achat {
	id: number;
	genre: Genre;
	prix: number;
}
export const achatsDe = (t: Pick<Transaction, "extras">) =>
	t.extras ? (JSON.parse(t.extras) as Array<Achat>) : [];
export const somme = (achats: Array<Achat>) => achats.reduce((n, a) => n + a.prix, 0);
export const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
/** Montrée au client : en cours, ou déjà envoyée. */
export const visible = (x: Pick<Extra, "production" | "paiement">) =>
	x.production !== "annulee" && x.paiement !== "refunded";
/** « Musique personnalisée et invitation en vidéo » */
export const nommer = (genres: Array<Genre>) =>
	genres.map((g, n) => (n ? minuscule(GENRES[g].nom) : GENRES[g].nom)).join(" et ");
/** Ce que règle un paiement : une part du forfait, ou des extras. */
export const nomTransaction = (t: Pick<Transaction, "extras" | "nature">) =>
	t.extras ? nommer(achatsDe(t).map((a) => a.genre)) : NATURES[t.nature];

/** Les paiements hors ligne que le client a annoncés, et que le propriétaire du site doit confirmer. */
export const annonces = <T extends Pick<Transaction, "extras" | "statut" | "prestataire">>(
	transactions: Array<T>,
) => transactions.filter((t) => t.extras && t.statut === "pending" && t.prestataire === "manuel");
/**
 * Ce que le client peut régler maintenant, calculé ici et nulle part ailleurs. Ce qu'il a déjà annoncé attend notre
 * confirmation : on ne le lui redemande pas.
 */
export function aRegler(
	extras: Array<Extra>,
	transactions: Array<Pick<Transaction, "extras" | "statut" | "prestataire">>,
): Array<Achat> {
	const dits = new Set(annonces(transactions).flatMap((t) => achatsDe(t).map((a) => a.id)));
	return extras
		.flatMap((x) =>
			attendPaiement(x) && x.prix && !dits.has(x.id)
				? [{ id: x.id, genre: x.genre, prix: x.prix }]
				: [],
		)
		.toSorted((a, b) => a.id - b.id);
}
