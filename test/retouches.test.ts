/** Ce que le client choisit et écrit lui-même : sa fête, ses polices, ses titres, et les témoignages d'un hommage. */
import { describe, expect, it } from "vite-plus/test";
import { TYPES } from "../src/modele.ts";
import { FAMILLES, INFORMATIONS, nomPolice } from "../src/polices.ts";
import { lireStyle, MAX_TEMOIGNAGES } from "../src/style.ts";
import { CATALOGUE } from "../src/premiere/modeles/catalogue.ts";
import { carton, creer, evenement, Navigateur, organisateur } from "./outils.ts";
import type { Champs } from "./outils.ts";

/** Les fichiers de public/ ne passent pas par le programme : on les lit tels quels. */
const CSS = import.meta.glob("../public/carte.css", {
	eager: true,
	query: "?raw",
	import: "default",
});
const premiere = (x: object) => JSON.stringify({ polices: {}, retouches: {}, ...x });
const lireCarte = (page: string) =>
	/<article class="carte premiere[^>]*>(.*?)<\/article>/s.exec(page)![1];
const apercu = async (champs: Champs) =>
	(await (await new Navigateur().envoyer("/evenements/apercu", carton(champs))).text()).replaceAll(
		"&#39;",
		"'",
	);
/** Chaque texte de la première page : [signature, texte, information]. */
const textes = (page: string) =>
	[...page.matchAll(/data-t="([^"]*)" data-s="([^"]*)" data-i="([^"]*)"/g)].map(([, t, s, i]) => ({
		t,
		s,
		i,
	}));

describe("choix de l'événement", () => {
	it("vient avant le formulaire, avec ou sans compte", async () => {
		for (const n of [new Navigateur(), await organisateur()]) {
			const page = await n.lire("/evenements/nouveau?invites=80");
			expect(page).toContain("Quel événement préparez-vous");
			expect(page).not.toContain('id="editeur"');
			for (const type of Object.keys(TYPES)) {
				expect(page).toContain(`href="/evenements/nouveau?type=${type}&amp;invites=80"`);
			}
			expect(page).not.toMatch(/forfait|FCFA/i);
		}
	});
	it("mène à un formulaire déjà réglé sur cette fête", async () => {
		for (const type of Object.keys(TYPES)) {
			const page = await new Navigateur().lire(`/evenements/nouveau?type=${type}`);
			expect(page).toMatch(new RegExp(`value="${type}" selected`));
		}
	});
	it("laisse reprendre un carton commencé sans compte", async () => {
		expect(await new Navigateur().lire("/evenements/nouveau?reprendre")).toContain('id="editeur"');
	});
	it("ouvre les mariages sur le Save the Date jaune", async () => {
		const page = await new Navigateur().lire("/evenements/nouveau?type=mariage");
		expect(page).toMatch(/value="photo-cadres-or"[^>]*checked/);
	});
});

