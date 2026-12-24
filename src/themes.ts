/** Catalogue des cartons : les affiches (src/affiches) et les décors simples, dessinés par outils/decors.cjs. */
export interface Variante {
	nom: string;
	fond: string;
	encre: string;
	/** Titre du carton, boutons et détails. */
	accent: string;
	/** Texte posé sur l'accent. */
	surAccent: string;
	/** Matière des ouvertures : velours, cuir, papier. Toujours foncée. */
	velours: string;
	/** Leurs dorures. Toujours claires. */
	metal: string;
	/** Teinte des bords de l'écran autour d'elles : la matière sur un fond clair, le noir sur un fond sombre. */
	ombre: string;
}

/** Les polices d'un carton, reprises par son ouverture et par la page de l'invité. */
export interface Allure {
	nom: string;
	police: string;
	corps: string;
	/** Graisse du titre, quand la police en a plusieurs. */
	graisse?: number;
	/** Largeur moyenne d'une lettre du titre, en em. */
	chasse: number;
	/** Corps des initiales du couple (« A&S ») pour qu'elles tiennent dans un cachet large de 100. */
	sigle: number;
}

export interface Theme extends Allure {
	interligne: number;
	/** Zone de texte, en % de la hauteur du carton. */
	haut: number;
	bas: number;
	/** En % de la largeur du carton. */
	largeur: number;
	variantes: Record<string, Variante>;
}

const v = (
	nom: string,
	fond: string,
	encre: string,
	accent: string,
	surAccent: string,
	velours: string,
	metal: string,
): Variante => ({
	nom,
	fond,
	encre,
	accent,
	surAccent,
	velours,
	metal,
	// Un fond est clair quand son vert, qui compte le plus pour l'œil, est clair.
	ombre: Number.parseInt(fond.slice(3, 5), 16) > 128 ? velours : "#000000",
});

export interface ModeleAffiche extends Allure {
	variante: Variante;
	/** Image dont se servent les ouvertures : public/affiches/<motif>.webp. */
	motif: string;
	/** Place de la photo sur un carton de 1080 × 1920 : gauche, haut, largeur, hauteur. */
	personne: [x: number, y: number, l: number, h: number];
	/** Haut du carré que montre WhatsApp : le titre, les noms et les visages. */
	carre: number;
}
/** Les affiches : un carton complet avec la place d'une photo. Leur modèle s'écrit « affiche-coeurs ». */
export const AFFICHES: Record<string, ModeleAffiche> = {
	coeurs: {
		nom: "Cœurs rouges",
		police: "yeseva-one",
		corps: "outfit",
		chasse: 0.57,
		sigle: 37,
		personne: [0, 0, 1080, 1011],
		carre: 130,
		motif: "coeurs-fond",
		variante: v("", "#0b0809", "#fff5f4", "#ff6167", "#1c0406", "#9c0f1a", "#f6cfa0"),
	},
	petales: {
		nom: "Pétales de rose",
		police: "great-vibes",
		corps: "gilda-display",
		chasse: 0.44,
		sigle: 30,
		personne: [183, 476, 654, 935],
		carre: 450,
		motif: "petales-fond",
		variante: v("", "#070505", "#fbf4f2", "#ff6a6a", "#1c0304", "#8e0d15", "#f2d3b0"),
	},
	ocre: {
		nom: "Ocre et crème",
		police: "great-vibes",
		corps: "gilda-display",
		chasse: 0.44,
		sigle: 30,
		personne: [85, 528, 837, 1365],
		carre: 60,
		motif: "ocre-fond",
		variante: v("", "#3a1c0c", "#fff6e6", "#f0c584", "#3a1c0c", "#7a4424", "#ecc07c"),
	},
	emeraude: {
		nom: "Émeraude",
		police: "kaushan",
		corps: "montserrat",
		chasse: 0.46,
		sigle: 37,
		personne: [191, 28, 726, 1051],
		carre: 10,
		motif: "emeraude-fond",
		variante: v("", "#03281d", "#f2fff9", "#f3d58a", "#03281d", "#0b5a45", "#f3d58a"),
	},
	drape: {
		nom: "Drapé rouge",
		police: "gilda-display",
		corps: "montserrat",
		chasse: 0.52,
		sigle: 34,
		personne: [340, 533, 289, 802],
		carre: 60,
		motif: "drape-fond",
		variante: v("", "#6d0a13", "#ffffff", "#ffd23a", "#5a0710", "#a3121f", "#ffd98a"),
	},
	ciel: {
		nom: "Bleu ciel",
		police: "parkinsans",
		corps: "montserrat",
		chasse: 0.59,
		sigle: 34,
		personne: [0, 204, 646, 660],
		carre: 150,
		motif: "ciel-fond",
		variante: v("", "#cfe6f7", "#143f5e", "#10568c", "#ffffff", "#1a6bac", "#ffd34d"),
	},
	confettis: {
		nom: "Confettis d'or",
		police: "montserrat",
		graisse: 800,
		corps: "montserrat",
		chasse: 0.61,
		sigle: 33,
		personne: [383, 533, 263, 716],
		carre: 190,
		motif: "confettis-dessus",
		variante: v("", "#fbfdfd", "#3a0a1c", "#7a1338", "#ffffff", "#7a1338", "#f0c25a"),
	},
	boss: {
		nom: "Rouge vif",
		police: "kaushan",
		corps: "montserrat",
		chasse: 0.46,
		sigle: 37,
		personne: [283, 328, 533, 1022],
		carre: 345,
		motif: "boss-fond",
		variante: v("", "#f4f1ec", "#2a2726", "#c4111b", "#ffffff", "#c4111b", "#ffd9a8"),
	},
	chiffres: {
		nom: "Grands chiffres",
		police: "montserrat",
		graisse: 900,
		corps: "montserrat",
		chasse: 0.62,
		sigle: 33,
		personne: [290, 305, 547, 978],
		carre: 275,
		motif: "chiffres-tuile",
		variante: v("", "#dcdad8", "#3b2118", "#543226", "#ffffff", "#543226", "#e3c9a4"),
	},
	toque: {
		nom: "Félicitations",
		police: "kaushan",
		corps: "montserrat",
		chasse: 0.46,
		sigle: 37,
		personne: [17, 117, 1063, 1364],
		carre: 318,
		motif: "toque-fond",
		variante: v("", "#170703", "#fff4e6", "#ffc14d", "#2a0d02", "#7a2a08", "#ffcf6b"),
	},
	adieu: {
		nom: "Lumière d'adieu",
		police: "amarante",
		corps: "montserrat",
		chasse: 0.49,
		sigle: 40,
		personne: [235, 72, 639, 853],
		carre: 105,
		motif: "adieu-fond",
		variante: v("", "#141414", "#f4f4f4", "#ecc76c", "#141414", "#2c2c2e", "#e7bd62"),
	},
};

