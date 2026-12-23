/** Catalogue des cartons. Les images viennent de outils/decors.cjs (mêmes clés de variantes). */
export interface Variante {
	nom: string;
	fond: string;
	encre: string;
	/** Titre du carton, boutons et détails. */
	accent: string;
	/** Texte posé sur l'accent. */
	surAccent: string;
}

export interface Theme {
	nom: string;
	police: string;
	corps: string;
	/** Largeur moyenne d'une lettre du titre, en em. */
	chasse: number;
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
): Variante => ({
	nom,
	fond,
	encre,
	accent,
	surAccent,
});

export const THEMES: Record<string, Theme> = {
	hibiscus: {
		nom: "Hibiscus",
		police: "great-vibes",
		corps: "jost",
		chasse: 0.44,
		interligne: 1.02,
		haut: 28,
		bas: 72,
		largeur: 74,
		variantes: {
			foret: v("Forêt", "#0c3324", "#fff4e6", "#ffb3bf", "#3b0a16"),
			rose: v("Rose", "#ffd8de", "#5c0f2e", "#b8154b", "#ffffff"),
			prune: v("Prune", "#3a1030", "#ffeef4", "#ffa268", "#3a1030"),
		},
	},
	wax: {
		nom: "Wax",
		police: "bowlby-one",
		corps: "jost",
		chasse: 0.72,
		interligne: 1.08,
		haut: 17,
		bas: 83,
		largeur: 62,
		variantes: {
			cobalt: v("Cobalt", "#1436a8", "#ffffff", "#ffc61a", "#0b1b54"),
			soleil: v("Soleil", "#ffcf33", "#4a0f1c", "#a3200a", "#ffffff"),
			emeraude: v("Émeraude", "#00593f", "#ffffff", "#ffd84a", "#07332a"),
		},
	},
	nuit: {
		nom: "Nuit étoilée",
		police: "marcellus",
		corps: "jost",
		chasse: 0.56,
		interligne: 1.12,
		haut: 34,
		bas: 68,
		largeur: 80,
		variantes: {
			minuit: v("Minuit", "#1a1c55", "#ffffff", "#ffd873", "#14163f"),
			crepuscule: v("Crépuscule", "#55184f", "#fff3ea", "#ffe08a", "#3b1452"),
			lagune: v("Lagune", "#07434b", "#f3fffb", "#ffe58f", "#042f3a"),
		},
	},
	palmes: {
		nom: "Palmes",
		police: "yeseva-one",
		corps: "jost",
		chasse: 0.56,
		interligne: 1.1,
		haut: 31,
		bas: 68,
		largeur: 78,
		variantes: {
			aurore: v("Aurore", "#ffcfc0", "#0a3f31", "#0f5b47", "#ffffff"),
			lagon: v("Lagon", "#b8e8e5", "#063242", "#0b4a5e", "#ffffff"),
			jungle: v("Jungle", "#0a3227", "#fff6dc", "#f4c84a", "#0a2e22"),
		},
	},
	confettis: {
		nom: "Ballons",
		police: "shrikhand",
		corps: "jost",
		chasse: 0.58,
		interligne: 1.08,
		haut: 34,
		bas: 75,
		largeur: 74,
		variantes: {
			fete: v("Fête", "#ffffff", "#2a1a5e", "#c9164a", "#ffffff"),
			bonbon: v("Bonbon", "#ffd6e8", "#5b1140", "#a81a5e", "#ffffff"),
			azur: v("Azur", "#103a8c", "#ffffff", "#ffd23f", "#0b2a66"),
		},
	},
	classique: {
		nom: "Classique",
		police: "pinyon-script",
		corps: "eb-garamond",
		chasse: 0.42,
		interligne: 1.08,
		haut: 20,
		bas: 80,
		largeur: 74,
		variantes: {
			ivoire: v("Ivoire", "#fafaf8", "#2b2618", "#735b20", "#ffffff"),
			encre: v("Encre", "#17171c", "#f1f2f5", "#c9ccd4", "#17171c"),
			sauge: v("Sauge", "#e4ece0", "#233526", "#3b5a3e", "#ffffff"),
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

/** Corps du titre en % de la largeur du carton : le mot le plus long tient et le bloc reste court. */
export function tailleTitre(titre: string, t: Theme): number {
	const texte = titre.trim() || "…";
	const mot = Math.max(...texte.split(/\s+/).map((m) => m.length));
	const hauteur = 0.3 * ((t.bas - t.haut) / 100) * (16 / 9) * 100;
	const surface = (hauteur * t.largeur) / (t.interligne * t.chasse * texte.length);
	return (
		Math.round(Math.min(19, (0.94 * t.largeur) / (t.chasse * mot), Math.sqrt(surface)) * 100) / 100
	);
}
