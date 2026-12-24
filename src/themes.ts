/** Catalogue des cartons. Les images viennent de outils/decors.cjs (mêmes clés de variantes). */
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

export interface Theme {
	nom: string;
	police: string;
	corps: string;
	/** Largeur moyenne d'une lettre du titre, en em. */
	chasse: number;
	interligne: number;
	/** Corps des initiales du couple (« A&S ») pour qu'elles tiennent dans un cachet large de 100. */
	sigle: number;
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

export const THEMES: Record<string, Theme> = {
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
			blush: v("Poudré", "#fbeee6", "#4a2b2e", "#a8434f", "#ffffff", "#a8434f", "#e9c582"),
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
			noir: v("Noir", "#131316", "#f4f1ea", "#e6c06c", "#131316", "#2f2f36", "#e6c06c"),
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
			terre: v("Terre", "#5a190d", "#fdf1dd", "#f5cd7d", "#340b05", "#8a2f1a", "#f5cd7d"),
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
	arche: {
		nom: "Arche",
		police: "marcellus",
		corps: "jost",
		chasse: 0.56,
		interligne: 1.12,
		sigle: 36,
		haut: 29,
		bas: 74,
		largeur: 60,
		variantes: {
			terracotta: v("Terracotta", "#fcefe2", "#4a2415", "#a3431f", "#ffffff", "#a3431f", "#f2cf9a"),
			olive: v("Olive", "#f6f8ea", "#2c3520", "#4a5c2f", "#ffffff", "#4a5c2f", "#ecd08c"),
		},
	},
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
			emeraude: v("Émeraude", "#093d30", "#f8f3e0", "#edca7a", "#052a21", "#0c5a45", "#edca7a"),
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
			ciel: v("Ciel", "#b9dcf3", "#173a57", "#14507f", "#ffffff", "#2a6a9e", "#ffd978"),
			rose: v("Rose", "#fbd3d9", "#5a2138", "#a5305c", "#ffffff", "#b04a72", "#ffd98a"),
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
			aube: v("Aube", "#fff0e4", "#4a2340", "#8f2348", "#ffffff", "#b13a5e", "#ffd7a1"),
		},
	},
	hibiscus: {
		nom: "Hibiscus",
		police: "great-vibes",
		corps: "jost",
		chasse: 0.44,
		interligne: 1.02,
		sigle: 30,
		haut: 28,
		bas: 72,
		largeur: 74,
		variantes: {
			foret: v("Forêt", "#0c3324", "#fff4e6", "#ffb3bf", "#3b0a16", "#a8183f", "#f6cdb4"),
			rose: v("Rose", "#ffd8de", "#5c0f2e", "#b8154b", "#ffffff", "#b8154b", "#f2c879"),
			prune: v("Prune", "#3a1030", "#ffeef4", "#ffa268", "#3a1030", "#7d1f5e", "#ffb27d"),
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
			soleil: v("Soleil", "#ffcf33", "#4a0f1c", "#a3200a", "#ffffff", "#a3200a", "#ffe08a"),
			emeraude: v("Émeraude", "#00593f", "#ffffff", "#ffd84a", "#07332a", "#b81d5b", "#ffd84a"),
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
			crepuscule: v("Crépuscule", "#55184f", "#fff3ea", "#ffe08a", "#3b1452", "#a62a55", "#ffe08a"),
			lagune: v("Lagune", "#07434b", "#f3fffb", "#ffe58f", "#042f3a", "#0d6f72", "#ffe58f"),
		},
	},
	palmes: {
		nom: "Palmes",
		police: "yeseva-one",
		corps: "jost",
		chasse: 0.56,
		interligne: 1.1,
		sigle: 37,
		haut: 31,
		bas: 68,
		largeur: 78,
		variantes: {
			aurore: v("Aurore", "#ffcfc0", "#0a3f31", "#0f5b47", "#ffffff", "#0f5b47", "#f3c77c"),
			lagon: v("Lagon", "#b8e8e5", "#063242", "#0b4a5e", "#ffffff", "#0b4a5e", "#f2cf86"),
			jungle: v("Jungle", "#0a3227", "#fff6dc", "#f4c84a", "#0a2e22", "#1c6b47", "#f4c84a"),
		},
	},
	confettis: {
		nom: "Ballons",
		police: "shrikhand",
		corps: "jost",
		chasse: 0.58,
		interligne: 1.08,
		sigle: 33,
		haut: 34,
		bas: 75,
		largeur: 74,
		variantes: {
			fete: v("Fête", "#ffffff", "#2a1a5e", "#c9164a", "#ffffff", "#c9164a", "#ffce54"),
			bonbon: v("Bonbon", "#ffd6e8", "#5b1140", "#a81a5e", "#ffffff", "#b8246c", "#ffd9a8"),
			azur: v("Azur", "#103a8c", "#ffffff", "#ffd23f", "#0b2a66", "#e2483d", "#ffd23f"),
		},
	},
	classique: {
		nom: "Classique",
		police: "pinyon-script",
		corps: "eb-garamond",
		chasse: 0.42,
		interligne: 1.08,
		sigle: 38,
		haut: 20,
		bas: 80,
		largeur: 74,
		variantes: {
			ivoire: v("Ivoire", "#fafaf8", "#2b2618", "#735b20", "#ffffff", "#6b1626", "#e0bd6e"),
			encre: v("Encre", "#17171c", "#f1f2f5", "#c9ccd4", "#17171c", "#23232b", "#d3d6de"),
			sauge: v("Sauge", "#e4ece0", "#233526", "#3b5a3e", "#ffffff", "#3b5a3e", "#dcc48a"),
		},
	},
};

/** Un modèle s'écrit « theme-variante », comme le fichier de son décor. */
export const MODELES = Object.entries(THEMES).flatMap(([cle, t]) =>
	Object.keys(t.variantes).map((c) => `${cle}-${c}`),
);

export function lireModele(modele: string): { theme: Theme; variante: Variante } {
	const [cle, nom] = (MODELES.includes(modele) ? modele : "hibiscus-foret").split("-") as [
		string,
		string,
	];
	const theme = THEMES[cle];
	return { theme, variante: theme.variantes[nom] };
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
