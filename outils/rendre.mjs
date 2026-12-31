// Photographie des premières pages : les exemples de src/exemples.ts et les modèles de src/premiere/modeles.
// Sert à outils/exemples.mjs, à outils/bandes.mjs et à outils/modeles.mjs. Demande Playwright avec Chromium.
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const { chromium } = createRequire(import.meta.url)("playwright");
const racine = path.join(import.meta.dirname, "..");
const TYPES = { ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2" };

/** Les personnes qui ne servent qu'ici : outils/figurants/<nom>.webp et <nom>-seule.webp, avec leur cadrage. */
const FIGURANTS = {
	homme: {
		l: 1080,
		h: 1612,
		p: [66, 100, 972, 1610],
		t: [513, 268],
		v: [766, 100, 314, 436],
		c: ["#3b2b26", "#496b83", "#5b9fbb", "#418db3", "#297dab"],
		b: "#3a8ec2",
		d: [0, 0, 1],
		f: 1,
	},
	"homme-2": {
		l: 1080,
		h: 1205,
		p: [76, 66, 1078, 1204],
		t: [721, 474],
		v: [0, 66, 454, 632],
		c: ["#157db1", "#1784b4", "#1884b3", "#1c8db6", "#1b8bb5"],
		b: "#34465e",
		d: [0, 0, 1],
		f: 1,
	},
	"couple-2": {
		l: 1080,
		h: 1177,
		p: [44, 10, 1030, 1176],
		t: [461, 472],
		v: [0, 10, 260, 360],
		c: ["#575a5e", "#5e6165", "#66686d", "#61656b", "#60646a"],
		b: "#89898d",
		d: [0, 0, 1],
		f: 1,
	},
	"bougie-2": {
		l: 1080,
		h: 1934,
		p: [0, 204, 1078, 1932],
		t: [543, 206],
		v: [0, 204, 320, 446],
		c: ["#3e3022", "#423223", "#423223", "#413223", "#3e2f22"],
		b: "#e9dac1",
		d: [0, 0, 1],
		f: 1,
	},
	"clarisse-et-boris": {
		l: 1080,
		h: 729,
		p: [122, 180, 952, 728],
		t: [542, 310],
		v: [0, 180, 222, 310],
		c: ["#746e6d", "#aab5b2", "#cedbdc", "#c2c7c1", "#777471"],
		b: "#be98c7",
		d: [0, 0, 1],
		f: 1,
	},
	garcon: {
		l: 1080,
		h: 1918,
		p: [0, 180, 1078, 1916],
		t: [863, 472],
		v: [0, 180, 444, 610],
		c: ["#6e8130", "#5a6f1d", "#5a6732", "#596224", "#607b54"],
		b: "#aabbdf",
		d: [0, 0, 1],
		f: 1,
	},
	dame: {
		l: 1080,
		h: 1919,
		p: [104, 188, 1002, 1918],
		t: [521, 500],
		v: [802, 188, 278, 388],
		c: ["#b4c9db", "#c6d0dc", "#d0cfdd", "#dbd7db", "#d6d2d8"],
		b: "#c37c98",
		d: [0, 0, 1],
		f: 1,
	},
	couple: {
		l: 1080,
		h: 1349,
		p: [152, 226, 956, 1348],
		t: [551, 350],
		v: [0, 226, 218, 304],
		c: ["#81878b", "#848a8d", "#83898c", "#7b8083", "#6c7376"],
		b: "#755970",
		d: [0, 0, 1],
		f: 1,
	},
};
/** Leur photo, telle qu'un carton la range. */
export const poser = (nom) => ({
	images: "/figurants",
	portrait_id: `${nom}.webp`,
	silhouette_id: `${nom}-seule.webp`,
	cadrage: JSON.stringify(FIGURANTS[nom]),
});

/** Le mariage coutumier garde son couple. */
const DOT = {
	...poser("clarisse-et-boris"),
	type: "dot",
	modele: "photo-roses-grises",
	titre: "Aïcha & Samuel",
	date: "2027-04-10",
	lieu: "Foumban",
};
const HOMMAGE = {
	type: "hommage",
	modele: "photo-ciel-croix",
	titre: "Papa Emmanuel Tchoumi",
	age: 78,
	date: "2027-02-27",
	lieu: "Bafoussam",
};
/** Deux premières pages montrées en petit sur l'accueil. Noms imaginaires. */
const PETITES = { dot: DOT, hommage: HOMMAGE };
/** Un carton par type d'événement, pour les pages /invitations (src/fetes.ts). Noms imaginaires. */
const FETES = {
	"fete-dot": DOT,
	"fete-fiancailles": {
		type: "autre",
		nom_type: "Fiançailles",
		modele: "photo-colonnade",
		titre: "Naomi & Patrick",
		date: "2027-05-08",
		lieu: "Limbé",
		...poser("couple"),
	},
	"fete-bapteme": {
		type: "bapteme",
		modele: "photo-champagne",
		titre: "Nathan",
		date: "2027-04-04",
		lieu: "Douala",
	},
	"fete-naissance": {
		type: "naissance",
		modele: "photo-ballon",
		titre: "Noah",
		date: "2027-03-06",
		lieu: "Yaoundé",
	},
	"fete-soiree": {
		type: "soiree",
		modele: "photo-neons",
		titre: "Nuit blanche",
		date: "2027-12-18",
		heure: "21:00",
		lieu: "Douala",
	},
	"fete-conference": {
		type: "professionnel",
		modele: "photo-didone",
		titre: "Rencontres du numérique",
		date: "2027-10-14",
		heure: "09:00",
		lieu: "Douala",
		...poser("dame"),
	},
	"fete-hommage": HOMMAGE,
};

/** Ouvre le programme du site et un navigateur. prendre() photographie la première page d'un carton. */
export async function atelier(dossier, { largeur = 1080 } = {}) {
	const paquet = path.join(dossier, "premieres.mjs");
	await build({
		stdin: {
			contents: `export { EXEMPLES } from "./src/exemples.ts"; export { figurant } from "./src/exemples.ts"; export { exemple } from "./src/modele.ts"; export { clePremiere } from "./src/themes.ts";
				export { CATALOGUE } from "./src/premiere/modeles/catalogue.ts";
				export { lireCadrage } from "./src/premiere/cadrage.ts"; export { Premiere } from "./src/premiere/index.tsx";`,
			resolveDir: racine,
			loader: "ts",
		},
		bundle: true,
		platform: "node",
		format: "esm",
		jsx: "automatic",
		jsxImportSource: "hono/jsx",
		outfile: paquet,
		logLevel: "error",
		// Le programme lit sa configuration chez Cloudflare : ici, rien à lire.
		plugins: [
			{
				name: "cloudflare",
				setup(b) {
					b.onResolve({ filter: /^cloudflare:/ }, () => ({ path: "env", namespace: "vide" }));
					b.onLoad({ filter: /.*/, namespace: "vide" }, () => ({
						contents: "export const env = {};",
					}));
				},
			},
		],
	});
	const m = await import(pathToFileURL(paquet).href);
	let page = "";
	const serveur = http.createServer((q, r) => {
		if (q.url === "/") {
			r.setHeader("Content-Type", "text/html; charset=utf-8");
			r.end(page);
			return;
		}
		const fichier = path.join(
			racine,
			q.url.startsWith("/figurants/") ? "outils" : "public",
			path.normalize(q.url),
		);
		if (!fs.existsSync(fichier)) {
			r.statusCode = 404;
			r.end();
			return;
		}
		r.setHeader("Content-Type", TYPES[path.extname(fichier)] ?? "text/plain");
		r.end(fs.readFileSync(fichier));
	});
	await new Promise((ok) => {
		serveur.listen(0, "127.0.0.1", ok);
	});
	const nav = await chromium.launch(),
		onglet = await nav.newPage({
			viewport: { width: 1080, height: 1920 },
			deviceScaleFactor: largeur / 1080,
		});
	return {
		...m,
		/** autre : une seconde photo, rendue par poser(). */
		async prendre(nom, x, autre) {
			const e = m.exemple({ ...m.figurant(x.type), ...x }),
				lire = ({ images, portrait_id, silhouette_id, cadrage }) => ({
					photo: portrait_id ? `${images}/${portrait_id}` : "",
					silhouette: silhouette_id ? `${images}/${silhouette_id}` : "",
					cadrage: m.lireCadrage(cadrage),
				}),
				svg = m.Premiere({
					e,
					cle: m.clePremiere(e.modele),
					...lire(e),
					seconde: autre && lire(autre),
				});
			page = `<!doctype html><link rel="stylesheet" href="/carte.css"><style>body{margin:0}svg{display:block}</style>${svg}`;
			await onglet.goto(`http://127.0.0.1:${serveur.address().port}/`);
			await onglet.evaluate(async () => {
				await document.fonts.ready;
				await Promise.all([...document.querySelectorAll("image")].map((i) => i.decode?.()));
			});
			await onglet.waitForTimeout(200);
			await onglet.screenshot({ path: path.join(dossier, `${nom}.png`) });
		},
		async fermer() {
			await nav.close();
			serveur.close();
		},
	};
}

/** Écrit <dossier>/<clé>.png, en 1080 × 1920, pour chaque exemple puis pour chaque autre page. */
export async function rendre(dossier) {
	const { EXEMPLES, prendre, fermer } = await atelier(dossier);
	for (const [cle, { e }] of Object.entries(EXEMPLES)) {
		await prendre(cle, e);
	}
	for (const [cle, x] of Object.entries({ ...PETITES, ...FETES })) {
		await prendre(cle, x);
	}
	// La photo d'Ornella, dans un des modèles proposés : l'« avant, après » de l'accueil.
	await prendre("apres", { ...EXEMPLES.ornella.e, modele: "photo-jardin-roses", style: "" });
	await fermer();
	return {
		exemples: Object.keys(EXEMPLES),
		autres: Object.keys(PETITES),
		fetes: Object.keys(FETES),
		apres: "apres",
	};
}
