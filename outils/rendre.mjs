// Photographie les affiches du catalogue, complètes : textes de src/exemples.ts et photos d'exemple de
// outils/affiches/cartons. Sert à outils/modeles.mjs et à outils/bandes.mjs. Demande Playwright avec Chromium.
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";

const { chromium } = createRequire(import.meta.url)("playwright");
const racine = path.join(import.meta.dirname, "..");
const TYPES = { ".css": "text/css", ".webp": "image/webp", ".woff2": "font/woff2" };

/**
 * Écrit <dossier>/<clé>.png, en 1080 × 1920, et renvoie les clés dans l'ordre du catalogue.
 * Pour celles de « silhouettes », écrit aussi <clé>-silhouette.png : le carton avant la photo du client.
 */
export async function rendre(dossier, silhouettes = []) {
	const paquet = path.join(dossier, "affiches.mjs");
	await build({
		stdin: {
			contents: `export { EXEMPLES, montrer } from "./src/exemples.ts"; export { Affiche } from "./src/affiches/index.tsx";`,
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
	});
	const { EXEMPLES, montrer, Affiche } = await import(pathToFileURL(paquet).href);
	let page = "";
	const serveur = http.createServer((q, r) => {
		if (q.url === "/") {
			r.setHeader("Content-Type", "text/html; charset=utf-8");
			r.end(page);
			return;
		}
		const url = path.normalize(q.url),
			fichier = url.startsWith("/personnes/")
				? path.join(racine, "outils/affiches/cartons", path.basename(url))
				: path.join(racine, "public", url);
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
	const vues = Object.keys(EXEMPLES).map((cle) => [cle, cle]);
	for (const cle of silhouettes) {
		vues.push([cle, `${cle}-silhouette`]);
	}
	for (const [cle, nom] of vues) {
		const svg = Affiche({
			e: montrer(EXEMPLES[cle]),
			cle,
			...(nom === cle && { photo: `/personnes/${cle}.webp` }),
			// Une seule affiche montre une deuxième photo, dans un cadre.
			...(cle === "coeurs" && { photo2: "/personnes/coeurs-losange.webp" }),
		});
		page = `<!doctype html><link rel="stylesheet" href="/carte.css"><style>body{margin:0}svg{display:block}</style>${svg}`;
		await onglet.goto(`http://127.0.0.1:${serveur.address().port}/`);
		await onglet.evaluate(async () => {
			await document.fonts.ready;
			await Promise.all([...document.querySelectorAll("image")].map((x) => x.decode?.()));
		});
		await onglet.waitForTimeout(150);
		await onglet.screenshot({ path: path.join(dossier, `${nom}.png`) });
	}
	await nav.close();
	serveur.close();
	return Object.keys(EXEMPLES);
}
