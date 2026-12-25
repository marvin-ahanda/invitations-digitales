/** Les modèles de l'accueil : un carton complet par affiche, chacun avec son ouverture. « Recréer » part de l'un d'eux. */
import { exemple, jour } from "./modele.ts";
import type { Etape, Evenement } from "./modele.ts";

export interface Modele {
	/** Sur l'accueil, la fête que ce modèle commence. */
	fete?: string;
	/** Le carton montré. Noms et lieux précis sont imaginaires. */
	e: Partial<Evenement> & Pick<Evenement, "type" | "modele" | "ouverture" | "titre" | "lieu">;
	/** Ce qui remplace, sur un carton neuf, les textes propres à l'exemple. */
	neuf?: Partial<Evenement>;
}

const etapes = (...x: Array<[heure: string, titre: string]>) =>
	JSON.stringify(x.map(([heure, titre]): Etape => ({ heure, titre, lieu: "" })));

/** Dans l'ordre de la galerie. Les clés sont celles des affiches (src/themes.ts). */
export const EXEMPLES: Record<string, Modele> = {
	coeurs: {
		fete: "Save the date",
		e: {
			type: "mariage",
			modele: "affiche-coeurs",
			ouverture: "ecrin",
			titre: "Thierry & Carine",
			surtitre: "Avec la bénédiction de leurs familles",
			phrase: "ont la joie de vous convier à la célébration de leur mariage",
			date: "2027-06-19",
			heure: "15:00",
			lieu: "Domaine des Manguiers, Odza, Yaoundé",
			tenue: "Rouge passion et noir",
			couleurs: "rouge,noir",
			programme: etapes(
				["10:00", "Mariage à la mairie"],
				["15:00", "Bénédiction nuptiale"],
				["17:30", "Cocktail et photos"],
				["20:00", "Dîner et soirée dansante"],
			),
		},
	},
	ciel: {
		fete: "Baptême",
		e: {
			type: "bapteme",
			modele: "affiche-ciel",
			ouverture: "nuages",
			titre: "Baptême de Liam-Emmanuel",
			surtitre: "M. Rodrigue Mballa & Mme Solange Mballa",
			phrase: "vous invitent chaleureusement au baptême et à l'action de grâce de leur fils",
			date: "2027-04-18",
			heure: "10:00",
			lieu: "Chapelle Sainte-Anne, Omnisports, Yaoundé",
			tenue: "Tout en blanc et bleu ciel",
			couleurs: "blanc,ciel",
			programme: etapes(
				["10:00", "Messe et baptême"],
				["12:00", "Photos de famille"],
				["13:00", "Repas en famille"],
				["16:00", "Gâteau et action de grâce"],
			),
		},
		neuf: {
			surtitre: "",
			phrase: "vous invitent chaleureusement au baptême et à l'action de grâce de leur enfant",
		},
	},
	ocre: {
		fete: "Mariage",
		e: {
			type: "mariage",
			modele: "affiche-ocre",
			ouverture: "porte",
			titre: "Jean & Pauline",
			surtitre: "Avec la joie de leurs familles",
			phrase: "se disent oui",
			date: "2027-06-12",
			heure: "14:00",
			lieu: "Domaine de la Méfou, Mbalmayo",
			tenue: "Crème, chocolat et doré",
			couleurs: "ivoire,or,marron",
			programme: etapes(
				["11:00", "Mariage civil à la mairie"],
				["14:00", "Bénédiction nuptiale"],
				["17:00", "Vin d'honneur"],
				["19:30", "Dîner et bal"],
			),
		},
	},
	boss: {
		fete: "Anniversaire",
		e: {
			type: "anniversaire",
			modele: "affiche-boss",
			ouverture: "cadeau",
			titre: "Boris Ngassa",
			age: 30,
			surtitre: "30 ans, une seule fois !",
			phrase: "Viens fêter ça avec nous",
			date: "2027-05-22",
			heure: "19:00",
			lieu: "Rooftop Akwa, Douala",
			tenue: "Blanc, touche de rouge",
			couleurs: "blanc,rouge",
			programme: etapes(
				["19:00", "Accueil et photos"],
				["20:30", "Buffet, ndolé et grillades"],
				["22:00", "Gâteau"],
				["23:00", "DJ et piste"],
			),
		},
		neuf: { surtitre: "Une année de plus, ça se fête !" },
	},
	emeraude: {
		fete: "Noces",
		e: {
			type: "autre",
			nom_type: "Anniversaire de mariage",
			modele: "affiche-emeraude",
			ouverture: "livre",
			titre: "Monsieur & Madame Tchuente",
			age: 25,
			surtitre: "Leurs enfants vous invitent à fêter",
			phrase: "toutes ces années d'amour, de paix et de bonheur partagés",
			date: "2027-08-14",
			heure: "16:00",
			lieu: "Résidence familiale, Banengo, Bafoussam",
			tenue: "Émeraude et doré",
			couleurs: "or,vert",
			programme: etapes(
				["16:00", "Messe d'action de grâce"],
				["18:00", "Cocktail au jardin"],
				["19:30", "Dîner traditionnel"],
				["21:00", "Danses bamiléké et bal"],
			),
		},
	},
	toque: {
		fete: "Diplôme",
		e: {
			type: "diplome",
			modele: "affiche-toque",
			ouverture: "parchemin",
			titre: "Aminatou Bello",
			surtitre: "Ses parents, fiers et heureux,",
			phrase: "vous invitent à fêter son diplôme d'infirmière",
			date: "2027-07-17",
			heure: "16:00",
			lieu: "Palais des congrès, salle Baobab, Garoua",
			tenue: "Orange et chocolat",
			couleurs: "or,orange,marron",
			programme: etapes(
				["16:00", "Remise des diplômes"],
				["17:30", "Photos en toge"],
				["18:30", "Cocktail"],
				["20:00", "Dîner et musique"],
			),
		},
		neuf: { phrase: "vous invitent à fêter son diplôme" },
	},
	petales: {
		fete: "Mariage romantique",
		e: {
			type: "mariage",
			modele: "affiche-petales",
			ouverture: "petales",
			titre: "Franck & Ornella",
			surtitre: "Avec leurs parents, ils ont la joie",
			phrase: "de vous convier à la célébration de leur mariage",
			date: "2027-02-13",
			heure: "15:30",
			lieu: "Hôtel des Cascades, Kribi",
			tenue: "Noir, blanc et rouge",
			couleurs: "blanc,rouge,noir",
			programme: etapes(
				["11:00", "Mariage civil à la mairie"],
				["15:30", "Bénédiction nuptiale"],
				["18:00", "Cocktail et photos"],
				["20:00", "Dîner dansant"],
			),
		},
	},
	confettis: {
		fete: "Anniversaire d'enfant",
		e: {
			type: "anniversaire",
			modele: "affiche-confettis",
			ouverture: "ballons",
			titre: "Nathan",
			age: 5,
			surtitre: "Venez souffler ses bougies avec nous,",
			phrase: "jouer, danser et goûter au gâteau",
			date: "2027-07-24",
			heure: "14:00",
			lieu: "Espace de jeux Les Colibris, Bonamoussadi, Douala",
			tenue: "Bordeaux et blanc",
			couleurs: "blanc,bordeaux",
			programme: etapes(
				["14:00", "Accueil et maquillage"],
				["15:00", "Jeux et château gonflable"],
				["16:30", "Gâteau et bougies"],
				["17:30", "Mini-disco"],
			),
		},
	},
	drape: {
		fete: "Dot",
		e: {
			type: "dot",
			modele: "affiche-drape",
			ouverture: "rideau",
			titre: "Samuel & Audrey",
			surtitre: "Les familles Kamga et Essomba",
			phrase: "vous invitent à partager leur mariage coutumier",
			date: "2027-04-10",
			heure: "13:00",
			lieu: "Concession Kamga, Bandjoun",
			tenue: "Tenues traditionnelles, rouge et noir",
			couleurs: "rouge,noir",
			programme: etapes(
				["13:00", "Accueil des familles"],
				["14:00", "Remise de la dot"],
				["16:00", "Repas traditionnel"],
				["18:00", "Danses et ambiance"],
			),
		},
		neuf: { surtitre: "Leurs deux familles" },
	},
	adieu: {
		fete: "Hommage",
		e: {
			type: "hommage",
			modele: "affiche-adieu",
			ouverture: "enveloppe",
			titre: "Papa Antoine",
			age: 64,
			surtitre: "La famille Etoundi, ses enfants et petits-enfants",
			phrase: "vous invitent à lui rendre un dernier hommage",
			date: "2027-03-20",
			heure: "09:00",
			lieu: "Paroisse Saint-Paul, Mbalmayo",
			tenue: "Noir et blanc",
			couleurs: "blanc,noir",
			programme: etapes(
				["18:00", "Vendredi : veillée de prière"],
				["07:00", "Levée de corps"],
				["09:00", "Messe de requiem"],
				["12:00", "Inhumation au village"],
			),
		},
		neuf: { surtitre: "La famille, ses enfants et petits-enfants" },
	},
	chiffres: {
		e: {
			type: "anniversaire",
			modele: "affiche-chiffres",
			ouverture: "grattage",
			titre: "Stéphane Fokou Tabi",
			surtitre: "",
			phrase: "",
			date: "2027-09-25",
			heure: "18:00",
			lieu: "Jardin Le Baobab, Bastos, Yaoundé",
			tenue: "Chocolat et blanc",
			couleurs: "blanc,marron",
			programme: etapes(
				["18:00", "Accueil et cocktail"],
				["19:30", "Dîner"],
				["21:00", "Gâteau et discours"],
				["22:00", "Makossa et afrobeats"],
			),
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
export const montrer = (m: Modele) => exemple(m.e);

/** Un carton neuf qui garde tout du modèle, sauf ce qui est propre à chacun : les noms, l'âge, le jour et le lieu. */
export const recreer = (m: Modele) => ({
	...montrer(m),
	date: samedi(),
	titre: "",
	lieu: "",
	age: 0,
	...m.neuf,
});
/** Un carton neuf qui garde le style et les textes d'un ancien, pour un autre événement. */
export const reprendre = (e: Evenement): Evenement => ({
	...e,
	id: 0,
	code: "",
	publie: 0,
	titre: "",
	lieu: "",
	adresse: "",
	lien_carte: "",
	date: samedi(),
	limite_reponse: "",
	age: 0,
	photo_demandee_le: null,
	calque_id: null,
	couverture_id: null,
	photo_modele: "",
	droits: "[]",
});
