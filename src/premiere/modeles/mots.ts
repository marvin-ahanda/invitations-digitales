/** Les mots des grands titres : ceux des modèles, en anglais ou en français. Le client choisit sa langue, ou écrit le sien. */
import type { Donnees } from "../../affiches/donnees.ts";

export type Langue = "fr" | "en";
export interface Mots {
	/** « Happy Birthday » s'écrit en deux temps, « Save the Date » en trois. */
	a: string;
	the: string;
	b: string;
	/** De grandes initiales : « HBD ». */
	sigle: string;
	/** Trois vœux courts, sur les étiquettes. */
	voeux: readonly [string, string, string];
	/** Une ligne d'ouverture, au-dessus du titre. */
	ouverture: string;
	langue: Langue;
	/** Le titre écrit par le client, d'une seule tenue. */
	libre: string;
	/** Le grand titre entier, sur une ligne. */
	titre: string;
}
type Titre = readonly [a: string, the: string, b: string, sigle: string, ouverture: string];
const TITRES: Record<string, Record<Langue, Titre>> = {
	mariage: {
		en: ["Save", "the", "Date", "LOVE", "Love story"],
		fr: ["Réservez", "la", "Date", "OUI", "Notre histoire"],
	},
	dot: {
		en: ["Save", "the", "Date", "LOVE", "Traditional wedding"],
		fr: ["Notre", "", "Dot", "DOT", "Mariage coutumier"],
	},
	anniversaire: {
		en: ["Happy", "", "Birthday", "HBD", "A glorious celebration"],
		fr: ["Joyeux", "", "Anniversaire", "FÊTE", "Une belle fête"],
	},
	bapteme: {
		en: ["Holy", "", "Baptism", "BABY", "A blessed day"],
		fr: ["Saint", "", "Baptême", "BÉBÉ", "Un jour béni"],
	},
	naissance: {
		en: ["Welcome", "", "Baby", "BABY", "A new little star"],
		fr: ["Bienvenue", "", "Bébé", "BÉBÉ", "Une étoile est née"],
	},
	diplome: {
		en: ["Congrats", "", "Graduate", "2027", "A great achievement"],
		fr: ["Bravo", "", "Diplôme", "2027", "Une belle réussite"],
	},
	soiree: {
		en: ["The Big", "", "Night", "VIP", "A night to remember"],
		fr: ["Grande", "", "Soirée", "GALA", "Une nuit à part"],
	},
	professionnel: {
		en: ["Official", "", "Invitation", "VIP", "You are invited"],
		fr: ["Invitation", "", "Officielle", "PRO", "Vous êtes attendus"],
	},
	hommage: {
		en: ["In loving", "", "Memory", "1926", "Forever in our hearts"],
		fr: ["À sa", "", "Mémoire", "PAIX", "À jamais dans nos cœurs"],
	},
};
const VOEUX = {
	fete: {
		en: ["Joy", "Health", "Success"],
		fr: ["Joie", "Santé", "Succès"],
	},
	union: {
		en: ["Love", "Joy", "Family"],
		fr: ["Amour", "Joie", "Famille"],
	},
	reussite: {
		en: ["Work", "Courage", "Success"],
		fr: ["Travail", "Courage", "Réussite"],
	},
	soir: {
		en: ["Music", "Dance", "Elegance"],
		fr: ["Musique", "Danse", "Élégance"],
	},
	travail: {
		en: ["Meet", "Share", "Build"],
		fr: ["Écouter", "Partager", "Bâtir"],
	},
	paix: {
		en: ["Love", "Peace", "Memory"],
		fr: ["Amour", "Paix", "Souvenir"],
	},
} as const;
const VOEUX_DE: Record<string, keyof typeof VOEUX> = {
	mariage: "union",
	dot: "union",
	diplome: "reussite",
	soiree: "soir",
	professionnel: "travail",
	hommage: "paix",
};

/** La langue du titre d'origine, quand le client n'a rien choisi. */
export const langueDe = (type: string): Langue =>
	type === "mariage" || type === "anniversaire" ? "en" : "fr";

/** « Départ à la retraite » donne « Départ à la » et « Retraite » ; un seul mot s'annonce. */
function propres(fete: string): Titre {
	const mots = fete.trim().split(/\s+/),
		dernier = mots.pop() ?? "",
		b = dernier.charAt(0).toUpperCase() + dernier.slice(1);
	return [mots.join(" ") || "Invitation", "", b, "FÊTE", "Un jour à partager"];
}
/** « Save the Date » et « Réservez la Date » : ce que le formulaire propose pour chaque fête. */
export const INTITULES: Record<string, { en: string; fr: string; origine: Langue }> =
	Object.fromEntries(
		Object.entries(TITRES).map(([type, t]) => [
			type,
			{
				// Les modèles d'hommage ont chacun leur titre : seule sa langue se choisit.
				en: type === "hommage" ? "Titre" : t.en.slice(0, 3).filter(Boolean).join(" "),
				fr: type === "hommage" ? "Titre" : t.fr.slice(0, 3).filter(Boolean).join(" "),
				origine: langueDe(type),
			},
		]),
	);
/** « Bon anniversaire Maman » donne « BAM » ; un seul mot reste entier. */
const initiales = (t: string) => {
	const mots = t.split(/\s+/);
	return (
		mots.length < 2
			? t
			: mots
					.map((m) => /[\p{L}\d]/u.exec(m)?.[0] ?? "")
					.join("")
					.slice(0, 4)
	).toUpperCase();
};
/** Un titre libre dans les trois places d'un modèle. Les mots courts vont avec ce qui les suit. */
function libre(t: string): [string, string, string] {
	const mots = t.trim().split(/\s+/);
	if (mots.length === 1) {
		return ["", "", mots[0]];
	}
	// Deux lignes de longueurs voisines.
	let coupe = 1,
		ecart = Infinity;
	for (let n = 1; n < mots.length; n++) {
		const x = Math.abs(mots.slice(0, n).join(" ").length - mots.slice(n).join(" ").length);
		if (x < ecart) {
			ecart = x;
			coupe = n;
		}
	}
	return [mots.slice(0, coupe).join(" "), "", mots.slice(coupe).join(" ")];
}
/** Le titre écrit par le client, partagé entre les n places d'un modèle qui a le sien. */
export function partager(t: string, n: number): Array<string> {
	const mots = t.split(/\s+/),
		places = Array.from({ length: n }, () => "");
	if (n === 2) {
		const [a, , b] = libre(t);
		return a ? [a, b] : [b, ""];
	}
	for (const [k, m] of mots.entries()) {
		const place = Math.min(n - 1, Math.floor((k * n) / Math.max(n, mots.length)));
		places[place] = `${places[place]} ${m}`.trim();
	}
	return places;
}
export function motsDe(d: Donnees, langue: string, sien = ""): Mots {
	// Un événement nommé par le client garde son nom : il n'a pas de langue à choisir.
	const connu = Object.hasOwn(TITRES, d.type),
		l: Langue = connu && (langue === "fr" || langue === "en") ? langue : langueDe(d.type),
		[a, the, b, sigle, ouverture] = connu ? TITRES[d.type][l] : propres(d.fete),
		[x, y, z] = sien ? libre(sien) : [a, the, b];
	return {
		a: x,
		the: y,
		b: z,
		libre: sien,
		titre: [x, y, z].filter(Boolean).join(" "),
		sigle: sien ? initiales(sien) : /^\d+$/.test(sigle) ? d.annee : sigle,
		voeux: VOEUX[VOEUX_DE[d.type] ?? "fete"][l],
		ouverture,
		langue: l,
	};
}
