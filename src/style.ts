/**
 * Le style propre à un carton : couleurs, écriture, animations, place des photos et rubriques. Il est rangé en JSON dans
 * evenements.style ; vide, le carton garde celui de son modèle. Tout ce qui se choisit est dans les listes ci-dessous.
 */
import type { Police } from "./affiches/texte.ts";
import { BLANC, clarte, contraste, lisible, melanger, NOIR } from "./couleur.ts";
import type { Textes } from "./affiches/retouches.ts";
import { corpsDe, ECRITURES, habitDe } from "./ecritures.ts";
import { sobre } from "./modele.ts";
import type { Evenement } from "./modele.ts";
import { estPolice, INFORMATIONS } from "./polices.ts";
import { cleAffiche, clePremiere, lireDecor, lireModele, PREMIERES } from "./themes.ts";
import type { Allure, Theme, Variante } from "./themes.ts";

export interface Couleurs {
	fond: string;
	encre: string;
	accent: string;
}
export const PALETTES: Record<string, Couleurs & { nom: string }> = {
	ivoire: { nom: "Ivoire et or", fond: "#fbf6ec", encre: "#3a2f24", accent: "#8c621a" },
	blanc: { nom: "Blanc et noir", fond: "#ffffff", encre: "#1b1b1b", accent: "#1b1b1b" },
	noir: { nom: "Noir et or", fond: "#100e0c", encre: "#f6efe2", accent: "#e2b75e" },
	nuit: { nom: "Nuit et champagne", fond: "#0f1a33", encre: "#f4efe2", accent: "#e8c577" },
	bordeaux: { nom: "Bordeaux", fond: "#3d0b18", encre: "#fcefe9", accent: "#f0bf8f" },
	rose: { nom: "Rose poudré", fond: "#fbe9e8", encre: "#4c2530", accent: "#a83a5b" },
	corail: { nom: "Corail", fond: "#fff1ea", encre: "#4a1f1a", accent: "#c0392b" },
	terre: { nom: "Terracotta", fond: "#fbeee4", encre: "#47261a", accent: "#a84a28" },
	chocolat: { nom: "Chocolat", fond: "#2a1710", encre: "#fbf0e2", accent: "#e7b27a" },
	sauge: { nom: "Sauge", fond: "#eef2e8", encre: "#2d3a2a", accent: "#4f6d3a" },
	emeraude: { nom: "Émeraude", fond: "#05291f", encre: "#effbf5", accent: "#f0cf7f" },
	ciel: { nom: "Bleu ciel", fond: "#e3f0fa", encre: "#17364f", accent: "#1b5f9a" },
	lavande: { nom: "Lavande", fond: "#f0ebfa", encre: "#33254f", accent: "#6b45a8" },
	wax: { nom: "Wax", fond: "#1436a8", encre: "#ffffff", accent: "#ffc61a" },
	caramel: { nom: "Crème et caramel", fond: "#fbf0e0", encre: "#16243f", accent: "#a9662a" },
	citron: { nom: "Bleu et citron", fond: "#08244a", encre: "#ffffff", accent: "#e9f34a" },
	fuchsia: { nom: "Fuchsia", fond: "#a80059", encre: "#ffffff", accent: "#ffd0e6" },
};

/** Les langues du grand titre. Le reste du carton est en français. */
export const LANGUES: Record<string, string> = { fr: "Français", en: "Anglais" };

