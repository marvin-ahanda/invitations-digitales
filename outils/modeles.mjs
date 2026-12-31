// Prépare les aperçus du formulaire, public/modeles/apercus : <clé>.webp pour chaque modèle, avec des personnes d'exemple,
// et <clé>-2.webp avec deux photos quand il en montre deux. À relancer quand src/premiere/modeles change.
// Usage : node outils/modeles.mjs [clé…]   (mêmes outils que outils/exemples.mjs)
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { atelier, poser } from "./rendre.mjs";

const sortie = path.join(import.meta.dirname, "../public/modeles/apercus"),
	source = fs.mkdtempSync(path.join(os.tmpdir(), "modeles-")),
	/** Trois navigateurs se partagent le travail. */
	EQUIPE = 3;
const ENCODER = `
import json, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image
c = json.load(sys.stdin)
def encoder(nom):
    i = Image.open(f"{c['source']}/{nom}.png").convert("RGB").resize((270, 480), Image.LANCZOS)
    i.save(f"{c['sortie']}/{nom}.webp", quality=62, method=6)
with ThreadPoolExecutor(4) as equipe:
    list(equipe.map(encoder, c["noms"]))
`;

/** Noms, dates et lieux imaginaires. */
const MOTS = {
	mariage: { titre: "Clarisse & Boris", date: "2027-06-19", heure: "14:00", lieu: "Kribi" },
	anniversaire: { titre: "Vanessa", age: 35, date: "2027-03-20", heure: "19:00", lieu: "Yaoundé" },
	diplome: { titre: "Cédric", date: "2027-07-17", heure: "15:00", lieu: "Buea" },
	hommage: { titre: "Papa Emmanuel Tchoumi", age: 78, date: "2027-02-27", lieu: "Bafoussam" },
};
/** Qui pose dans quel modèle : les autres prennent la suite de cette liste. */
const SEULS = {
	mariage: [
		["couple", "Naomi & Patrick"],
		["clarisse-et-boris", "Clarisse & Boris"],
	],
	anniversaire: [
		["", "Vanessa"],
		["homme", "Cédric"],
		["dame", "Ornella"],
	],
	diplome: [["homme", "Cédric"]],
	hommage: [["", "Papa Emmanuel Tchoumi"]],
};
const PAIRES = {
	mariage: ["clarisse-et-boris", "couple-2", "Clarisse & Boris"],
	anniversaire: ["homme", "homme-2", "Cédric"],
	hommage: ["", "bougie-2", "Papa Emmanuel Tchoumi"],
};
/** Les modèles d'un exemple de l'accueil le montrent tel quel. */
const DES_EXEMPLES = { "cadres-or": "larissa-et-cedric", "toge-ciel": "alissa" };
/** Des modèles pensés pour un enfant. */
const ENFANTS = { echecs: "Ryan", turquoise: "Ryan" };

fs.mkdirSync(sortie, { recursive: true });
const equipe = await Promise.all(
		Array.from({ length: EQUIPE }, (_, n) => {
			const coin = path.join(source, String(n));
			fs.mkdirSync(coin);
			return atelier(coin, { largeur: 540 }).then((a) => ({ ...a, coin }));
		}),
	),
	[{ CATALOGUE, EXEMPLES, figurant }] = equipe,
	voulus = process.argv.slice(2),
	rang = {},
	taches = [];
for (const [cle, { types, deux }] of Object.entries(CATALOGUE)) {
	const type = Object.keys(MOTS).find((t) => types.includes(t)),
		liste = SEULS[type],
		n = (rang[type] = (rang[type] ?? -1) + (deux ? 0 : 1)),
		[qui, titre] = ENFANTS[cle]
			? ["garcon", ENFANTS[cle]]
			: deux
				? [PAIRES[type][0], PAIRES[type][2]]
				: liste[Math.max(n, 0) % liste.length],
		x = DES_EXEMPLES[cle]
			? EXEMPLES[DES_EXEMPLES[cle]].e
			: {
					type,
					...MOTS[type],
					titre,
					modele: `photo-${cle}`,
					...(qui ? poser(qui) : figurant(type)),
				};
	if (voulus.length && !voulus.includes(cle)) {
		continue;
	}
	taches.push([cle, x]);
	if (deux) {
		taches.push([`${cle}-2`, x, poser(ENFANTS[cle] ? "homme-2" : PAIRES[type][1])]);
	}
}
const noms = taches.map(([nom]) => nom);
await Promise.all(
	equipe.map(async ({ prendre, fermer, coin }) => {
		for (let t = taches.shift(); t; t = taches.shift()) {
			await prendre(...t);
			fs.renameSync(path.join(coin, `${t[0]}.png`), path.join(source, `${t[0]}.png`));
		}
		await fermer();
	}),
);
execFileSync("python3", ["-c", ENCODER], {
	input: JSON.stringify({ source, sortie, noms }),
	stdio: ["pipe", "inherit", "inherit"],
});
fs.rmSync(source, { recursive: true });
const total = fs
	.readdirSync(sortie)
	.reduce((s, f) => s + fs.statSync(path.join(sortie, f)).size, 0);
console.log(`${fs.readdirSync(sortie).length} aperçus, ${(total / 1024).toFixed(0)} Kio`);
