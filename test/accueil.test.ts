import { describe, expect, it } from "vite-plus/test";
import { EXEMPLES } from "../src/exemples.ts";
import { COULEURS, TYPES } from "../src/modele.ts";
import { CLES } from "../src/ouvertures/index.tsx";
import { CONSEILS, MODELES } from "../src/themes.ts";
import { carton, cle, creer, Navigateur, organisateur } from "./outils.ts";

const cles = Object.keys(EXEMPLES);
const styles = import.meta.glob<string>("../public/*.css", {
	query: "?raw",
	import: "default",
	eager: true,
});
const formulaire = (page: string) => ({
	coche: (nom: string) =>
		Array.from(page.matchAll(/<input[^>]*>/g), (m) => m[0])
			.filter((x) => x.includes(`name="${nom}"`) && /\schecked/.test(x))
			.map((x) => /value="([^"]*)"/.exec(x)![1]),
	valeur: (nom: string) =>
		/value="([^"]*)"/.exec(new RegExp(`<input[^>]*name="${nom}"[^>]*>`).exec(page)![0])?.[1] ?? "",
});

describe("accueil", () => {
	it("suit l'ordre voulu : haut de page, exemples, vidéo, témoignages, tarifs, questions, pied de page", async () => {
		const page = await new Navigateur().lire("/");
		const places = [
			'class="heros"',
			'id="exemples"',
			'id="video"',
			'id="temoignages"',
			'id="tarifs"',
			'id="questions"',
			'class="pied"',
		].map((x) => page.indexOf(x));
		expect(places).not.toContain(-1);
		expect(places).toEqual(places.toSorted((a, b) => a - b));
	});
	it("montre les trois forfaits, qui mènent au formulaire avec le bon nombre d'invités", async () => {
		const tarifs = (page: string) => page.split('id="tarifs"')[1].split("</section>")[0];
		const visiteur = tarifs(await new Navigateur().lire("/"));
		expect([...visiteur.matchAll(/<h3>(.*?)<\/h3>/g)].map((x) => x[1])).toEqual([
			"Essentiel",
			"Premium",
			"Prestige",
		]);
		expect(visiteur).not.toContain("Gratuit");
		expect(visiteur).toContain("Invités illimités");
		expect(visiteur).not.toContain("Demander un devis");
		expect(visiteur).toContain('href="/tarifs/comparer"');
		expect(visiteur).toContain(
			'href="/compte/inscription?suite=%2Fevenements%2Fnouveau%3Finvites%3D60"',
		);
		expect(tarifs(await (await organisateur()).lire("/"))).toContain(
			'href="/evenements/nouveau?invites=60"',
		);
	});
	it("fait défiler deux lignes de cartons en haut de page : mariages, puis anniversaires", async () => {
		const n = new Navigateur();
		for (const page of [await n.lire("/"), await n.lire("/compte/connexion")]) {
			const [, bandes] = /<div class="bandes"[^>]*>(.*?)<\/div>/s.exec(page)!;
			const lignes = [...bandes.matchAll(/<p [^>]*>(.*?)<\/p>/gs)].map(([, l]) => [
				...new Set(l.match(/\/bandes\/[^"]+/g)),
			]);
			expect(lignes).toEqual(
				["mariages", "anniversaires"].map((nom) => [`/bandes/${nom}.avif`, `/bandes/${nom}.webp`]),
			);
		}
	});
	it("mène de « Créer mon carton » au formulaire, en passant par l'inscription sans compte", async () => {
		const appel = (page: string) => /<a class="appel" href="([^"]+)"/.exec(page)![1];
		expect(appel(await new Navigateur().lire("/"))).toBe(
			"/compte/inscription?suite=%2Fevenements%2Fnouveau",
		);
		expect(appel(await (await organisateur()).lire("/"))).toBe("/evenements/nouveau");
	});
	it("garde la page prête sans mêler visiteurs et clients connectés", async () => {
		const n = await organisateur(),
			v = new Navigateur();
		for (const _ of [1, 2]) {
			expect(await v.lire("/")).toContain("Se connecter");
			const page = await n.lire("/");
			expect(page).toContain("Mes cartons");
			expect(page).not.toContain("Se connecter");
		}
	});
	it("signale les six témoignages comme des exemples", async () => {
		const page = await new Navigateur().lire("/");
		const avis = page.slice(page.indexOf('id="temoignages"'), page.indexOf('id="questions"'));
		expect(avis.match(/<blockquote>/g)).toHaveLength(6);
		expect(avis.match(/<small>Exemple<\/small>/g)).toHaveLength(6);
		expect(avis).toContain("Textes d&#39;exemple");
	});
	it("n'a aucun style en commun avec les dessins des ouvertures", async () => {
		const page = await new Navigateur().lire("/");
		const [, ...scenes] = page.split("<template>");
		const dessins = scenes.map((x) => x.split("</template>")[0]).join("");
		const noms = new Set(
			Array.from(dessins.matchAll(/class="([^"]+)"/g), (m) => m[1]).flatMap((x) => x.split(" ")),
		);
		const accueil =
			`${styles["../public/charte.css"]}${styles["../public/accueil.css"]}`.replaceAll(
				/\/\*.*?\*\//gs,
				"",
			);
		const vises = new Set(Array.from(accueil.matchAll(/\.([a-z][\w-]*)/gi), (m) => m[1]));
		expect(noms.size).toBeGreaterThan(50);
		expect([...noms].filter((x) => vises.has(x))).toEqual([]);
	});
});

describe("charte", () => {
	it("habille pareil l'accueil et l'application, mais pas la page des invités", async () => {
		const n = await organisateur("pro"),
			code = await creer(n);
		const pages = ["/", "/evenements", "/evenements/nouveau", `/evenements/${code}`, "/inconnue"];
		for (const page of await Promise.all(pages.map((x) => n.aller(x)))) {
			expect(await page.text()).toContain('href="/charte.css"');
		}
		for (const x of ["/compte/connexion", "/compte/inscription", "/compte/oubli"]) {
			expect(await new Navigateur().lire(x)).toContain('href="/charte.css"');
		}
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain("charte.css");
	});
	it("offre partout le mode clair, sauf aux invités, qui voient le décor choisi", async () => {
		const n = await organisateur(),
			code = await creer(n);
		for (const page of [
			await new Navigateur().lire("/"),
			await new Navigateur().lire("/compte/connexion"),
			await n.lire("/"),
			await n.lire("/evenements"),
		]) {
			expect(page.match(/data-mode/g)).toHaveLength(1);
			expect(page).toContain('src="/js/mode.js"');
		}
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain("mode.js");
	});
	it("redéfinit en mode clair chaque couleur du mode sombre", () => {
		// Ce qui est pareil dans les deux modes : les boutons menthe, les marges et la police à chasse fixe.
		const communes = new Set([
			"menthe",
			"menthe-claire",
			"menthe-vive",
			"menthe-ombre",
			"sur-menthe",
			"marge",
			"chasse",
		]);
		const variables = (css: string, regle: string) => {
			const bloc = css.split(`${regle} {`)[1].split("\n}")[0];
			return Array.from(bloc.matchAll(/^\t--([\w-]+):/gm), (m) => m[1]);
		};
		for (const [fichier, css] of Object.entries(styles)) {
			if (css.includes(":root.mode-clair {")) {
				const sombres = variables(css, ":root").filter((x) => !communes.has(x));
				expect(variables(css, ":root.mode-clair"), fichier).toEqual(sombres);
			}
		}
	});
	it("signale la page ouverte dans l'en-tête et garde les liens dans le menu du téléphone", async () => {
		const n = await organisateur();
		const page = await n.lire("/evenements");
		expect(page.match(/href="\/evenements" aria-current="page"/g)).toHaveLength(2);
		expect(page).not.toContain('href="/evenements/nouveau" aria-current');
		expect(page.match(/action="\/compte\/deconnexion"/g)).toHaveLength(2);
	});
});

describe("exemples de cartons", () => {
	it("sont quatre, complets, avec leur première page et leur ouverture", () => {
		const e = Object.values(EXEMPLES).map((x) => x.e);
		expect(e).toHaveLength(4);
		expect(new Set(e.map((x) => x.ouverture)).size).toBe(4);
		for (const x of e) {
			expect(MODELES).toContain(x.modele);
			expect(CLES).toContain(x.ouverture);
			expect(Object.keys(TYPES)).toContain(x.type);
			for (const c of x.couleurs.split(",").filter(Boolean)) {
				expect(Object.keys(COULEURS)).toContain(c);
			}
			expect((JSON.parse(x.programme) as Array<unknown>).length).toBeGreaterThanOrEqual(4);
		}
	});
	it("se regardent depuis l'accueil, sans jamais se recréer", async () => {
		for (const n of [new Navigateur(), await organisateur()]) {
			const page = await n.lire("/");
			const rubrique = page.split('id="exemples"')[1].split("</section>")[0];
			expect(rubrique).toContain("Exemples de cartons");
			for (const x of cles) {
				expect(rubrique).toContain(`href="/exemples/${x}"`);
			}
			expect(page).not.toMatch(/recréer|modèle/i);
			expect(page).toContain("Les noms et les lieux des exemples sont imaginaires.");
		}
	});
	it.each(cles)("%s : une première page aérée, puis tout le reste", async (x) => {
		const { e } = EXEMPLES[x],
			page = (await new Navigateur().lire(`/exemples/${x}`)).replaceAll("&#39;", "'"),
			[, premiere] = /<article class="carte premiere[^>]*>(.*?)<\/article>/s.exec(
				page.replaceAll(/ aria-label="[^"]*"/g, ""),
			)!;
		// La photo, le nom, une phrase et la date : rien d'autre.
		expect(premiere).toContain(`href="/premieres/${x}.webp"`);
		for (const etape of JSON.parse(e.programme) as Array<{ titre: string }>) {
			expect(premiere).not.toContain(etape.titre);
			expect(page).toContain(etape.titre);
		}
		for (const suite of [e.lieu, e.tenue, e.mot]) {
			expect(premiere).not.toContain(suite);
			expect(page).toContain(suite);
		}
		const ordre = ['data-rubrique="programme"', 'data-rubrique="rendezvous"', 'id="reponse"'].map(
			(r) => page.indexOf(r),
		);
		expect(ordre).not.toContain(-1);
		expect(ordre).toEqual(ordre.toSorted((a, b) => a - b));
	});
	it("n'enregistrent rien et n'existent pas sous un autre nom", async () => {
		const n = new Navigateur();
		expect(await n.lire("/exemples/ryan")).toContain("data-essai=");
		expect((await n.envoyer("/exemples/ryan", { reponse: "oui", nom: "Awa" })).status).toBe(404);
		for (const x of ["inconnu", "constructor", "__proto__"]) {
			expect((await n.aller(`/exemples/${x}`)).status).toBe(404);
		}
	});
});

