// Écrit par outils/bandes.mjs. Longueurs et positions sont comptées en hauteurs de ligne.

/** Les trois lignes du carrousel de l'accueil, une par thème : public/bandes/<nom>.avif et .webp. */
export const BANDES = [
	{ nom: "mariages", longueur: 11.17 },
	{ nom: "anniversaires", longueur: 8.6733 },
	{ nom: "autres", longueur: 15.85 },
];

/** Où se trouve chaque carton du catalogue dans ces lignes : x est son bord gauche. */
export const PLACES: Record<string, { nom: string; x: number }> = {
	coeurs: { nom: "mariages", x: 0.86 },
	ciel: { nom: "autres", x: 1.06 },
	ocre: { nom: "mariages", x: 5.84 },
	boss: { nom: "anniversaires", x: 0.81 },
	emeraude: { nom: "mariages", x: 2.25 },
	toque: { nom: "autres", x: 4.2733 },
	petales: { nom: "mariages", x: 3.5933 },
	confettis: { nom: "anniversaires", x: 3.0967 },
	drape: { nom: "mariages", x: 8.1467 },
	adieu: { nom: "autres", x: 8.11 },
	chiffres: { nom: "anniversaires", x: 5.64 },
};
