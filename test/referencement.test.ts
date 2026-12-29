import { ADRESSE } from "../src/adresse.ts";
import { describe, expect, it } from "vite-plus/test";
import { FETES } from "../src/fetes.ts";
import { TYPES } from "../src/modele.ts";
import { PUBLIQUES } from "../src/referencement.tsx";
import { creer, Navigateur, organisateur } from "./outils.ts";

const SITE = "https://carton237.com",
	NON = '<meta name="robots" content="noindex"';

describe("référencement", () => {
	it("donne aux robots le plan du site, et chaque page du plan s'ouvre avec ses repères", async () => {
		const n = new Navigateur(),
			robots = await n.lire("/robots.txt");
		expect(robots).toContain(`Sitemap: ${SITE}/sitemap.xml`);
		expect(robots).not.toMatch(/^Disallow: \/$/m);
		const plan = await n.lire("/sitemap.xml"),
			pages = [...plan.matchAll(/<loc>(.*?)<\/loc>/g)].map((x) => x[1]);
		expect(pages).toHaveLength(Object.keys(PUBLIQUES).length);
		const titres = new Set<string>();
		for (const page of pages) {
			const r = await n.aller(page.slice(SITE.length)),
				html = await r.text();
			expect(r.status).toBe(200);
			expect(html).toContain(`<link rel="canonical" href="${page}"`);
			expect(html.match(/<meta name="description"/g)).toHaveLength(1);
			expect(html).not.toContain(NON);
			titres.add(/<title>(.*?)<\/title>/.exec(html)![1]);
		}
		expect(titres.size).toBe(pages.length);
	});
	it("ouvre une page par type d'événement, reliée au formulaire et à l'accueil", async () => {
		const n = new Navigateur(),
			accueil = await n.lire("/"),
			liste = await n.lire("/invitations");
		for (const [cle, f] of Object.entries(FETES)) {
			expect(Object.hasOwn(TYPES, f.type)).toBe(true);
			expect(liste).toContain(`href="/invitations/${cle}"`);
			const page = await n.lire(`/invitations/${cle}`);
			expect(page).toContain(`href="/evenements/nouveau?type=${f.type}"`);
			expect(page).toContain("Comment ça marche");
			expect(page).toContain("7\u00a0000\u00a0FCFA");
			expect(page.includes("Pourquoi nous choisir")).toBe(!f.sobre);
			expect(f.resume.length).toBeLessThan(165);
		}
		for (const x of ["Comment ça marche", "Pourquoi nous choisir", 'href="/invitations/dot"']) {
			expect(accueil).toContain(x);
		}
		expect((await n.aller("/invitations/constructor")).status).toBe(404);
	});
	it("garde les pages privées et les invitations hors des moteurs", async () => {
		const o = await organisateur(),
			code = await creer(o);
		for (const page of ["/evenements", `/evenements/${code}`, "/compte", "/imaginaire"]) {
			expect(await (await o.aller(page)).text()).toContain(NON);
		}
		expect((await new Navigateur().aller(`/i/${code}`)).headers.get("X-Robots-Tag")).toBe(
			"noindex",
		);
		expect(await new Navigateur().lire("/sitemap.xml")).not.toContain("/i/");
	});
	it("décrit le service aux assistants IA, aux prix en vigueur", async () => {
		const n = new Navigateur(),
			texte = await n.lire("/llms.txt"),
			brut = /<script type="application\/ld\+json">(.*?)<\/script>/s.exec(await n.lire("/"))![1],
			fiche = JSON.parse(brut) as { "@graph": Array<Record<string, unknown>> };
		expect(texte).toContain("Essentiel");
		// Les robots ne suivent que les liens écrits [titre](adresse).
		for (const chemin of Object.keys(PUBLIQUES)) {
			expect(texte).toContain(`](${ADRESSE}${chemin})`);
		}
		expect(texte).not.toMatch(/(?<!\]\()https:|\[\//);
		expect(texte).toContain("7 000 FCFA");
		const service = fiche["@graph"].find((x) => x["@type"] === "Service")!;
		expect((service["offers"] as Array<{ price: number }>).map((x) => x.price)).toEqual([
			7000, 10_000, 16_500,
		]);
		expect(brut).not.toMatch(/Review|Rating|Sandrine/);
	});
});
