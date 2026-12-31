import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { EXEMPLES } from "../src/exemples.ts";
import { couleursScene } from "../src/ouvertures/couleurs.ts";
import { CLES, lireOuverture } from "../src/ouvertures/index.tsx";
import { initiales } from "../src/ouvertures/sigle.tsx";
import { MODELES } from "../src/themes.ts";
import { carton, creer, evenement, inviter, Navigateur, organisateur } from "./outils.ts";
import type { Champs } from "./outils.ts";

/** La page que reçoit un invité. */
async function recevoir(champs: Champs, nom = "Awa Mballa") {
	const n = await organisateur(),
		code = await creer(n, champs),
		[i] = await inviter(n, code, nom);
	return { n, code, page: await new Navigateur().lire(`/i/${code}/${i.jeton}`) };
}
const scenes = (html: string) =>
	[...html.matchAll(/class="ouverture o-([a-z]+)/g)].map((m) => m[1]);
const scene = (html: string) => /<div class="ouverture [^>]*>/.exec(html)?.[0] ?? "";
/** Un repère présent deux fois ferait porter à une scène le dessin d'une autre. */
const reperes = (html: string) => [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);

describe("ouverture de l'invitation", () => {
	it("laisse le choix entre onze ouvertures, dont l'enveloppe et la porte", () => {
		expect(CLES).toHaveLength(11);
		expect(CLES).toEqual(expect.arrayContaining(["enveloppe", "porte"]));
		expect(new Set(CLES.map((c) => lireOuverture(c).nom)).size).toBe(11);
	});
	it.each(CLES)("%s : l'invité trouve celle que le client a choisie", async (cle) => {
		const { code, page } = await recevoir({ ouverture: cle });
		expect((await evenement(code)).ouverture).toBe(cle);
		expect(scenes(page)).toEqual([cle]);
		expect(page).toContain(lireOuverture(cle).consigne.replaceAll("'", "&#39;"));
		expect(page).toContain("<span>Awa Mballa</span>");
		// Seul le style de cette ouverture voyage avec la page.
		const styles = new Set([...page.matchAll(/\.o-([a-z]+)/g)].map((m) => m[1]));
		expect([...styles]).toEqual([cle]);
	});
	it("refuse une ouverture inconnue", async () => {
		const n = await organisateur();
		const r = await n.envoyer("/evenements/nouveau", carton({ ouverture: "catapulte" }));
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("Choisissez une option de la liste.");
	});
	it("garde l'enveloppe pour les cartons créés avant ce choix", async () => {
		const { results } = await env.DB.prepare("PRAGMA table_info(evenements)").all<{
			name: string;
			dflt_value: string;
		}>();
		expect(results.find((x) => x.name === "ouverture")?.dflt_value).toBe("'enveloppe'");
	});
	it("suit une modification et une copie", async () => {
		const n = await organisateur("pro"),
			code = await creer(n, { ouverture: "livre" });
		expect(await n.lire(`/evenements/${code}/modifier`)).toMatch(
			/<input[^>]*name="ouverture"[^>]*value="livre"[^>]*checked/,
		);
		await n.envoyer(`/evenements/${code}/modifier`, carton({ ouverture: "ballons" }));
		expect(scenes(await n.lire(`/i/${code}`))).toEqual(["ballons"]);
		expect(await n.lire(`/evenements/nouveau?copie=${code}`)).toMatch(
			/<input[^>]*name="ouverture"[^>]*value="ballons"[^>]*checked/,
		);
	});
	it("laisse place au carton quand l'invité revient de sa réponse", async () => {
		const { code } = await recevoir({ ouverture: "porte" });
		expect(scenes(await new Navigateur().lire(`/i/${code}?vu`))).toEqual([]);
	});
	it("reste sobre pour un hommage, et ne cache une bague que pour un couple", async () => {
		const classes = async (type: string) =>
			scene((await recevoir({ type, ouverture: "ecrin" })).page);
		expect(await classes("hommage")).toContain("sobre");
		expect(await classes("anniversaire")).not.toMatch(/sobre|union/);
		expect(await classes("dot")).toContain("union");
	});
	it("n'exécute pas un nom d'invité piégé", async () => {
		const { page } = await recevoir({}, '"><img src=x onerror=alert(1)>');
		expect(page).not.toContain("<img src=x");
	});
	it.each([
		["Aïcha & Samuel", "A&S"],
		["Marie-Claire et Jean Paul", "M&J"],
		["Les 40 ans de Sarah", ""],
		["Awa", ""],
		["Mariage de Léa & Moussa", ""],
	])("« %s » se signe « %s »", (titre, attendu) => {
		expect(initiales(titre)).toBe(attendu);
	});
});

describe("choix de l'ouverture dans le formulaire", () => {
	it("montre les onze, la porte déjà cochée", async () => {
		const n = await organisateur(),
			page = await n.lire("/evenements/nouveau?type=mariage");
		const choix = [...page.matchAll(/<input[^>]*name="ouverture"[^>]*>/g)].map((m) => m[0]);
		expect(choix).toHaveLength(11);
		expect(choix.filter((x) => x.includes("checked"))).toHaveLength(1);
		expect(choix.find((x) => x.includes("checked"))).toContain('value="porte"');
		expect(new Set(scenes(page)).size).toBe(11);
		expect(reperes(page)).toHaveLength(new Set(reperes(page)).size);
	});
	it("envoie avec l'aperçu la scène choisie, dans les couleurs du décor", async () => {
		const n = await organisateur();
		const r = await n.envoyer("/evenements/apercu", {
			modele: "nuit-minuit",
			ouverture: "rideau",
		});
		const html = await r.text();
		expect(scenes(html)).toEqual(["rideau"]);
		expect(html).toContain(couleursScene({ modele: "nuit-minuit" }).replaceAll("'", "&#39;"));
	});
});

describe("ouvertures sur l'accueil", () => {
	it("montre celle de chaque carton d'exemple, toutes différentes", async () => {
		const page = await new Navigateur().lire("/"),
			montrees = Object.values(EXEMPLES).map((x) => x.e.ouverture);
		expect(scenes(page)).toEqual(montrees);
		expect(new Set(montrees).size).toBe(montrees.length);
		expect(page.match(/<template>/g)).toHaveLength(montrees.length);
		expect(reperes(page)).toHaveLength(new Set(reperes(page)).size);
	});
	it("partage leurs styles dans un seul fichier", async () => {
		const r = await new Navigateur().aller("/ouvertures.css");
		expect(r.headers.get("Content-Type")).toContain("text/css");
		expect(r.headers.get("Cache-Control")).toContain("max-age");
		const css = await r.text();
		for (const cle of CLES) {
			expect(css).toContain(`.o-${cle}`);
		}
	});
});

describe("couleurs des ouvertures", () => {
	it.each(MODELES)("%s : toutes sont calculées", (modele) => {
		for (const l of couleursScene({ modele }).split(";")) {
			expect(l).toMatch(/^--[a-z-]+:(#[0-9a-f]{6}|'[a-z-]+'|\d{3})$/);
		}
	});
	it("sont toutes connues des styles, sans color-mix(), que les téléphones de 2022 ignorent", async () => {
		const n = new Navigateur(),
			css = await n.lire("/ouvertures.css"),
			page =
				(await (await organisateur()).lire("/evenements/nouveau?type=mariage")) +
				(await recevoir({})).page;
		expect(css).not.toContain("color-mix");
		// Celles-ci sont posées par public/js/ouverture.js au moment d'ouvrir.
		const connues = new Set(["--k", "--dx", "--dy", "--cache"]);
		for (const m of (css + page).matchAll(/(--[a-z-]+)\s*:/g)) {
			connues.add(m[1]);
		}
		const utilisees = new Set(Array.from(css.matchAll(/var\((--[a-z-]+)\)/g), (m) => m[1]));
		expect([...utilisees].filter((x) => !connues.has(x))).toEqual([]);
	});
});
