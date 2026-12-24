// Compose les trois lignes du carrousel en haut de l'accueil, une par thème : mariages, anniversaires, autres fêtes.
// Chacune mêle les cartons du catalogue (src/exemples.ts) et les affiches de outils/affiches. Une seule image par
// ligne : l'offre gratuite compte chaque fichier servi, et limite leur poids total.
// Écrit public/bandes/*.avif, une version légère en .webp pour les vieux navigateurs, et src/bandes.ts.
// Usage : node outils/bandes.mjs   (Node 22.18 ou plus, Playwright avec Chromium, Python avec Pillow 11.3 ou plus)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rendre } from "./rendre.mjs";

const racine = path.join(import.meta.dirname, "..");
/** Les images sont à la taille des cadres du carrousel : 290 px de haut au plus. */
const IMAGE = { hauteur: 300, qualite: 31 },
	SECOURS = { hauteur: 150, qualite: 24 },
	ECART = 0.061; // entre deux cartons, en part de la hauteur

/** Une ligne par thème, dans l'ordre d'affichage. Un mot seul désigne un carton du catalogue, les autres une affiche. */
const BANDES = {
	mariages: [
		"mariage-titilayo",
		"coeurs",
		"mariage-nancy",
		"emeraude",
		"mariage-thabo",
		"petales",
		"mariage-edwin",
		"mariage-chisom",
		"ocre",
		"mariage-andrew",
		"mariage-ogochukwu",
		"drape",
		"mariage-josephine",
		"mariage-linus",
		"mariage-lawrence",
	],
	anniversaires: [
		"anniversaire-tosa",
		"boss",
		"anniversaire-prince",
		"anniversaire-25",
		"confettis",
		"anniversaire-celine",
		"anniversaire-mabel",
		"chiffres",
		"anniversaire-juin",
		"anniversaire-oluwatobiloba",
		"anniversaire-emeka",
	],
	// Naissances, diplômes, puis les hommages entre deux veillées, loin des fêtes.
	autres: [
		"naissance-stephen",
		"ciel",
		"naissance-comfort",
		"naissance-mashud",
		"diplome-princilia",
		"toque",
		"diplome-grace",
		"diplome-jography",
		"culte-veillee",
		"hommage-mavouba",
		"adieu",
		"hommage-adewole",
		"hommage-ada",
		"culte-demain",
		"gala-noir",
		"gala-rotaract",
		"fete-couleurs",
		"fete-afro",
		"fete-after",
	],
};

const temporaire = fs.mkdtempSync(path.join(os.tmpdir(), "bandes-"));
const catalogue = await rendre(temporaire);
const fichier = (x) =>
	x.includes("-")
		? path.join(racine, `outils/affiches/${x}.webp`)
		: path.join(temporaire, `${x}.png`);
const bandes = Object.fromEntries(Object.entries(BANDES).map(([nom, l]) => [nom, l.map(fichier)]));
fs.mkdirSync(path.join(racine, "public/bandes"), { recursive: true });
const mesures = JSON.parse(
	execFileSync("python3", [path.join(import.meta.dirname, "bandes.py")], {
		input: JSON.stringify({
			sortie: path.join(racine, "public/bandes"),
			bandes,
			image: IMAGE,
			secours: SECOURS,
			ecart: ECART,
		}),
		stdio: ["pipe", "pipe", "inherit"],
	}),
);
fs.rmSync(temporaire, { recursive: true });
// Les longueurs et les positions sont en hauteurs de ligne : elles valent pour toutes les tailles d'écran.
const enHauteurs = (x) => Number((x / IMAGE.hauteur).toFixed(4));
const lignes = Object.entries(mesures).map(
	([nom, { largeur }]) => `\t{ nom: "${nom}", longueur: ${enHauteurs(largeur)} },`,
);
const places = catalogue.map((cle) => {
	const [nom, liste] = Object.entries(BANDES).find(([, l]) => l.includes(cle));
	return `\t${cle}: { nom: "${nom}", x: ${enHauteurs(mesures[nom].places[liste.indexOf(cle)])} },`;
});
fs.writeFileSync(
	path.join(racine, "src/bandes.ts"),
	`// Écrit par outils/bandes.mjs. Longueurs et positions sont comptées en hauteurs de ligne.

/** Les trois lignes du carrousel de l'accueil, une par thème : public/bandes/<nom>.avif et .webp. */
export const BANDES = [
${lignes.join("\n")}
];

/** Où se trouve chaque carton du catalogue dans ces lignes : x est son bord gauche. */
export const PLACES: Record<string, { nom: string; x: number }> = {
${places.join("\n")}
};
`,
);
let total = 0;
for (const f of fs.readdirSync(path.join(racine, "public/bandes")).sort()) {
	const { size } = fs.statSync(path.join(racine, "public/bandes", f));
	total += size;
	console.log(`${f.padEnd(22)} ${(size / 1024).toFixed(1).padStart(6)} Kio`);
}
console.log(`${"total".padEnd(22)} ${(total / 1024).toFixed(1).padStart(6)} Kio`);