/** Les décors simples, sans photo, pour les fêtes qui n'ont pas leur affiche. */
export const THEMES: Record<string, Theme> = {
	deco: {
		nom: "Art déco",
		police: "cinzel",
		corps: "jost",
		chasse: 0.74,
		interligne: 1.14,
		sigle: 34,
		haut: 32,
		bas: 75,
		largeur: 64,
		variantes: {
			onyx: v("Onyx", "#111114", "#f7efdc", "#e9c573", "#111114", "#2a2a31", "#e9c573"),
		},
	},
	nuit: {
		nom: "Nuit étoilée",
		police: "marcellus",
		corps: "jost",
		chasse: 0.56,
		interligne: 1.12,
		sigle: 36,
		haut: 34,
		bas: 68,
		largeur: 80,
		variantes: {
			minuit: v("Minuit", "#1a1c55", "#ffffff", "#ffd873", "#14163f", "#3a2f94", "#ffd873"),
		},
	},
	aura: {
		nom: "Aura",
		police: "lexend",
		corps: "figtree",
		chasse: 0.66,
		interligne: 1.08,
		sigle: 34,
		haut: 31,
		bas: 71,
		largeur: 78,
		variantes: {
			boreale: v("Boréale", "#1c2560", "#ffffff", "#ffffff", "#0a1230", "#3a2a9e", "#bfe0ff"),
		},
	},
	roses: {
		nom: "Roses",
		police: "great-vibes",
		corps: "jost",
		chasse: 0.44,
		interligne: 1.02,
		sigle: 30,
		haut: 32,
		bas: 70,
		largeur: 74,
		variantes: {
			grenat: v("Grenat", "#1c0a12", "#fbeee8", "#f0c987", "#1c0a12", "#7c0b26", "#f0c987"),
		},
	},
	marbre: {
		nom: "Marbre et or",
		police: "pinyon-script",
		corps: "eb-garamond",
		chasse: 0.42,
		interligne: 1.08,
		sigle: 38,
		haut: 25,
		bas: 82,
		largeur: 62,
		variantes: {
			blanc: v("Blanc", "#fcfbf8", "#2e2a26", "#80591a", "#ffffff", "#2d2b30", "#e3bf72"),
		},
	},
	nuage: {
		nom: "Nuages",
		police: "shrikhand",
		corps: "jost",
		chasse: 0.58,
		interligne: 1.08,
		sigle: 33,
		haut: 30,
		bas: 69,
		largeur: 74,
		variantes: {
			rose: v("Rose", "#fbd3d9", "#5a2138", "#a5305c", "#ffffff", "#b04a72", "#ffd98a"),
			ciel: v("Ciel", "#b9dcf3", "#173a57", "#14507f", "#ffffff", "#2a6a9e", "#ffd978"),
		},
	},
	toghu: {
		nom: "Toghu",
		police: "yeseva-one",
		corps: "jost",
		chasse: 0.56,
		interligne: 1.1,
		sigle: 37,
		haut: 25,
		bas: 75,
		largeur: 70,
		variantes: {
			ebene: v("Ébène", "#1b1516", "#fff6ea", "#ffb732", "#171213", "#a8321a", "#ffc14d"),
		},
	},
	ndop: {
		nom: "Ndop",
		police: "marcellus",
		corps: "jost",
		chasse: 0.56,
		interligne: 1.12,
		sigle: 36,
		haut: 21,
		bas: 79,
		largeur: 62,
		variantes: {
			indigo: v("Indigo", "#14235f", "#f6f1e2", "#f0c66e", "#0c1540", "#22398f", "#f0c66e"),
		},
	},
	wax: {
		nom: "Wax",
		police: "bowlby-one",
		corps: "jost",
		chasse: 0.72,
		interligne: 1.08,
		sigle: 32,
		haut: 17,
		bas: 83,
		largeur: 62,
		variantes: {
			cobalt: v("Cobalt", "#1436a8", "#ffffff", "#ffc61a", "#0b1b54", "#d9481a", "#ffd04a"),
		},
	},
};

