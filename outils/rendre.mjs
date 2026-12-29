// Photographie la première page des exemples de src/exemples.ts, avec leurs photos de public/premieres.
// Sert à outils/exemples.mjs et à outils/bandes.mjs. Demande Playwright avec Chromium.
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const { chromium } = createRequire(import.meta.url)("playwright");
const racine = path.join(import.meta.dirname, "..");
const TYPES = { ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2" };

/** Deux premières pages sans photo, montrées en petit sur l'accueil. Noms imaginaires. */
const SANS_PHOTO = {
	dot: {
		type: "dot",
		modele: "photo-noces",
		style: '{"palette":"terre","ecriture":"affirmee"}',
		titre: "Aïcha & Samuel",
		surtitre: "Les familles Mballa et Diop",
		phrase: "vous invitent à la dot de leurs enfants",
		date: "2027-04-10",
	},
	hommage: {
		type: "hommage",
		modele: "photo-paraphe",
		style: '{"palette":"noir","ecriture":"elegante"}',
		titre: "Papa Emmanuel",
		surtitre: "La famille Tchoumi",
		phrase: "vous invite à vous joindre à elle pour cet hommage",
		date: "2027-02-27",
	},
};

/** Un carton sans photo par type d'événement, pour les pages /invitations (src/fetes.ts). Noms imaginaires. */
const FETES = {
	"fete-dot": {
		type: "dot",
		modele: "photo-noces",
		style: '{"palette":"chocolat","ecriture":"affirmee"}',
		titre: "Aïcha & Samuel",
		surtitre: "Les familles Mballa et Diop",
		phrase: "vous invitent à la dot de leurs enfants",
		date: "2027-04-10",
	},
	"fete-fiancailles": {
		type: "autre",
		nom_type: "Fiançailles",
		modele: "photo-noces",
		style: '{"palette":"rose","ecriture":"fine"}',
		titre: "Naomi & Patrick",
		surtitre: "Ils se sont dit oui",
		phrase: "et vous invitent à fêter leurs fiançailles",
		date: "2027-05-08",
	},
	"fete-bapteme": {
		type: "bapteme",
		modele: "photo-nom",
		style: '{"palette":"ciel","ecriture":"ronde"}',
		titre: "Nathan",
		surtitre: "Ses parents, son parrain et sa marraine",
		phrase: "vous invitent à son baptême",
		date: "2027-04-04",
	},
	"fete-naissance": {
		type: "naissance",
		modele: "photo-nom",
		style: '{"palette":"lavande","ecriture":"ronde"}',
		titre: "Maéva",
		surtitre: "Elle est arrivée !",
		phrase: "Venez fêter avec nous l'arrivée de notre fille",
		date: "2027-03-06",
	},
	"fete-diplome": {
		type: "diplome",
		modele: "photo-paraphe",
		style: '{"palette":"nuit","ecriture":"elegante"}',
		titre: "Grâce",
		surtitre: "Master en finance",
		phrase: "vous invite à célébrer la remise de son diplôme",
		date: "2027-07-17",
	},
	"fete-soiree": {
		type: "soiree",
		modele: "photo-nom",
		style: '{"palette":"noir","ecriture":"artdeco"}',
		titre: "Nuit blanche",
		surtitre: "Soirée de gala",
		phrase: "Une nuit, une seule, à vivre ensemble",
		date: "2027-12-18",
	},
	"fete-conference": {
		type: "professionnel",
		modele: "photo-paraphe",
		style: '{"palette":"blanc","ecriture":"moderne"}',
		titre: "Rencontres du numérique",
		surtitre: "Conférence annuelle, Douala",
		phrase: "Nous avons le plaisir de vous convier à cette journée",
		date: "2027-10-14",
	},
	"fete-hommage": SANS_PHOTO.hommage,
};

/** Écrit <dossier>/<clé>.png, en 1080 × 1920, pour chaque exemple puis pour chaque page sans photo. */
export async function rendre(dossier) {
	const paquet = path.join(dossier, "premieres.mjs");
	await build({
		stdin: {
			contents: `export { EXEMPLES } from "./src/exemples.ts"; export { exemple } from "./src/modele.ts"; export { clePremiere } from "./src/themes.ts";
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
	const cartons = {
		...Object.fromEntries(Object.entries(m.EXEMPLES).map(([cle, x]) => [cle, x.e])),
		...Object.fromEntries(
			Object.entries({ ...SANS_PHOTO, ...FETES }).map(([cle, x]) => [cle, m.exemple(x)]),
		),
	};
	let page = "";
	const serveur = http.createServer((q, r) => {
		if (q.url === "/") {
			r.setHeader("Content-Type", "text/html; charset=utf-8");
			r.end(page);
			return;
		}
		const fichier = path.join(racine, "public", path.normalize(q.url));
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
		onglet = await nav.newPage({ viewport: { width: 1080, height: 1920 } });
	for (const [cle, e] of Object.entries(cartons)) {
		const svg = m.Premiere({
			e,
			cle: m.clePremiere(e.modele),
			photo: e.portrait_id ? `/premieres/${e.portrait_id}` : "",
			silhouette: e.silhouette_id ? `/premieres/${e.silhouette_id}` : "",
			cadrage: m.lireCadrage(e.cadrage),
		});
		page = `<!doctype html><link rel="stylesheet" href="/carte.css"><style>body{margin:0}svg{display:block}</style>${svg}`;
		await onglet.goto(`http://127.0.0.1:${serveur.address().port}/`);
		await onglet.evaluate(async () => {
			await document.fonts.ready;
			await Promise.all([...document.querySelectorAll("image")].map((x) => x.decode?.()));
		});
		await onglet.waitForTimeout(200);
		await onglet.screenshot({ path: path.join(dossier, `${cle}.png`) });
	}
	await nav.close();
	serveur.close();
	return {
		exemples: Object.keys(m.EXEMPLES),
		autres: Object.keys(SANS_PHOTO),
		fetes: Object.keys(FETES),
	};
}
