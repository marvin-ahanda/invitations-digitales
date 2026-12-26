// Prépare la photo d'un exemple avec le même programme que celui des clients (public/js/portrait.js) :
// public/premieres/<nom>.webp, sa silhouette, et le cadrage à recopier dans src/exemples.ts.
// Usage : node outils/premieres.mjs <nom> <photo.jpg> <personne détourée.png> [qualité]
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)("playwright");
const [nom, photo, decoupe, qualite = "0.74"] = process.argv.slice(2),
	sortie = path.join(import.meta.dirname, "../public/premieres"),
	source = fs.readFileSync(path.join(import.meta.dirname, "../public/js/portrait.js"), "utf8"),
	donnee = (f) =>
		`data:image/${f.endsWith("png") ? "png" : "jpeg"};base64,${fs.readFileSync(f, "base64")}`;
const nav = await chromium.launch(),
	page = await nav.newPage();
const r = await page.evaluate(
	async ({ source, photo, decoupe, qualite }) => {
		const { monter } = await import(
				URL.createObjectURL(new Blob([source], { type: "text/javascript" }))
			),
			lire = async (u) => {
				const i = new Image();
				i.src = u;
				await i.decode();
				return createImageBitmap(i);
			};
		const m = monter(await lire(photo), await lire(decoupe)),
			ecrire = (t, q) => t.toDataURL("image/webp", q).split(",")[1];
		return { photo: ecrire(m.photo, qualite), silhouette: ecrire(m.silhouette, 0.6), c: m.cadrage };
	},
	{ source, photo: donnee(photo), decoupe: donnee(decoupe), qualite: Number(qualite) },
);
await nav.close();
fs.mkdirSync(sortie, { recursive: true });
for (const [suite, image] of [
	["", r.photo],
	["-silhouette", r.silhouette],
]) {
	const f = path.join(sortie, `${nom}${suite}.webp`);
	fs.writeFileSync(f, Buffer.from(image, "base64"));
	console.log(`${path.basename(f)} : ${(fs.statSync(f).size / 1024).toFixed(1)} Kio`);
}
console.log(JSON.stringify(r.c));