/** Un décor s'écrit « theme-variante », comme son fichier. */
export const DECORS = Object.entries(THEMES).flatMap(([cle, t]) =>
	Object.keys(t.variantes).map((c) => `${cle}-${c}`),
);
export const MODELES = [...Object.keys(AFFICHES).map((cle) => `affiche-${cle}`), ...DECORS];

/** La clé d'une affiche, ou rien pour un décor simple. */
export const cleAffiche = (modele: string) =>
	modele.startsWith("affiche-") && Object.hasOwn(AFFICHES, modele.slice(8)) ? modele.slice(8) : "";

export function lireDecor(modele: string): { theme: Theme; variante: Variante } {
	const [cle, nom] = (DECORS.includes(modele) ? modele : "roses-grenat").split("-") as [
		string,
		string,
	];
	const theme = THEMES[cle];
	return { theme, variante: theme.variantes[nom] };
}
export function lireModele(modele: string): { theme: Allure; variante: Variante } {
	const cle = cleAffiche(modele);
	return cle ? { theme: AFFICHES[cle], variante: AFFICHES[cle].variante } : lireDecor(modele);
}

/** Le nom d'un modèle, tel que le client le choisit. */
export function nomModele(modele: string): string {
	const { theme, variante } = lireModele(modele);
	return [theme.nom, variante.nom].filter(Boolean).join(" ");
}
/** L'image de fond d'un modèle, que reprennent la doublure de l'enveloppe et la reliure du livre. */
export function imageFond(modele: string, mini = false): string {
	const cle = cleAffiche(modele);
	return cle
		? `/affiches/${AFFICHES[cle].motif}.webp`
		: `/decors/${modele}${mini ? "-mini" : ""}.webp`;
}

/** Corps du titre en % de la largeur du carton : le mot le plus long tient et le bloc reste court, plus encore quand une ligne le suit. */
export function tailleTitre(titre: string, t: Theme, suivi = false): number {
	const texte = titre.trim() || "…";
	const mot = Math.max(...texte.split(/\s+/).map((m) => m.length));
	const hauteur = (suivi ? 0.2 : 0.3) * ((t.bas - t.haut) / 100) * (16 / 9) * 100;
	const surface = (hauteur * t.largeur) / (t.interligne * t.chasse * texte.length);
	return (
		Math.round(Math.min(19, (0.94 * t.largeur) / (t.chasse * mot), Math.sqrt(surface)) * 100) / 100
	);
}
