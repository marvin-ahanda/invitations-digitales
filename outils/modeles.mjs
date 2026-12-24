// Prépare les images des modèles à recréer : public/modeles/<clé>.avif, et une version légère en .webp pour les vieux
// navigateurs. À relancer quand une affiche ou son exemple change, avant outils/bandes.mjs.
// Usage : node outils/modeles.mjs   (Node 22.18 ou plus, Playwright avec Chromium, Python avec Pillow 11.3 ou plus)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { rendre } from "./rendre.mjs";

/** La galerie montre un modèle sur 260 px de large au plus : le double suffit aux écrans fins. */
const IMAGE = { largeur: 540, qualite: 46 },
	SECOURS = { largeur: 270, qualite: 50 };
/** Un cœur touche le bas de ce carton : il s'éteint sous le bord au lieu de s'étirer. */
const ETEINTS = ["coeurs"];
/** Le modèle que l'accueil montre avant et après la photo. */
const SILHOUETTES = ["ocre"];
// Sous le carton, son fond continue sur un huitième de plus : la galerie y pose « Recréer » sans rien cacher.
const ENCODER = `
import json, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageFilter, ImageOps, ImageStat
c = json.load(sys.stdin)
L, H, PIED, BORD = 1080, 1920, 240, 24
def prolonger(i, nom):
    bord = i.crop((0, H - BORD, L, H))
    envers = ImageOps.flip(bord)
    pied = Image.new("RGB", (L, PIED))
    for n in range(PIED // BORD):
        pied.paste(bord if n % 2 else envers, (0, n * BORD))
    flou = pied.filter(ImageFilter.GaussianBlur(9))
    masque = Image.linear_gradient("L").resize((L, 60)).crop((0, 0, L, 60))
    fondu = Image.new("L", (L, PIED), 255)
    fondu.paste(masque, (0, 0))
    entier = Image.new("RGB", (L, H + PIED))
    entier.paste(i, (0, 0))
    suite = Image.composite(flou, pied, fondu)
    if nom in c["eteints"]:
        fond = tuple(ImageStat.Stat(bord).median)
        voile = Image.new("L", (L, PIED), 255)
        voile.paste(Image.linear_gradient("L").resize((L, 96)), (0, 0))
        suite = Image.composite(Image.new("RGB", (L, PIED), fond), suite, voile)
    entier.paste(suite, (0, H))
    return entier
def encoder(nom):
    i = Image.open(f"{c['source']}/{nom}.png").convert("RGB")
    if "-" not in nom:
        i = prolonger(i, nom)
    for genre, r, plus in (("avif", c["image"], {"speed": 2, "subsampling": "4:2:0"}), ("webp", c["secours"], {"method": 6})):
        l = r["largeur"]
        i.resize((l, round(l * i.height / i.width)), Image.LANCZOS).save(f"{c['sortie']}/{nom}.{genre}", quality=r["qualite"], **plus)
with ThreadPoolExecutor(4) as equipe:
    list(equipe.map(encoder, c["noms"]))
`;

const source = fs.mkdtempSync(path.join(os.tmpdir(), "modeles-")),
	sortie = path.join(import.meta.dirname, "../public/modeles");
const cles = await rendre(source, SILHOUETTES);
fs.rmSync(sortie, { recursive: true, force: true });
fs.mkdirSync(sortie);
execFileSync("python3", ["-c", ENCODER], {
	input: JSON.stringify({
		source,
		sortie,
		noms: [...cles, ...SILHOUETTES.map((x) => `${x}-silhouette`)],
		eteints: ETEINTS,
		image: IMAGE,
		secours: SECOURS,
	}),
	stdio: ["pipe", "inherit", "inherit"],
});
fs.rmSync(source, { recursive: true });

let total = 0;
for (const f of fs.readdirSync(sortie).sort()) {
	const { size } = fs.statSync(path.join(sortie, f));
	total += size;
	console.log(`${f.padEnd(22)} ${(size / 1024).toFixed(1).padStart(6)} Kio`);
}
console.log(`${"total".padEnd(22)} ${(total / 1024).toFixed(1).padStart(6)} Kio`);
