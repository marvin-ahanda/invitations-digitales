/** Les exemples de cartons : quatre cartons complets, à ouvrir depuis l'accueil comme le ferait un invité. */
import { exemple, jour, TYPES } from "./modele.ts";
import type { Etape, Evenement } from "./modele.ts";
import type { Cadrage } from "./premiere/cadrage.ts";
import { ecrireStyle, lireStyle, ORIGINE } from "./style.ts";
import { clePremiere, CONSEILS } from "./themes.ts";

export interface Exemple {
	/** Ce qu'on fête, en deux mots. */
	fete: string;
	/** Le carton montré. Noms et lieux sont imaginaires. */
	e: Evenement;
}

const etapes = (...x: Array<[heure: string, titre: string, lieu?: string]>) =>
	JSON.stringify(x.map(([heure, titre, lieu = ""]): Etape => ({ heure, titre, lieu })));
/** Sa photo est dans public/premieres, préparée par outils/premieres.mjs qui donne aussi son cadrage. */
const carton = (
	cle: string,
	fete: string,
	cadrage: Omit<Cadrage, "d">,
	champs: Partial<Evenement>,
): Exemple => ({
	fete,
	e: exemple({
		code: cle,
		images: "/premieres",
		// Les salles sont imaginaires : le plan montre leur quartier, qui existe.
		lien_carte: `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: champs.adresse! }).toString()}`,
		portrait_id: `${cle}.webp`,
		silhouette_id: `${cle}-silhouette.webp`,
		cadrage: JSON.stringify({ ...cadrage, d: [0, 0, 1] }),
		droits: '["photo","rsvp","liste","galerie"]',
		publie: 1,
		...champs,
	}),
});