/** Comment les rubriques arrivent quand l'invité descend dans la page. */
export const APPARITIONS: Record<string, string> = {
	aucune: "Aucune",
	fondu: "Fondu",
	montee: "Elles montent",
	cotes: "Par les côtés",
	zoom: "Elles grandissent",
	voile: "Elles se dévoilent",
	bascule: "Elles basculent",
};
/** Ce qui flotte doucement sur la page, dans la couleur des titres. Tracés dans un carré de 24. */
export const AMBIANCES: Record<string, { nom: string; trace: string; sobre?: boolean }> = {
	petales: {
		nom: "Pétales",
		trace: "M12 2c5 4 8 9 6 14-1.4 3.6-4 6-6 6s-4.6-2.4-6-6C4 11 7 6 12 2Z",
		sobre: true,
	},
	coeurs: {
		nom: "Cœurs",
		trace: "M12 21C4 15 1.5 11 3 7c1.6-4 6.6-4 9 0 2.4-4 7.4-4 9 0 1.5 4-1 8-9 14Z",
	},
	etoiles: {
		nom: "Étoiles",
		trace: "M12 1c.9 7 3.5 10 11 11-7.5 1-10.1 4-11 11-.9-7-3.5-10-11-11 7.5-1 10.1-4 11-11Z",
		sobre: true,
	},
	confettis: { nom: "Confettis", trace: "M5 7l12-3 2 9-12 3Z" },
	paillettes: { nom: "Paillettes", trace: "M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10Z", sobre: true },
	flocons: {
		nom: "Flocons",
		trace:
			"M11 1h2v7.3l6.3-3.7 1 1.8L14 10.1V12l7.3 3.9-1 1.7L13 14.8V23h-2v-8.2l-7.3 2.8-1-1.7L10 12v-1.9L3.7 6.4l1-1.8L11 8.3Z",
		sobre: true,
	},
	feuilles: {
		nom: "Feuilles",
		trace: "M4 21C3 11 9 3 21 3c0 11-6 17-14 15.5L15 9 5.5 17.5 5.2 21Z",
		sobre: true,
	},
};

/** La place des photos de la galerie. */
export const DISPOSITIONS: Record<string, string> = {
	grille: "Grille",
	mosaique: "Mosaïque",
	bande: "À faire glisser",
	polaroids: "Tirages inclinés",
	colonne: "En grand",
	reparties: "Entre les rubriques",
};
export const CADRES: Record<string, string> = {
	tirage: "Bord clair",
	filet: "Filet",
	net: "Sans cadre",
	arrondi: "Coins ronds",
	arche: "Arche",
	rond: "Ronds",
};
export const PRESENTATIONS: Record<string, string> = {
	libre: "Libre",
	filets: "Séparées d'un filet",
	cartes: "En cartes",
	encadres: "Encadrées",
};

/** Les rubriques sous le carton, dans l'ordre d'origine. titre : ce que le client peut réécrire. */
export const RUBRIQUES: Record<string, { nom: string; titre?: string; fixe?: boolean }> = {
	// La première page des modèles d'aujourd'hui ne porte que le titre, les noms et la date : la phrase vient juste dessous.
	invitation: { nom: "Phrase d'invitation" },
	date: { nom: "Date et heure" },
	compte: { nom: "Compte à rebours" },
	mot: { nom: "Mot aux invités" },
	// Pour un hommage seulement : ce que disent les proches, avec leur nom et leur lien.
	temoignages: { nom: "Témoignages", titre: "Témoignages" },
	programme: { nom: "Programme", titre: "Programme" },
	theme: { nom: "Thème vestimentaire", titre: "Thème" },
	rendezvous: { nom: "Lieu et plan", titre: "Le lieu" },
	galerie: { nom: "Galerie photos", fixe: true },
	libre1: { nom: "Rubrique ajoutée" },
	libre2: { nom: "Rubrique ajoutée" },
	libre3: { nom: "Rubrique ajoutée" },
	contact: { nom: "Contact", titre: "Contact" },
	// Présente sur tous les cartons : elle se déplace, mais ne se cache pas.
	reponse: { nom: "Réponse de l'invité", titre: "Serez-vous des nôtres ?", fixe: true },
};
/** Le titre d'une rubrique quand le client ne l'a pas réécrit. */
export const titreRubrique = (e: Evenement, k: string) =>
	k === "reponse" && sobre(e) ? "Pourrez-vous venir ?" : RUBRIQUES[k].titre;
const CLES = Object.keys(RUBRIQUES);
export const LIBRES = CLES.filter((k) => k.startsWith("libre"));
export const MAX_TITRE_RUBRIQUE = 40,
	MAX_TEXTE_RUBRIQUE = 800,
	MAX_GRAND_TITRE = 40,
	MAX_TEMOIGNAGES = 8,
	/** Longueurs d'un témoignage. */
	TEMOIN = { nom: 60, lien: 40, texte: 700 } as const,
	/** Un texte réécrit sur la première page. */
	MAX_RETOUCHE = 90;
const MAX_RETOUCHES = 40;

/** Ce que dit un proche, signé de son nom et de son lien avec la personne honorée. */
export interface Temoignage {
	nom: string;
	lien: string;
	texte: string;
}

