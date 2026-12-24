// Écrit par outils/bandes.mjs. Longueurs et positions sont comptées en hauteurs de ligne.

/** Les trois lignes du carrousel de l'accueil, une par thème : public/bandes/<nom>.avif et .webp. */
export const BANDES = [
	{ nom: "mariages", longueur: 16.1333 },
	{ nom: "anniversaires", longueur: 11.2033 },
	{ nom: "autres", longueur: 19.8933 },
];

/** Quatre cartons entiers à découper dans ces lignes : x est leur bord gauche. */
export const EXTRAITS = [
	{ nom: "autres", x: 4.8967 }, // nuit-minuit
	{ nom: "mariages", x: 4.8833 }, // hibiscus-foret
	{ nom: "anniversaires", x: 2.4733 }, // confettis-fete
	{ nom: "mariages", x: 15.51 }, // arche-terracotta
];