export const EXEMPLES: Record<string, Exemple> = {
	eden: carton(
		"eden",
		"Premier anniversaire",
		{
			l: 1080,
			h: 1582,
			p: [58, 136, 1044, 1504],
			t: [440, 418],
			v: [712, 136, 368, 512],
			c: ["#fbfbfc", "#f2f4f5", "#f2f7fa", "#fafbfd", "#eceeee"],
			b: "#bda38f",
		},
		{
			type: "anniversaire",
			modele: "photo-nom",
			ouverture: "ballons",
			titre: "Eden",
			age: 1,
			surtitre: "Papa, maman et toute la famille",
			phrase: "vous invitent à célébrer avec lui",
			mot: "Il y a un an, il tenait dans nos deux mains. Aujourd'hui il rit, il applaudit et il court presque. Venez souffler sa toute première bougie avec nous !",
			date: "2027-03-13",
			heure: "15:00",
			lieu: "Résidence Les Bougainvillées",
			adresse: "Bonamoussadi, Douala",
			style: '{"apparition":"montee","ambiance":"etoiles","presentation":"cartes"}',
			tenue: "Bleu, beige et ivoire",
			couleurs: "bleu,beige,ivoire",
			programme: etapes(
				["15:00", "Accueil et photos avec Eden"],
				["16:00", "Jeux et maquillage pour les enfants"],
				["17:00", "Gâteau et première bougie"],
				["18:00", "Buffet et ambiance en famille"],
			),
		},
	),
	"esther-et-ludovic": carton(
		"esther-et-ludovic",
		"Mariage",
		{
			l: 1080,
			h: 1349,
			p: [152, 226, 956, 1348],
			t: [552, 350],
			v: [0, 226, 220, 304],
			c: ["#81878a", "#83898c", "#82888b", "#7a7f83", "#6b7375"],
			b: "#755970",
		},
		{
			type: "mariage",
			modele: "photo-noces",
			ouverture: "porte",
			titre: "Esther & Ludovic",
			surtitre: "Les familles Ekambi et Fotso",
			phrase: "vous invitent au mariage de leurs enfants",
			mot: "Deux familles, deux villages, une seule histoire. Votre présence à nos côtés sera notre plus beau cadeau.",
			date: "2027-06-19",
			heure: "14:00",
			lieu: "Domaine des Palmiers",
			adresse: "Route des Chutes, Kribi",
			style: '{"apparition":"fondu","ambiance":"petales","presentation":"filets"}',
			tenue: "Bordeaux, rose et or",
			couleurs: "bordeaux,rose,or",
			programme: etapes(
				["10:30", "Mariage civil", "Mairie de Kribi"],
				["14:00", "Bénédiction nuptiale", "Au domaine"],
				["17:00", "Vin d'honneur face à la mer"],
				["20:00", "Dîner et soirée dansante"],
			),
		},
	),
	ryan: carton(
		"ryan",
		"16 ans",
		{
			l: 1080,
			h: 1918,
			p: [0, 180, 1078, 1916],
			t: [863, 470],
			v: [0, 180, 440, 612],
			c: ["#6d8130", "#5a6e1c", "#596732", "#596224", "#607a53"],
			b: "#aabbdf",
		},
		{
			type: "anniversaire",
			modele: "photo-plus",
			ouverture: "grattage",
			titre: "Ryan",
			age: 16,
			surtitre: "",
			phrase: "vous invite à fêter ses 16 ans avec lui",
			mot: "Seize ans, ça se fête en grand : grillades, tournoi de babyfoot et DJ jusqu'à minuit. Ne venez pas les mains vides, venez avec de l'énergie !",
			date: "2027-03-20",
			heure: "17:00",
			lieu: "Rooftop Le Belvédère",
			adresse: "Bastos, Yaoundé",
			style: '{"apparition":"cotes","presentation":"cartes"}',
			tenue: "Bleu et jaune citron",
			couleurs: "bleu,jaune,blanc",
			programme: etapes(
				["17:00", "Accueil et mur à photos"],
				["18:00", "Tournoi de babyfoot"],
				["19:30", "Grillades et buffet"],
				["20:30", "Gâteau, puis DJ"],
			),
		},
	),
	ornella: carton(
		"ornella",
		"30 ans",
		{
			l: 1080,
			h: 1919,
			p: [104, 190, 1000, 1918],
			t: [521, 498],
			v: [802, 190, 278, 388],
			c: ["#b3c9db", "#c6cfdc", "#cfcfdc", "#dad6da", "#d5d1d8"],
			b: "#c37c97",
		},
		{
			type: "anniversaire",
			modele: "photo-nom",
			style:
				'{"palette":"fuchsia","ecriture":"geante","apparition":"zoom","ambiance":"confettis","presentation":"cartes"}',
			ouverture: "cadeau",
			titre: "Ornella",
			age: 30,
			surtitre: "Oui, toi !",
			phrase: "Viens fêter mes 30 ans avec moi",
			mot: "Trente ans, et toujours la première sur la piste. J'ai réservé la villa, le traiteur et le DJ. Il ne manque plus que toi.",
			date: "2027-05-15",
			heure: "19:00",
			lieu: "Villa Hibiscus",
			adresse: "Bonapriso, Douala",
			tenue: "Rose, blanc et bonne humeur",
			couleurs: "fuchsia,rose,blanc",
			programme: etapes(
				["19:00", "Cocktail de bienvenue"],
				["20:30", "Dîner sur la terrasse"],
				["22:00", "Gâteau et surprises"],
				["22:30", "Afrobeats jusqu'au bout"],
			),
		},
	),
};
export const lireExemple = (cle: string | undefined): Exemple | undefined =>
	cle && Object.hasOwn(EXEMPLES, cle) ? EXEMPLES[cle] : undefined;

/** Un samedi à venir, dans deux mois environ : on y imagine bien une fête. */
export function samedi(): string {
	const dans = 56,
		reste = (6 - new Date(`${jour(dans)}T12:00Z`).getUTCDay() + 7) % 7;
	return jour(dans + reste);
}

/** Un carton neuf, habillé pour sa fête. */
export function commencer(type = "mariage"): Evenement {
	const { page, ouverture, palette, ecriture } = CONSEILS[type];
	return exemple({
		type,
		titre: "",
		lieu: "",
		phrase: TYPES[type].phrase,
		modele: `photo-${page}`,
		ouverture,
		style: ecrireStyle({ ...ORIGINE, palette, ecriture }),
	});
}
/** Le style d'un ancien modèle passe à la première page conseillée pour sa fête : il ne se propose plus. */
function rajeunir(e: Evenement): Partial<Evenement> | null {
	if (clePremiere(e.modele)) {
		return null;
	}
	const s = lireStyle(e),
		{ page, palette, ecriture } = CONSEILS[e.type];
	return {
		modele: `photo-${page}`,
		style: ecrireStyle({
			...s,
			palette: s.palette || palette,
			ecriture: s.ecriture || ecriture,
		}),
	};
}
/** Un carton neuf qui garde le style et les textes d'un ancien, pour un autre événement. */
export const reprendre = (e: Evenement): Evenement => ({
	...e,
	...rajeunir(e),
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
	portrait_id: null,
	silhouette_id: null,
	cadrage: "",
	photo_modele: "",
	droits: "[]",
});
