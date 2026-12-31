// Écrit par outils/bandes.mjs. Longueurs et positions sont comptées en hauteurs de ligne.

/** Les deux lignes du carrousel de l'accueil, puis les vignettes des raccourcis : public/bandes/<nom>.avif et .webp. */
export const BANDES = [
	{ nom: "mariages", longueur: 6.4733 },
	{ nom: "anniversaires", longueur: 6.2167 },
	{ nom: "vignettes", longueur: 12.9 },
];

/** Où se trouve un carton dans ces lignes : x est son bord gauche. */
export const PLACES: Record<string, { nom: string; x: number }> = {
	"larissa-et-cedric": { nom: "mariages", x: 1.6267 },
	ornella: { nom: "anniversaires", x: 0.81 },
	eden: { nom: "anniversaires", x: 3.0967 },
	alissa: { nom: "anniversaires", x: 4.78 },
	"mini-larissa-et-cedric": { nom: "vignettes", x: 0 },
	"mini-mariage-titilayo": { nom: "vignettes", x: 0.6273 },
	"mini-dot": { nom: "vignettes", x: 1.4909 },
	"mini-mariage-chisom": { nom: "vignettes", x: 2.1182 },
	"mini-ornella": { nom: "vignettes", x: 2.9364 },
	"mini-anniversaire-celine": { nom: "vignettes", x: 3.5636 },
	"mini-eden": { nom: "vignettes", x: 4.6273 },
	"mini-naissance-stephen": { nom: "vignettes", x: 5.2545 },
	"mini-naissance-comfort": { nom: "vignettes", x: 6.3182 },
	"mini-naissance-mashud": { nom: "vignettes", x: 7.1636 },
	"mini-alissa": { nom: "vignettes", x: 8.1455 },
	"mini-diplome-grace": { nom: "vignettes", x: 8.7727 },
	"mini-gala-noir": { nom: "vignettes", x: 9.6364 },
	"mini-fete-afro": { nom: "vignettes", x: 10.5182 },
	"mini-hommage": { nom: "vignettes", x: 11.4364 },
	"mini-culte-demain": { nom: "vignettes", x: 12.0636 },
};
