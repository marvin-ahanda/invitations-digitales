/** Les mots des grands titres : ceux des modèles, en anglais ou en français. Le client choisit la langue, pas le texte. */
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
export function motsDe(d: Donnees, langue: string): Mots {
	// Un événement nommé par le client garde son nom : il n'a pas de langue à choisir.
	const connu = Object.hasOwn(TITRES, d.type),
		l: Langue = connu && (langue === "fr" || langue === "en") ? langue : langueDe(d.type),
		[a, the, b, sigle, ouverture] = connu ? TITRES[d.type][l] : propres(d.fete);
	return {
		a,
		the,
		b,
		sigle: /^\d+$/.test(sigle) ? d.annee : sigle,
		voeux: VOEUX[VOEUX_DE[d.type] ?? "fete"][l],
		ouverture,
		langue: l,
	};
}
