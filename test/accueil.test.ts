import { describe, expect, it } from "vite-plus/test";
import { EXEMPLES } from "../src/exemples.ts";
import { COULEURS, TYPES } from "../src/modele.ts";
import { CLES } from "../src/ouvertures/index.tsx";
import { CATALOGUE } from "../src/premiere/modeles/catalogue.ts";
import { clePremiere, CONSEILS, MODELES, phraseDessous } from "../src/themes.ts";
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
		for (const page of [visiteur, tarifs(await (await organisateur()).lire("/"))]) {
			expect(page).toContain('href="/evenements/nouveau?invites=60"');
		}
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
	it("mène de « Créer mon carton » droit au formulaire, avec ou sans compte", async () => {
		const appel = (page: string) => /<a class="appel" href="([^"]+)"/.exec(page)![1];
		expect(appel(await new Navigateur().lire("/"))).toBe("/evenements/nouveau");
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
			expect(clePremiere(x.modele)).not.toBe("");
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
		// La photo, le nom et la date. Sur les modèles d'aujourd'hui, la phrase d'invitation vient juste dessous.
		expect(premiere).toMatch(/href="\/(premieres\/[a-z-]+|modeles\/[a-z-]+-exemple)\.webp"/);
		const phrase = page.split('data-rubrique="invitation"')[1]?.split("</section>")[0] ?? "";
		expect(phrase.includes(e.phrase)).toBe(phraseDessous(e.modele));
		expect(page.indexOf('data-rubrique="invitation"')).toBeLessThan(
			page.indexOf('data-rubrique="date"'),
		);
		for (const etape of JSON.parse(e.programme) as Array<{ titre: string }>) {
			expect(premiere).not.toContain(etape.titre);
			expect(page).toContain(etape.titre);
		}
		for (const suite of [e.adresse, e.tenue, e.mot]) {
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
		expect(await n.lire("/exemples/alissa")).toContain("data-essai=");
		expect((await n.envoyer("/exemples/alissa", { reponse: "oui", nom: "Awa" })).status).toBe(404);
		for (const x of ["inconnu", "constructor", "__proto__"]) {
			expect((await n.aller(`/exemples/${x}`)).status).toBe(404);
		}
	});
});

describe("nouveau carton", () => {
	it("commence par la fête et la photo du client, puis les premières pages", async () => {
		const page = await (await organisateur()).lire("/evenements/nouveau?type=mariage");
		const suite = ['name="type"', 'id="fichier-photo"', 'name="modele"', 'name="titre"'].map((x) =>
			page.indexOf(x),
		);
		expect(suite).not.toContain(-1);
		expect(suite).toEqual(suite.toSorted((a, b) => a - b));
		expect(page).not.toMatch(/décors? libres?|recréer|sans photo<|\/affiches\//i);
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
	it.each(Object.keys(TYPES))("%s : ne montre que les modèles de cette fête", async (type) => {
		const page = await (await organisateur()).lire(`/evenements/nouveau?type=${type}`),
			montres = Array.from(page.matchAll(/<label data-cle="([^"]+)"[^>]*>/g))
				.filter(([balise]) => !/\shidden/.test(balise))
				.map(([, x]) => x);
		expect(montres.length).toBeGreaterThanOrEqual(4);
		expect(montres).toEqual(
			Object.keys(CATALOGUE).filter((x) => CATALOGUE[x].types.includes(type)),
		);
		expect(montres).toContain(CONSEILS[type].page);
	});
	it("montre quelqu'un d'autre jusqu'à la photo du client, et le dit", async () => {
		const n = await organisateur();
		for (const [type, image] of [
			["mariage", "larissa-et-cedric"],
			["naissance", "eden"],
			["hommage", "bougie"],
		]) {
			const page = await (await n.envoyer("/evenements/apercu", carton({ type }))).text();
			expect(page).toContain(`/premieres/${image}`);
			expect(page).toContain("La photo montrée est un exemple");
		}
		const code = await creer(n),
			invite = await new Navigateur().lire(`/i/${code}`);
		expect(invite).not.toContain("/premieres/");
	});
	it("écrit le grand titre dans la langue choisie, jamais autre chose", async () => {
		const n = await organisateur(),
			titre = async (x: Record<string, string>) =>
				(await (await n.envoyer("/evenements/apercu", carton({ palette: "", ...x }))).text())
					.split("<template>")[0]
					.replaceAll(/<[^>]*>/g, " ");
		expect(await titre({ langue: "" })).toMatch(/Save\b/);
		expect(await titre({ langue: "fr" })).toMatch(/Réservez/);
		expect(await titre({ langue: "<b>pirate" })).toMatch(/Save\b/);
		expect(await titre({ langue: "", type: "bapteme" })).toMatch(/Baptême/i);
		expect(await titre({ langue: "en", type: "autre", nom_type: "Départ à la retraite" })).toMatch(
			/Retraite/i,
		);
	});
	it("dessine quelques modèles à la fois, avec les mots du client", async () => {
		const n = await organisateur(),
			dessiner = async (cles: string) => {
				const r = await n.envoyer(`/evenements/apercu?pages=${cles}`, carton()),
					page = await r.text();
				return [page.split("<article").length - 1, page.includes("Samuel")];
			};
		expect(await dessiner("arche,constructor,colonnade")).toEqual([2, true]);
		expect(await dessiner(Object.keys(CATALOGUE).join(","))).toEqual([4, true]);
	});
	it("met la phrase d'invitation sous la première page, sauf sur les anciens modèles", async () => {
		const n = await organisateur(),
			textes = { surtitre: "Les familles Mballa et Diop", phrase: "vous attendent nombreux" },
			lire = async (modele: string) => {
				const page = await new Navigateur().lire(`/i/${await creer(n, { ...textes, modele })}`),
					[avant, suite] = page.split("</article>"),
					premiere = avant.split("<article")[1].replaceAll(/aria-label="[^"]*"/g, "");
				return [premiere, suite].map((x) => x.includes("Mballa et Diop"));
			};
		expect(await lire("photo-arche")).toEqual([false, true]);
		expect(await lire("photo-nom")).toEqual([true, false]);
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
			expect(page).toContain("Quel événement préparez-vous");
			expect(page).not.toContain('id="editeur"');
		}
		const r = await n.envoyer("/evenements/nouveau", carton({ modele: "affiche-drape" }));
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("Cette première page ne se propose plus.");
	});
	it("garde la fête choisie pendant que la personne crée son compte", async () => {
		const n = new Navigateur(),
			voulu = "/evenements/nouveau?type=bapteme",
			suite = `?suite=${encodeURIComponent(voulu)}`;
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
