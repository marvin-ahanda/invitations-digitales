import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { contraste } from "../src/couleur.ts";
import { ECRITURES } from "../src/ecritures.ts";
import {
	corriger,
	ecrireStyle,
	LIBRES,
	lireStyle,
	nettoyer,
	ORIGINE,
	PALETTES,
	RUBRIQUES,
} from "../src/style.ts";
import { accorder, creer, evenement, Navigateur, organisateur, proprietaire } from "./outils.ts";
import type { Champs } from "./outils.ts";

const TOUTES = Object.keys(RUBRIQUES);
/** Ce qu'envoie la page « Personnaliser ». */
const saisie = (champs: Champs = {}): Champs => ({
	"ordre[]": TOUTES,
	"visible[]": TOUTES,
	palette: "",
	ecriture: "",
	apparition: "",
	ambiance: "",
	disposition: "grille",
	cadre: "tirage",
	presentation: "libre",
	couleur_fond: "#ffffff",
	couleur_encre: "#111111",
	couleur_accent: "#aa3322",
	...champs,
});
const rubriques = (page: string) =>
	[...page.matchAll(/data-rubrique="([a-z0-9]+)"/g)].map((x) => x[1]);
const code10 = "aaaaaaaaaa";

describe("nettoyage du style", () => {
	it("ne garde rien d'inconnu, quel que soit le contenu reçu", () => {
		for (const brut of [
			null,
			3,
			"x",
			[],
			{ palette: "<script>", ordre: 4, titres: [], caches: {} },
		]) {
			expect(ecrireStyle(nettoyer(brut)), JSON.stringify(brut)).toBe("");
		}
		expect(lireStyle({ style: "{pas du json" })).toEqual(ORIGINE);
		const s = nettoyer({
			palette: "constructor",
			ecriture: "__proto__",
			ordre: ["reponse", "reponse", "inconnue"],
			caches: ["reponse", "galerie", "mot"],
		});
		expect(s.palette + s.ecriture).toBe("");
		// Chaque rubrique une seule fois ; la réponse et la galerie ne se cachent pas ici.
		expect(s.ordre.toSorted((a, b) => a.localeCompare(b))).toEqual(
			TOUTES.toSorted((a, b) => a.localeCompare(b)),
		);
		expect(s.caches).toEqual(["mot"]);
	});
	it("refuse une couleur qui n'en est pas une", () => {
		const s = nettoyer({
			palette: "libre",
			couleurs: { fond: "red;}body{display:none", encre: "#111111", accent: "#222222" },
		});
		expect(JSON.stringify(s)).not.toContain("display");
	});
	it("garde des textes lisibles sur toutes les palettes, même mal choisies", () => {
		const pires = [
			{ fond: "#ffffff", encre: "#fefefe", accent: "#ffffff" },
			{ fond: "#000000", encre: "#010101", accent: "#000033" },
			{ fond: "#808080", encre: "#808080", accent: "#7f7f7f" },
		];
		for (const c of [...Object.values(PALETTES), ...pires]) {
			const r = corriger(c);
			expect(contraste(r.encre, r.fond), JSON.stringify(c)).toBeGreaterThanOrEqual(4.5);
			expect(contraste(r.accent, r.fond), JSON.stringify(c)).toBeGreaterThanOrEqual(3);
		}
	});
});