describe("nouveau carton", () => {
	it("commence par la photo du client, sans modèle ni décor à choisir", async () => {
		const page = await (await organisateur()).lire("/evenements/nouveau");
		expect(page.indexOf("Votre photo")).toBeLessThan(page.indexOf('name="type"'));
		expect(page).toContain('id="fichier-photo"');
		expect(page).not.toMatch(/décors? libres?|recréer|sans photo<|\/modeles\/|\/affiches\//i);
		const pages = Array.from(page.matchAll(/name="modele" value="([^"]+)"/g), (m) => m[1]);
		expect(pages).toEqual(MODELES);
	});
	it.each(Object.keys(TYPES))("%s : part du style conseillé pour cette fête", async (type) => {
		const f = formulaire(await (await organisateur()).lire(`/evenements/nouveau?type=${type}`)),
			conseil = CONSEILS[type];
		expect(f.coche("modele")).toEqual([`photo-${conseil.page}`]);
		expect(f.coche("ouverture")).toEqual([conseil.ouverture]);
		expect(f.valeur("titre")).toBe("");
	});
	it("demande le nom de la bonne personne", async () => {
		const n = await organisateur();
		for (const [type, nom] of [
			["mariage", "vos noms"],
			["bapteme", "son prénom"],
			["hommage", "son nom"],
		]) {
			const page = await n.envoyer("/evenements/apercu", { ...carton({ titre: "", type }) });
			expect((await page.text()).toLowerCase()).toContain(nom);
		}
		const funerailles = await n.envoyer("/evenements/apercu", {
			...carton({ titre: "", type: "autre", nom_type: "Funérailles" }),
		});
		expect(await funerailles.text()).toContain("Son nom");
	});
	it("ne propose plus les anciens modèles, même par une vieille adresse", async () => {
		const n = await organisateur();
		for (const x of ["comme=drape", "type=inconnu", "type=constructor"]) {
			const page = await n.lire(`/evenements/nouveau?${x}`);
			expect(page).toContain("Nouveau carton");
			expect(formulaire(page).coche("modele")).toEqual(["photo-noces"]);
		}
		const r = await n.envoyer("/evenements/nouveau", carton({ modele: "affiche-drape" }));
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("Cette première page ne se propose plus.");
	});
	it("garde la fête choisie pendant que la personne crée son compte", async () => {
		const n = new Navigateur(),
			voulu = "/evenements/nouveau?type=bapteme",
			suite = `?suite=${encodeURIComponent(voulu)}`;
		const r = await n.aller(voulu);
		expect(r.headers.get("Location")).toBe(`/compte/connexion${suite}`);
		expect(await n.lire(`/compte/connexion${suite}`)).toContain(
			`href="/compte/inscription${suite}"`,
		);
		expect(await n.lire(`/compte/inscription${suite}`)).toContain(
			`href="/compte/connexion${suite}"`,
		);
		// Une saisie refusée ne fait pas perdre la suite.
		const refus = await n.envoyer(`/compte/inscription${suite}`, { prenom: "" });
		expect(await refus.text()).toContain(`href="/compte/connexion${suite}"`);
		const fin = await n.envoyer(`/compte/inscription${suite}`, {
			prenom: "Awa",
			email: "suite@exemple.fr",
			telephone: "655443322",
			cle: await cle("motdepasse-1"),
		});
		expect(fin.headers.get("Location")).toBe(voulu);
	});
	it.each(["//exemple.fr", "https://exemple.fr", String.raw`/\exemple.fr`, "javascript:alert(1)"])(
		"n'envoie jamais hors du site après l'inscription (%s)",
		async (piege) => {
			const r = await new Navigateur().envoyer(
				`/compte/inscription?suite=${encodeURIComponent(piege)}`,
				{
					prenom: "Awa",
					email: `piege${Math.random()}@exemple.fr`,
					telephone: "655443322",
					cle: await cle("motdepasse-1"),
				},
			);
			expect(r.headers.get("Location")).toBe("/evenements/nouveau");
		},
	);
});
