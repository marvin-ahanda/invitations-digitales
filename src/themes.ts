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