export interface Style {
	palette: string;
	/** Les couleurs du client, quand palette vaut « libre ». */
	couleurs: Couleurs | null;
	ecriture: string;
	/** Langue du grand titre de la première page : « fr », « en », ou celle du modèle. */
	langue: string;
	/** Textes de la page un peu plus grands. */
	grand: boolean;
	apparition: string;
	ambiance: string;
	disposition: string;
	cadre: string;
	presentation: string;
	ordre: Array<string>;
	caches: Array<string>;
	titres: Record<string, string>;
	textes: Record<string, string>;
	/** La police choisie pour chaque information (src/polices.ts). */
	polices: Record<string, Police>;
	/** Textes de la première page réécrits ou retirés (src/affiches/retouches.ts). */
	retouches: Textes;
	/** Le grand titre écrit par le client, à la place de celui du modèle. */
	grandTitre: string;
	temoignages: Array<Temoignage>;
}
export const ORIGINE: Style = {
	palette: "",
	couleurs: null,
	ecriture: "",
	langue: "",
	grand: false,
	apparition: "",
	ambiance: "",
	disposition: "",
	cadre: "",
	presentation: "",
	ordre: CLES,
	caches: [],
	titres: {},
	textes: {},
	polices: {},
	retouches: {},
	grandTitre: "",
	temoignages: [],
};

