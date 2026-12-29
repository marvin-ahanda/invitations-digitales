// Prépare les images des exemples de cartons de l'accueil : public/exemples/<clé>.avif, et une version légère en .webp
// pour les vieux navigateurs. À relancer quand src/exemples.ts ou src/premiere change, avant outils/bandes.mjs.
// Usage : node outils/exemples.mjs   (Node 22.18 ou plus, Playwright avec Chromium, Python avec Pillow 11.3 ou plus)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rendre } from "./rendre.mjs";

/** L'accueil montre un exemple sur 300 px de large au plus, et un carton sans photo sur 58 px : le double suffit. */
const GRANDE = { avif: [600, 52], webp: [320, 58] },
	PETITE = { avif: [150, 50], webp: [120, 50] },
	/** Sur la page de sa fête. */
	FETE = { avif: [560, 52], webp: [300, 56] },
	/** La photo d'origine d'un exemple, montrée à côté de son carton. */
	PHOTO = { cle: "ornella", avif: [440, 50], webp: [300, 54] };
const ENCODER = `
import json, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
c = json.load(sys.stdin)
PLUS = {"avif": {"speed": 2, "subsampling": "4:2:0"}, "webp": {"method": 6}}
def encoder(t):
    nom, genre, (l, q) = t
    i = Image.open(c["photo"] if nom == "photo" else f"{c['source']}/{nom}.png").convert("RGB")
    i.resize((l, round(l * i.height / i.width)), Image.LANCZOS).save(f"{c['sortie']}/{nom}.{genre}", quality=q, **PLUS[genre])
with ThreadPoolExecutor(4) as equipe:
    list(equipe.map(encoder, c["taches"]))
`;

const source = fs.mkdtempSync(path.join(os.tmpdir(), "exemples-")),
	sortie = path.join(import.meta.dirname, "../public/exemples");
const { exemples, autres, fetes, apres } = await rendre(source);
fs.rmSync(sortie, { recursive: true, force: true });
fs.mkdirSync(sortie);
const taches = [
	...exemples.flatMap((x) => Object.entries(GRANDE).map(([genre, r]) => [x, genre, r])),
	...autres.flatMap((x) => Object.entries(PETITE).map(([genre, r]) => [x, genre, r])),
	...fetes.flatMap((x) => Object.entries(FETE).map(([genre, r]) => [x, genre, r])),
	...Object.entries(GRANDE).map(([genre, r]) => [apres, genre, r]),
	["photo", "avif", PHOTO.avif],
	["photo", "webp", PHOTO.webp],
];
execFileSync("python3", ["-c", ENCODER], {
	input: JSON.stringify({
		source,
		sortie,
		taches,
		photo: path.join(sortie, `../premieres/${PHOTO.cle}.webp`),
	}),
	stdio: ["pipe", "inherit", "inherit"],
});
fs.rmSync(source, { recursive: true });

let total = 0;
for (const f of fs.readdirSync(sortie).sort()) {
	const { size } = fs.statSync(path.join(sortie, f));
	total += size;
	console.log(`${f.padEnd(26)} ${(size / 1024).toFixed(1).padStart(6)} Kio`);
}
console.log(`${"total".padEnd(26)} ${(total / 1024).toFixed(1).padStart(6)} Kio`);
