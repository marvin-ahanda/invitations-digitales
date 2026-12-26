// Compose les deux lignes du carrousel en haut de l'accueil, mariages puis anniversaires, et une ligne de vignettes
// pour les raccourcis par fête. Elles mêlent les exemples (src/exemples.ts) et les affiches de outils/affiches. Une
// seule image par ligne : l'offre gratuite compte chaque fichier servi, et limite leur poids total.
// Écrit public/bandes/*.avif, une version légère en .webp pour les vieux navigateurs, et src/bandes.ts.
// Usage : node outils/bandes.mjs   (Node 22.18 ou plus, Playwright avec Chromium, Python avec Pillow 11.3 ou plus)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rendre } from "./rendre.mjs";

const racine = path.join(import.meta.dirname, "..");
/** Les images sont à la taille de leurs cadres : 290 px de haut au plus dans le carrousel, 55 dans les raccourcis. */
const TAILLES = {
	mariages: { image: { hauteur: 300, qualite: 31 }, secours: { hauteur: 150, qualite: 24 } },
	anniversaires: { image: { hauteur: 300, qualite: 31 }, secours: { hauteur: 150, qualite: 24 } },
	vignettes: { image: { hauteur: 110, qualite: 40 }, secours: { hauteur: 80, qualite: 30 } },
};
const ECART = 0.061; // entre deux cartons, en part de la hauteur

/** Une ligne par thème, dans l'ordre d'affichage. « + » désigne un exemple, les autres noms une affiche. */
const BANDES = {
	mariages: [
		"mariage-titilayo",
		"mariage-nancy",
		"+esther-et-ludovic",
		"mariage-thabo",
		"mariage-edwin",
		"mariage-chisom",
		"mariage-andrew",
		"mariage-ogochukwu",
		"mariage-josephine",
		"mariage-linus",
		"mariage-lawrence",
	],
	anniversaires: [
		"anniversaire-tosa",
		"+ornella",
		"anniversaire-prince",
		"anniversaire-25",
		"+eden",
		"anniversaire-celine",
		"anniversaire-mabel",
		"+ryan",
		"anniversaire-juin",
		"anniversaire-oluwatobiloba",
		"anniversaire-emeka",
	],
	vignettes: [
		"+esther-et-ludovic",
		"mariage-titilayo",
		"+dot",
		"mariage-chisom",
		"+ornella",
		"+ryan",
		"+eden",
		"naissance-stephen",
		"naissance-comfort",
		"naissance-mashud",
		"diplome-grace",
		"diplome-princilia",
		"gala-noir",
		"fete-afro",
		"+hommage",
		"culte-demain",
	],
};

const temporaire = fs.mkdtempSync(path.join(os.tmpdir(), "bandes-"));
await rendre(temporaire);
const fichier = (x) =>
	x.startsWith("+")
		? path.join(temporaire, `${x.slice(1)}.png`)
		: path.join(racine, `outils/affiches/${x}.webp`);
const bandes = Object.fromEntries(
	Object.entries(BANDES).map(([nom, l]) => [nom, { fichiers: l.map(fichier), ...TAILLES[nom] }]),
);
fs.rmSync(path.join(racine, "public/bandes"), { recursive: true, force: true });
fs.mkdirSync(path.join(racine, "public/bandes"), { recursive: true });
const mesures = JSON.parse(
	execFileSync("python3", [path.join(import.meta.dirname, "bandes.py")], {
		input: JSON.stringify({
			sortie: path.join(racine, "public/bandes"),
			bandes,
			ecart: ECART,
		}),
		stdio: ["pipe", "pipe", "inherit"],
	}),
);
fs.rmSync(temporaire, { recursive: true });
// Les longueurs et les positions sont en hauteurs de ligne : elles valent pour toutes les tailles d'écran.
const enHauteurs = (nom, x) => Number((x / TAILLES[nom].image.hauteur).toFixed(4));
const lignes = Object.entries(mesures).map(
	([nom, { largeur }]) => `\t{ nom: "${nom}", longueur: ${enHauteurs(nom, largeur)} },`,
);
const places = Object.entries(mesures).flatMap(([nom, m]) =>
	BANDES[nom].flatMap((x, n) =>
		nom === "vignettes" || x.startsWith("+")
			? [
					`\t"${nom === "vignettes" ? "mini-" : ""}${x.replace("+", "")}": { nom: "${nom}", x: ${enHauteurs(nom, m.places[n])} },`,
				]
			: [],
	),
);
fs.writeFileSync(
	path.join(racine, "src/bandes.ts"),
	`// Écrit par outils/bandes.mjs. Longueurs et positions sont comptées en hauteurs de ligne.

/** Les deux lignes du carrousel de l'accueil, puis les vignettes des raccourcis : public/bandes/<nom>.avif et .webp. */
export const BANDES = [
${lignes.join("\n")}
];

/** Où se trouve un carton dans ces lignes : x est son bord gauche. */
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