describe("page « Personnaliser »", () => {
	it("enregistre le style, que l'invité voit aussitôt, puis revient à l'origine", async () => {
		const n = await organisateur(),
			code = await creer(n, { mot: "Venez nombreux", contact: "Awa" }),
			adresse = `/evenements/${code}/style`;
		expect(await n.lire(`/evenements/${code}`)).toContain(`href="${adresse}"`);
		expect((await n.aller(adresse)).status).toBe(200);
		const avant = await new Navigateur().lire(`/i/${code}`);
		expect(avant).not.toContain("/style.css");
		const r = await n.envoyer(
			adresse,
			saisie({
				palette: "emeraude",
				ecriture: "plume",
				apparition: "montee",
				ambiance: "petales",
				presentation: "cartes",
				grand: "1",
			}),
		);
		expect(r.headers.get("Location")).toBe(`/evenements/${code}`);
		const page = await new Navigateur().lire(`/i/${code}`);
		for (const x of [
			"/style.css",
			"/js/apparition.js",
			'data-apparition="montee"',
			'data-presentation="cartes"',
			"a-petales",
			PALETTES.emeraude.fond,
		]) {
			expect(page, x).toContain(x);
		}
		await n.envoyer(adresse, saisie({ palette: "wax", origine: "1" }));
		expect((await evenement(code)).style).toBe("");
		expect(rubriques(await new Navigateur().lire(`/i/${code}`))).toEqual(rubriques(avant));
	});
	it("suit l'ordre, les titres et les rubriques choisis, sans jamais cacher la réponse", async () => {
		const n = await organisateur(),
			code = await creer(n, { mot: "Venez nombreux", contact: "Awa" });
		await n.envoyer(
			`/evenements/${code}/style`,
			saisie({
				"ordre[]": [
					"contact",
					"libre1",
					...TOUTES.filter((k) => k !== "contact" && k !== "libre1"),
				],
				"visible[]": ["contact", "libre1", "rendezvous"],
				titre_contact: "Nous joindre",
				titre_libre1: "Hôtel <b>",
				texte_libre1: "<script>alert(1)</script>",
			}),
		);
		expect(lireStyle(await evenement(code)).caches).not.toContain("reponse");
		const page = await new Navigateur().lire(`/i/${code}`);
		expect(rubriques(page).slice(0, 3)).toEqual(["contact", "libre1", "rendezvous"]);
		expect(page).not.toContain("Venez nombreux");
		expect(page).toContain("Nous joindre");
		expect(page).toContain("Hôtel &lt;b&gt;");
		expect(page).not.toContain("<script>alert(1)");
	});
	it("montre un aperçu sans rien enregistrer", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, false);
		const r = await n.envoyer(`/evenements/${code}/style/apercu`, saisie({ palette: "bordeaux" }));
		expect(await r.text()).toContain(PALETTES.bordeaux.fond);
		expect((await evenement(code)).style).toBe("");
	});
	it("est fermée aux autres clients et aux inconnus", async () => {
		const n = await organisateur(),
			code = await creer(n);
		for (const x of [await organisateur(), new Navigateur()]) {
			for (const suite of ["", "/apercu"]) {
				const r = await x.envoyer(`/evenements/${code}/style${suite}`, saisie({ palette: "wax" }));
				expect([302, 303, 404]).toContain(r.status);
			}
			expect([302, 404]).toContain((await x.aller(`/evenements/${code}/style`)).status);
		}
		expect((await evenement(code)).style).toBe("");
		expect((await n.aller(`/evenements/${code10}/style`)).status).toBe(404);
	});
	it("garde le style quand on modifie les informations du carton", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await n.envoyer(`/evenements/${code}/style`, saisie({ palette: "wax" }));
		const e = await evenement(code);
		await n.envoyer(`/evenements/${code}/modifier`, {
			type: e.type,
			modele: "photo-colonnade",
			titre: "Aïcha et Samuel",
			date: e.date,
			heure: "16:00",
			fuseau: e.fuseau,
			lieu: e.lieu,
			indicatif: e.indicatif,
			message_envoi: e.message_envoi,
			style: "",
		});
		const apres = await evenement(code);
		expect([apres.modele, apres.style]).toEqual(["photo-colonnade", e.style]);
		expect(e.style).toContain("wax");
	});
	it("reprend le style sur un carton réutilisé, une fois nettoyé", async () => {
		const n = await organisateur(),
			code = await creer(n, {
				titre: "Baptême de Noah",
				style: JSON.stringify({ palette: "ciel", ambiance: "nimporte", pirate: 1 }),
			});
		expect((await evenement(code)).style).toBe('{"palette":"ciel"}');
		expect(await n.lire(`/evenements/nouveau?copie=${code}`)).toContain("&quot;ciel&quot;");
	});
	it("ne montre la galerie qu'avec un forfait qui la comprend", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "decouverte"),
			adresse = `/evenements/${code}/style`;
		expect(await n.lire(adresse)).toContain("dès le forfait Essentiel");
		await n.envoyer(adresse, saisie({ disposition: "mosaique" }));
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain('data-disposition="mosaique"');
		await accorder(code, "essentiel");
		expect(await n.lire(adresse)).toContain(`/evenements/${code}/galerie`);
	});
});

describe("style dans le Studio", () => {
	it("va dans un brouillon, sans toucher au carton en ligne", async () => {
		const n = await organisateur(),
			code = await creer(n),
			p = await proprietaire(),
			adresse = `/admin/studio/${code}/style`;
		expect((await p.aller(adresse)).status).toBe(200);
		await p.envoyer(adresse, saisie({ palette: "nuit", ecriture: "antique" }));
		expect((await evenement(code)).style).toBe("");
		expect(await p.lire(adresse)).toMatch(/value="nuit"[^>]*checked|checked[^>]*value="nuit"/);
		expect(await p.lire(`/admin/studio/${code}`)).toContain(PALETTES.nuit.nom);
		expect((await n.envoyer(adresse, saisie({ palette: "wax" }))).status).not.toBe(200);
	});
	it("lit les versions gardées avant l'arrivée du style", async () => {
		const n = await organisateur(),
			code = await creer(n),
			p = await proprietaire();
		await p.envoyer(`/admin/studio/${code}/style`, saisie({ palette: "nuit" }));
		await env.DB.prepare(
			"UPDATE versions SET contenu = json_remove(contenu, '$.style'), base = json_remove(base, '$.style')",
		).run();
		const r = await p.aller(`/admin/studio/${code}`);
		expect(r.status).toBe(200);
	});
});

it("propose des écritures et des rubriques complètes", () => {
	expect(Object.keys(ECRITURES)).toHaveLength(20);
	expect(LIBRES).toEqual(["libre1", "libre2", "libre3"]);
});