describe("polices", () => {
	it("sont nombreuses, nommées, et toutes servies par le site", async () => {
		const css = Object.values(CSS)[0],
			toutes = FAMILLES.flatMap((f) => f.polices);
		expect(toutes.length).toBeGreaterThanOrEqual(130);
		expect(new Set(toutes.map(([cle]) => cle)).size).toBe(toutes.length);
		for (const [cle, nom] of toutes) {
			expect(nomPolice(cle)).toBe(nom);
			expect(css, cle).toMatch(
				new RegExp(`font-family:\\s*["']?${cle.replace(/-\d+$/, "")}["']?;`),
			);
		}
	});
	it("se choisissent information par information, sur la première page et dans la suite", async () => {
		const n = await organisateur(),
			code = await creer(n, {
				modele: "photo-cadres-or",
				mot: "Venez nombreux",
				premiere: premiere({ polices: { nom: "great-vibes", mot: "caveat-600", lieu: "x" } }),
			}),
			page = await new Navigateur().lire(`/i/${code}`);
		expect(lireStyle(await evenement(code)).polices).toEqual({
			nom: "great-vibes",
			mot: "caveat-600",
		});
		expect(lireCarte(page)).toContain("great-vibes");
		expect(page.split('data-rubrique="mot"')[1].split("</section>")[0]).toMatch(
			/font-family:(&#39;|')caveat/,
		);
	});
	it("se proposent toutes dans le formulaire", async () => {
		const page = await new Navigateur().lire("/evenements/nouveau?type=soiree");
		for (const k of Object.keys(INFORMATIONS)) {
			expect(page).toContain(`data-info="${k}"`);
		}
	});
});

describe("grand titre", () => {
	it("s'écrit librement sur tous les modèles", async () => {
		await Promise.all(
			Object.entries(CATALOGUE).map(async ([cle, { types }]) => {
				const page = await apercu({
						modele: `photo-${cle}`,
						type: types[0],
						age: "40",
						grand_titre: "Merci Seigneur",
					}),
					dits = textes(page)
						.map((x) => x.t)
						.join(" ")
						.toLowerCase();
				expect(dits, cle).toContain("merci");
				expect(dits, cle).toContain("seigneur");
			}),
		);
	});
});

describe("textes de la première page", () => {
	it("se réécrivent et se retirent un par un, sur tous les modèles", async () => {
		await Promise.all(
			Object.entries(CATALOGUE).map(async ([cle, { types }]) => {
				const champs = { modele: `photo-${cle}`, type: types[0], age: "40" },
					avant = textes(await apercu(champs));
				expect(avant.length, cle).toBeGreaterThan(1);
				expect(new Set(avant.map((x) => x.i)).has("nom"), cle).toBe(true);
				const brut = (t: string) => t.replaceAll("&amp;", "&").replaceAll("&quot;", '"'),
					vide = await apercu({
						...champs,
						premiere: premiere({
							retouches: Object.fromEntries(avant.map(({ s, t }) => [brut(s), ["", brut(t)]])),
						}),
					});
				expect(textes(vide), cle).toEqual([]);
				expect(vide, cle).toContain("data-retires=");
			}),
		);
	});
	it("suivent le carton jusqu'à l'invité, qui ne voit pas les outils", async () => {
		const n = await organisateur(),
			champs = { modele: "photo-cadres-or", titre: "Zoé & Paul" },
			date = textes(await apercu(champs)).find((x) => x.i === "date")!,
			code = await creer(n, {
				...champs,
				premiere: premiere({
					retouches: {
						[date.s]: ["", date.t],
						"save the date": ["Le grand jour", "Save the Date"],
					},
				}),
			}),
			carte = lireCarte(await new Navigateur().lire(`/i/${code}`));
		expect(carte).toContain("grand");
		expect(carte).not.toContain(`>${date.t}<`);
		expect(carte).not.toMatch(/data-s=|data-retires/);
	});
	it("reviennent à la vérité quand le client change l'information", async () => {
		const retouches = { "{nom}": ["Zoé et Paulo", "Zoé & Paul"] },
			dire = async (titre: string) =>
				apercu({ modele: "photo-cadres-or", titre, premiere: premiere({ retouches }) });
		expect(await dire("Zoé & Paul")).toContain("Zoé et Paulo");
		expect(await dire("Awa & Luc")).not.toContain("Paulo");
	});
	it("n'acceptent rien d'autre que du texte", async () => {
		const page = await apercu({
			modele: "photo-cadres-or",
			premiere: premiere({ retouches: { "save the date": ["<script>x", "Save the Date"] } }),
		});
		expect(page).not.toContain("<script>x");
		for (const brut of ["{", "[]", "3", '{"polices":3,"retouches":[1]}']) {
			expect(await apercu({ premiere: brut })).toContain("Samuel");
		}
	});
});

describe("témoignages d'un hommage", () => {
	const deux = {
		"temoin_texte[]": ["Elle ouvrait sa maison à tous.", "Tu as été mon modèle."],
		"temoin_nom[]": ["Samuel Bassa", "Élie Nkoum"],
		"temoin_lien[]": ["Son époux", "autre"],
		"temoin_autre[]": ["", "Son pasteur"],
	};
	it("se lisent sur le carton, signés du nom et du lien", async () => {
		const code = await creer(await organisateur(), {
				type: "hommage",
				titre: "Maman Odile",
				...deux,
			}),
			page = await new Navigateur().lire(`/i/${code}`),
			partie = page.split('data-rubrique="temoignages"')[1].split("</section>")[0];
		for (const x of ["Elle ouvrait", "Samuel Bassa", "Son époux", "Élie Nkoum", "Son pasteur"]) {
			expect(partie).toContain(x);
		}
	});
	it("ne se proposent que pour un hommage, et ne paraissent nulle part ailleurs", async () => {
		const n = new Navigateur();
		expect(await n.lire("/evenements/nouveau?type=mariage")).toMatch(/id="temoins"[^>]*hidden/);
		expect(await n.lire("/evenements/nouveau?type=hommage")).not.toMatch(/id="temoins"[^>]*hidden/);
		const code = await creer(await organisateur(), { titre: "Léa & Tom", ...deux });
		expect(await n.lire(`/i/${code}`)).not.toContain('data-rubrique="temoignages"');
	});
	it("demandent un nom, un lien et un texte, et se comptent", async () => {
		const verifier = async (champs: Champs) =>
			(
				await new Navigateur().envoyer(
					"/evenements/verifier",
					carton({ type: "hommage", titre: "Maman Odile", ...champs }),
				)
			).json<{ erreurs: Record<string, string> }>();
		expect((await verifier(deux)).erreurs).toEqual({});
		expect((await verifier({ ...deux, "temoin_nom[]": ["", "Élie"] })).erreurs).toHaveProperty(
			"temoignages",
		);
		const code = await creer(await organisateur(), {
			type: "hommage",
			titre: "Papa Jean",
			"temoin_texte[]": Array.from({ length: 30 }, (_, k) => `Mot ${k}`),
			"temoin_nom[]": Array.from({ length: 30 }, (_, k) => `Nom ${k}`),
			"temoin_lien[]": Array.from({ length: 30 }, () => "Son ami"),
		});
		expect(lireStyle(await evenement(code)).temoignages).toHaveLength(MAX_TEMOIGNAGES);
	});
	it("restent quand on personnalise ou modifie le carton, et ne passent pas à une copie", async () => {
		const n = await organisateur(),
			code = await creer(n, {
				type: "hommage",
				titre: "Tonton Paul",
				grand_titre: "Au revoir",
				...deux,
			});
		await n.envoyer(`/evenements/${code}/personnaliser`, { origine: "1" });
		const s = lireStyle(await evenement(code));
		expect(s.temoignages).toHaveLength(2);
		expect(s.grandTitre).toBe("Au revoir");
		const form = await n.lire(`/evenements/${code}/modifier`);
		expect(form).toContain('value="Samuel Bassa"');
		expect(form).toMatch(/value="Son époux" selected/);
		expect(form).toContain('value="Son pasteur"');
		const copie = await n.lire(`/evenements/nouveau?copie=${code}`);
		expect(copie).not.toContain("Samuel Bassa");
		expect(copie).not.toContain('value="Au revoir"');
	});
});
