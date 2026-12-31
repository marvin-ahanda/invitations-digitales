/** Les exemples de cartons : quatre cartons complets, à ouvrir depuis l'accueil comme le ferait un invité. */
import { exemple, jour, TYPES } from "./modele.ts";
import type { Etape, Evenement, PORTRAIT } from "./modele.ts";
import type { Cadrage } from "./premiere/cadrage.ts";
import { ecrireStyle, lireStyle, ORIGINE } from "./style.ts";
import { CONSEILS, MODELES } from "./themes.ts";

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
		silhouette_id: `${cle}-${cadrage.f ? "seule" : "silhouette"}.webp`,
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
	"larissa-et-cedric": carton(
		"larissa-et-cedric",
		"Mariage",
		{
			l: 1080,
			h: 1356,
			p: [246, 438, 804, 1354],
			t: [579, 252],
			v: [0, 438, 278, 388],
			c: ["#f3ebc9", "#f2e28e", "#faf9f7", "#faf9f7", "#f9f6e9"],
			b: "#c8ba93",
			f: 1,
		},
		{
			type: "mariage",
			modele: "photo-cadres-or",
			ouverture: "porte",
			titre: "Larissa & Cédric",
			surtitre: "Les familles Mbarga et Talla",
			phrase: "ont la joie de vous convier au mariage de leurs enfants",
			mot: "Tout a commencé par un sourire, un dimanche de fleurs jaunes. Il ne manque que vous pour écrire la suite avec nous.",
			date: "2027-08-14",
			heure: "14:00",
			lieu: "Domaine des Tournesols",
			adresse: "Route de Kribi, Edéa",
			style: '{"apparition":"fondu","ambiance":"petales","presentation":"filets"}',
			tenue: "Jaune soleil, blanc et or",
			couleurs: "jaune,blanc,or",
			programme: etapes(
				["10:00", "Mariage civil", "Mairie d'Edéa"],
				["14:00", "Bénédiction nuptiale", "Au domaine"],
				["17:00", "Vin d'honneur au jardin"],
				["20:00", "Dîner et soirée dansante"],
			),
		},
	),
	alissa: carton(
		"alissa",
		"Remise de diplôme",
		{
			l: 1080,
			h: 951,
			p: [126, 124, 1036, 950],
			t: [544, 510],
			v: [0, 204, 302, 418],
			c: ["#f9f9f9", "#f9f9f9", "#f4f5f6", "#f0f3f7", "#eceff6"],
			b: "#97c4db",
			f: 1,
		},
		{
			type: "diplome",
			modele: "photo-toge-ciel",
			ouverture: "parchemin",
			titre: "Alissa Gassi",
			surtitre: "Ses parents, ses frères et ses sœurs",
			phrase: "vous invitent à célébrer sa réussite",
			mot: "Des nuits blanches, des cahiers pleins et beaucoup de prières : le diplôme est là ! Venez partager cette joie avec moi, elle est aussi la vôtre.",
			date: "2027-07-24",
			heure: "15:00",
			lieu: "Espace Les Flamboyants",
			adresse: "Bastos, Yaoundé",
			style: '{"langue":"en","apparition":"montee","ambiance":"confettis","presentation":"cartes"}',
			tenue: "Bleu ciel, noir et blanc",
			couleurs: "ciel,noir,blanc",
			programme: etapes(
				["15:00", "Accueil et photos en toge"],
				["16:00", "Mot de la famille et remise des cadeaux"],
				["17:30", "Buffet et rafraîchissements"],
				["19:00", "Musique et danse"],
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

/** Dans l'aperçu du formulaire, quelqu'un tient la place du client jusqu'à ce qu'il mette sa photo. */
type Figurant = Pick<Evenement, "images" | (typeof PORTRAIT)[number]>;
const BOUGIES: Figurant = {
	images: "/premieres",
	portrait_id: "bougie.webp",
	silhouette_id: "bougie-seule.webp",
	cadrage: JSON.stringify({
		l: 1080,
		h: 1500,
		p: [146, 232, 948, 1498],
		t: [545, 294],
		v: [822, 232, 258, 358],
		c: ["#292016", "#34281c", "#382b1f", "#34281c", "#292016"],
		b: "#9d9281",
		d: [0, 0, 1],
		f: 1,
	}),
};
/** Une fête sans exemple à elle : la dame d'un ancien exemple prête son visage aux modèles. */
const DAME: Figurant = {
	images: "/premieres",
	portrait_id: "vanessa.webp",
	silhouette_id: "vanessa-seule.webp",
	cadrage: JSON.stringify({
		l: 1080,
		h: 867,
		p: [186, 88, 914, 866],
		t: [514, 322],
		v: [722, 88, 358, 480],
		c: ["#9b1302", "#c23a28", "#ee643a", "#f87e28", "#f75d05"],
		b: "#391d30",
		d: [0, 0, 1],
		f: 1,
	}),
};
const FIGURANTS: Record<string, string> = {
	mariage: "larissa-et-cedric",
	dot: "larissa-et-cedric",
	diplome: "alissa",
	bapteme: "eden",
	naissance: "eden",
};
export function figurant(type: string): Figurant {
	// Jamais le visage d'une personne vivante sur un hommage.
	if (type === "hommage") {
		return BOUGIES;
	}
	if (!Object.hasOwn(FIGURANTS, type)) {
		return DAME;
	}
	const { images, portrait_id, silhouette_id, cadrage } = EXEMPLES[FIGURANTS[type]].e;
	return { images, portrait_id, silhouette_id, cadrage };
}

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
	if (MODELES.includes(e.modele)) {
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
export const reprendre = (e: Evenement): Evenement => {
	const x = { ...e, ...rajeunir(e) };
	return {
		...x,
		// Les mots écrits pour une personne ne passent pas à une autre.
		style: ecrireStyle({ ...lireStyle(x), grandTitre: "", retouches: {}, temoignages: [] }),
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
	};
};
