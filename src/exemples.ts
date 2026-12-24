/** Les dix modèles de l'accueil : un par type d'événement, chacun avec son décor et son ouverture. « Recréer » part de l'un d'eux. */
import { exemple, jour, TYPES } from "./modele.ts";
import type { Evenement } from "./modele.ts";

export interface Modele {
	/** Sur l'accueil, au bouton qui commence un carton de ce genre. */
	nom: string;
	e: Partial<Evenement> & Pick<Evenement, "type" | "modele" | "ouverture" | "titre" | "lieu">;
}

export const EXEMPLES: Record<string, Modele> = {
	mariage: {
		nom: "Mariage",
		e: {
			type: "mariage",
			modele: "roses-blush",
			ouverture: "enveloppe",
			surtitre: "Avec leurs parents",
			titre: "Sandra & Yannick",
			phrase: TYPES["mariage"].phrase,
			lieu: "Domaine des Manguiers",
			tenue: "Rose poudré et or",
			couleurs: "or,rose",
		},
	},
	dot: {
		nom: "Dot",
		e: {
			type: "dot",
			modele: "toghu-ebene",
			ouverture: "parchemin",
			surtitre: "Les familles Nfor et Mbah",
			titre: "Grace & Collins",
			phrase: TYPES["dot"].phrase,
			heure: "13:00",
			lieu: "Concession familiale, Bamenda",
			tenue: "Toghu et tenues de fête",
			couleurs: "orange,rouge,noir",
		},
	},
	bapteme: {
		nom: "Baptême",
		e: {
			type: "bapteme",
			modele: "arche-olive",
			ouverture: "petales",
			surtitre: "Monsieur et Madame Essomba",
			titre: "Baptême de Maya",
			phrase: TYPES["bapteme"].phrase,
			heure: "10:00",
			lieu: "Chapelle Sainte-Anne",
			tenue: "Tout en blanc",
			couleurs: "blanc",
		},
	},
	gala: {
		nom: "Soirée, gala",
		e: {
			type: "soiree",
			modele: "deco-emeraude",
			ouverture: "rideau",
			surtitre: "Le comité des fêtes",
			titre: "Gala du Nouvel An",
			phrase: TYPES["soiree"].phrase,
			heure: "20:00",
			lieu: "Hôtel du Parc, Douala",
			tenue: "Émeraude et or",
			couleurs: "or,vert",
		},
	},
	anniversaire: {
		nom: "Anniversaire",
		e: {
			type: "anniversaire",
			modele: "confettis-fete",
			ouverture: "cadeau",
			titre: "Noah a 7 ans",
			phrase: "Gâteau, jeux et musique tout l'après-midi",
			lieu: "Chez Mamie Rose",
			tenue: "Couleurs vives",
			couleurs: "jaune,rouge,bleu",
		},
	},
	fiancailles: {
		nom: "Fiançailles",
		e: {
			type: "autre",
			nom_type: "Fiançailles",
			modele: "marbre-noir",
			ouverture: "ecrin",
			surtitre: "Avec leurs familles",
			titre: "Léa & Moussa",
			phrase: TYPES["autre"].phrase,
			heure: "17:00",
			lieu: "Plage de Kribi",
			tenue: "Noir et or",
			couleurs: "or,noir",
		},
	},
	naissance: {
		nom: "Naissance",
		e: {
			type: "naissance",
			modele: "nuage-rose",
			ouverture: "grattage",
			titre: "C'est une fille !",
			phrase: TYPES["naissance"].phrase,
			lieu: "Chez Rose et Paul",
			tenue: "Rose et blanc",
			couleurs: "blanc,rose",
		},
	},
	diplome: {
		nom: "Diplôme",
		e: {
			type: "diplome",
			modele: "nuit-minuit",
			ouverture: "ballons",
			surtitre: "Sa famille",
			titre: "Brice est ingénieur !",
			phrase: "Venez fêter avec nous la fin de ses études",
			heure: "19:00",
			lieu: "Salle des Palmiers",
			tenue: "Bleu et argent",
			couleurs: "argent,bleu",
		},
	},
	forum: {
		nom: "Conférence",
		e: {
			type: "professionnel",
			modele: "aura-aube",
			ouverture: "porte",
			surtitre: "Le réseau des entrepreneures",
			titre: "Forum des créatrices",
			phrase: TYPES["professionnel"].phrase,
			heure: "09:00",
			lieu: "Maison des associations",
		},
	},
	hommage: {
		nom: "Hommage",
		e: {
			type: "hommage",
			modele: "ndop-indigo",
			ouverture: "livre",
			surtitre: "Ses enfants et petits-enfants",
			titre: "Hommage à Papa Joseph",
			phrase: TYPES["hommage"].phrase,
			heure: "11:00",
			lieu: "Bafoussam",
			tenue: "Noir et blanc",
			couleurs: "blanc,noir",
		},
	},
};

/** Le modèle que désigne « ?comme= », dans une adresse du site ou seul. */
export function lireExemple(cle: string | undefined): Modele | undefined {
	return cle && Object.hasOwn(EXEMPLES, cle) ? EXEMPLES[cle] : undefined;
}

/** Un samedi à venir, dans deux mois environ : on y imagine bien une fête. */
export function samedi(): string {
	const dans = 56,
		reste = (6 - new Date(`${jour(dans)}T12:00Z`).getUTCDay() + 7) % 7;
	return jour(dans + reste);
}

/** Le carton d'exemple, tel qu'on le montre. */
export const montrer = (m: Modele) => exemple({ date: samedi(), phrase: "", ...m.e });

/** Un carton neuf qui garde l'allure du modèle. Les noms et le lieu restent à écrire : ils sont propres à chacun. */
export const recreer = (m: Modele) => ({ ...montrer(m), surtitre: "", titre: "", lieu: "" });