const TEINTE = /^#[\da-f]{6}$/;
const objet = (x: unknown) =>
	(typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
const mots = (x: unknown) =>
	Array.isArray(x) ? x.filter((k): k is string => typeof k === "string") : [];
const parmi = (x: unknown, liste: object) =>
	typeof x === "string" && Object.hasOwn(liste, x) ? x : "";
/** Le premier choix de ces listes est celui de tous les modèles : il ne se garde pas. */
const autre = (x: unknown, liste: object) => {
	const k = parmi(x, liste);
	return k === Object.keys(liste)[0] ? "" : k;
};
const ligne = (x: unknown, max: number) =>
	typeof x === "string" ? x.replaceAll("\r\n", "\n").trim().slice(0, max) : "";

/** Une seule ligne, sans caractère invisible. */
const simple = (x: unknown, max: number) =>
	ligne(x, 1000)
		.replaceAll(/[\s\p{Cc}]+/gu, " ")
		.trim()
		.slice(0, max);
function lireRetouches(x: unknown): Textes {
	const garde: Array<[string, readonly [string, string]]> = [];
	for (const [signe, v] of Object.entries(objet(x)).slice(0, MAX_RETOUCHES)) {
		if (Array.isArray(v) && signe && signe.length <= 200 && signe !== "__proto__") {
			const origine = typeof v[1] === "string" ? v[1].slice(0, 200) : "",
				texte = simple(v[0], MAX_RETOUCHE);
			if (origine && texte !== origine) {
				garde.push([signe, [texte, origine]]);
			}
		}
	}
	return Object.fromEntries(garde);
}
const lireTemoignages = (x: unknown): Array<Temoignage> =>
	(Array.isArray(x) ? x : [])
		.map((t) => {
			const o = objet(t);
			return {
				nom: simple(o["nom"], TEMOIN.nom),
				lien: simple(o["lien"], TEMOIN.lien),
				texte: ligne(o["texte"], TEMOIN.texte),
			};
		})
		.filter((t) => t.nom || t.texte)
		.slice(0, MAX_TEMOIGNAGES);

/** Ne garde que ce qui existe : rien d'autre que ces choix n'entre dans une page. */
export function nettoyer(brut: unknown): Style {
	const x = objet(brut),
		c = objet(x["couleurs"]),
		titres = objet(x["titres"]),
		textes = objet(x["textes"]);
	const teinte = (k: keyof Couleurs) => {
			const s = c[k];
			return typeof s === "string" && TEINTE.test(s.toLowerCase()) ? s.toLowerCase() : "";
		},
		[fond, encre, accent] = [teinte("fond"), teinte("encre"), teinte("accent")],
		couleurs = fond && encre && accent ? { fond, encre, accent } : null;
	const voulu = mots(x["ordre"]).filter((k, n, l) => CLES.includes(k) && l.indexOf(k) === n);
	// Une rubrique que l'ordre ne cite pas reprend sa place d'origine, après celle qui la précédait.
	for (const [n, k] of CLES.entries()) {
		if (!voulu.includes(k)) {
			voulu.splice(n ? voulu.indexOf(CLES[n - 1]) + 1 : 0, 0, k);
		}
	}
	const reecrits: Array<[string, string]> = [],
		ecrits: Array<[string, string]> = [];
	for (const [k, r] of Object.entries(RUBRIQUES)) {
		const libre = LIBRES.includes(k),
			titre = ligne(titres[k], MAX_TITRE_RUBRIQUE).replaceAll(/\s+/g, " "),
			texte = libre ? ligne(textes[k], MAX_TEXTE_RUBRIQUE) : "";
		if (titre && titre !== r.titre && (libre || r.titre)) {
			reecrits.push([k, titre]);
		}
		if (texte) {
			ecrits.push([k, texte]);
		}
	}
	return {
		palette: x["palette"] === "libre" && couleurs ? "libre" : parmi(x["palette"], PALETTES),
		couleurs: x["palette"] === "libre" ? couleurs : null,
		ecriture: parmi(x["ecriture"], ECRITURES),
		langue: parmi(x["langue"], LANGUES),
		grand: x["grand"] === true,
		apparition: parmi(x["apparition"], APPARITIONS),
		ambiance: parmi(x["ambiance"], AMBIANCES),
		disposition: autre(x["disposition"], DISPOSITIONS),
		cadre: autre(x["cadre"], CADRES),
		presentation: autre(x["presentation"], PRESENTATIONS),
		ordre: voulu,
		caches: CLES.filter((k) => !RUBRIQUES[k].fixe && mots(x["caches"]).includes(k)),
		titres: Object.fromEntries(reecrits),
		textes: Object.fromEntries(ecrits),
		polices: Object.fromEntries(
			Object.keys(INFORMATIONS).flatMap((k) => {
				const p = objet(x["polices"])[k];
				return estPolice(p) ? [[k, p]] : [];
			}),
		),
		retouches: lireRetouches(x["retouches"]),
		grandTitre: simple(x["grandTitre"], MAX_GRAND_TITRE),
		temoignages: lireTemoignages(x["temoignages"]),
	};
}
type AvecStyle = Pick<Evenement, "modele"> & { style?: string | undefined };
/** Le style d'un carton. Les listes n'apportent pas toujours la colonne : le modèle seul parle alors. */
export function lireStyle(e: { style?: string | undefined }): Style {
	if (!e.style) {
		return ORIGINE;
	}
	try {
		return nettoyer(JSON.parse(e.style));
	} catch {
		return ORIGINE;
	}
}
/** Ce que garde la base : seulement ce qui s'écarte du modèle, et rien si rien ne s'en écarte. */
export function ecrireStyle(s: Style): string {
	const change = Object.entries(s).filter(
		([k, v]) => JSON.stringify(v) !== JSON.stringify(ORIGINE[k as keyof Style]),
	);
	return change.length ? JSON.stringify(Object.fromEntries(change)) : "";
}

export const couleursDe = (s: Style): Couleurs | null =>
	s.palette === "libre" ? s.couleurs : s.palette ? PALETTES[s.palette] : null;
/** Les couleurs choisies, rendues lisibles : un texte trop proche du fond est foncé ou éclairci. */
export function corriger({ fond, encre, accent }: Couleurs): Couleurs {
	return { fond, encre: lisible(encre, fond, 5), accent: lisible(accent, fond, 3.4) };
}
function teindre(v: Variante, c: Couleurs): Variante {
	const { fond, encre, accent } = corriger(c),
		// L'enveloppe, la porte ou l'écrin prennent la couleur vive, assez foncée pour porter un texte clair.
		vive = clarte(fond) < 0.2 && contraste(fond, v.metal) > 3 ? melanger(fond, BLANC, 0.1) : accent,
		velours = clarte(vive) > 0.16 ? melanger(vive, NOIR, 0.38) : vive;
	return {
		...v,
		fond,
		encre,
		accent,
		surAccent: contraste(BLANC, accent) > contraste(NOIR, accent) ? BLANC : "#14110e",
		velours,
		ombre: clarte(fond) > 0.25 ? velours : NOIR,
	};
}
function ecrire<T extends Allure>(t: T, cle: string): T {
	return cle ? { ...t, ...habitDe(cle) } : t;
}
/** L'écriture d'un carton avec photo : celle que le client a choisie, ou celle de sa mise en page. */
export function ecritureDe(e: AvecStyle): { police: Police; corps: Police; capitales: boolean } {
	const cle = lireStyle(e).ecriture || PREMIERES[clePremiere(e.modele) || "nom"].ecriture,
		{ police, capitales } = ECRITURES[cle];
	return { police, corps: corpsDe(cle), capitales: !!capitales };
}

/** Le modèle d'un carton, habillé de son style : ce que suivent la page et l'ouverture. */
export function allure(e: AvecStyle): { theme: Allure; variante: Variante } {
	const { theme, variante } = lireModele(e.modele),
		s = lireStyle(e),
		c = couleursDe(s);
	return { theme: ecrire(theme, s.ecriture), variante: c ? teindre(variante, c) : variante };
}
/** Le même, pour un texte posé sur l'image d'un décor : une couleur qui s'y perdrait est laissée de côté. */
export function allureDecor(e: AvecStyle): { theme: Theme; variante: Variante } {
	const { theme, variante: v } = lireDecor(e.modele),
		s = lireStyle(e),
		c = couleursDe(s);
	return {
		theme: ecrire(theme, s.ecriture),
		variante: c
			? {
					...v,
					encre: contraste(c.encre, v.fond) >= 5 ? c.encre : v.encre,
					accent: contraste(c.accent, v.fond) >= 3.4 ? c.accent : v.accent,
				}
			: v,
	};
}
/** Ce que le style change au nom écrit sur une affiche. */
export interface StyleNom {
	/** Le titre du carton : seuls les textes qui en viennent changent. */
	titre: string;
	police: Police | null;
	liee: boolean;
	couleur: string | null;
}
export function styleNom(e: AvecStyle & Pick<Evenement, "titre">): StyleNom | null {
	const s = lireStyle(e),
		c = couleursDe(s),
		ecriture = s.ecriture ? ECRITURES[s.ecriture] : null;
	return cleAffiche(e.modele) && (c || ecriture)
		? {
				titre: e.titre.trim(),
				police: ecriture?.police ?? null,
				liee: !!ecriture?.liee,
				couleur: c?.accent ?? null,
			}
		: null;
}

/** Ce que le client a écrit, et non choisi : revenir au style du modèle ne l'efface pas. */
export const ecrits = ({ langue, grandTitre, retouches, temoignages }: Style) => ({
	langue,
	grandTitre,
	retouches,
	temoignages,
});

/** « Couleurs : Sauge. Écriture : Plume. » : ce qui distingue ce carton de son modèle. */
export function resumeStyle(e: { style?: string | undefined }): string {
	const s = lireStyle(e),
		points = [
			s.palette &&
				`couleurs ${s.palette === "libre" ? "libres" : `« ${PALETTES[s.palette].nom} »`}`,
			s.ecriture && `écriture « ${ECRITURES[s.ecriture].nom} »`,
			Object.keys(s.polices).length > 0 &&
				`polices de ${Object.keys(s.polices)
					.map((k) => `« ${INFORMATIONS[k].toLowerCase()} »`)
					.join(", ")}`,
			s.grandTitre && `grand titre « ${s.grandTitre} »`,
			Object.keys(s.retouches).length > 0 && "textes de la première page",
			s.temoignages.length > 0 &&
				`${s.temoignages.length} témoignage${s.temoignages.length > 1 ? "s" : ""}`,
			s.grand && "textes plus grands",
			s.apparition && `apparition « ${APPARITIONS[s.apparition]} »`,
			s.ambiance && AMBIANCES[s.ambiance].nom.toLowerCase(),
			s.disposition && `photos « ${DISPOSITIONS[s.disposition]} »`,
			s.cadre && `cadre « ${CADRES[s.cadre]} »`,
			s.presentation && `rubriques « ${PRESENTATIONS[s.presentation]} »`,
			s.ordre.join(",") !== CLES.join(",") && "rubriques déplacées",
			s.caches.length > 0 &&
				`sans ${s.caches.map((k) => RUBRIQUES[k].nom.toLowerCase()).join(", ")}`,
			Object.keys(s.titres).length + Object.keys(s.textes).length > 0 && "textes de rubriques",
		].filter(Boolean);
	return points.length ? points.join(", ") : "Style de départ";
}
