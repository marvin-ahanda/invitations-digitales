import { describe, expect, it } from "vite-plus/test";
import { EXEMPLES, recreer } from "../src/exemples.ts";
import { COULEURS, TYPES } from "../src/modele.ts";
import { CLES } from "../src/ouvertures/index.tsx";
import { AFFICHES, MODELES, nomModele } from "../src/themes.ts";
import { carton, cle, creer, Navigateur, organisateur } from "./outils.ts";

const cles = Object.keys(EXEMPLES);
const styles = import.meta.glob<string>("../public/*.css", {
	query: "?raw",
	import: "default",
	eager: true,
});
/** Les adresses des onze boutons « Recréer ». */
const boutons = (page: string) =>
	Array.from(page.matchAll(/<a class="recreer" href="([^"]+)"/g), (m) => m[1]);
const formulaire = (page: string) => ({
	coche: (nom: string) =>
		Array.from(page.matchAll(/<input[^>]*>/g), (m) => m[0])
			.filter((x) => x.includes(`name="${nom}"`) && /\schecked/.test(x))
			.map((x) => /value="([^"]*)"/.exec(x)![1]),
	valeur: (nom: string) =>
		/value="([^"]*)"/.exec(new RegExp(`<input[^>]*name="${nom}"[^>]*>`).exec(page)![0])?.[1] ?? "",
});

describe("accueil", () => {
	it("suit l'ordre voulu : cartons, galerie, vidéo, témoignages, tarifs, questions, pied de page", async () => {
		const page = await new Navigateur().lire("/");
		const places = [
			'class="heros"',
			'id="modeles"',
			'class="cartons"',
			'id="video"',
			'id="temoignages"',
			'id="tarifs"',
			'id="questions"',
			'class="pied"',
		].map((x) => page.indexOf(x));
		expect(places).not.toContain(-1);
		expect(places).toEqual(places.toSorted((a, b) => a - b));
	});
	it("montre les quatre forfaits, qui mènent au formulaire avec le bon nombre d'invités", async () => {
		const tarifs = (page: string) => page.split('id="tarifs"')[1].split("</section>")[0];
		const visiteur = tarifs(await new Navigateur().lire("/"));
		expect([...visiteur.matchAll(/<h3>(.*?)<\/h3>/g)].map((x) => x[1])).toEqual([
			"Découverte",
			"Essentiel",
			"Premium",
			"Ultra Premium",
		]);
		expect(visiteur).toContain("Gratuit");
		expect(visiteur).toContain('href="/tarifs/comparer"');
		expect(visiteur).toContain(
			'href="/compte/inscription?suite=%2Fevenements%2Fnouveau%3Finvites%3D80"',
		);
		expect(tarifs(await (await organisateur()).lire("/"))).toContain(
			'href="/evenements/nouveau?invites=80"',
		);
	});
	it("classe les cartons du haut de page : mariages, anniversaires, puis les autres fêtes", async () => {
		const n = new Navigateur();
		for (const page of [await n.lire("/"), await n.lire("/compte/connexion")]) {
			const [, bandes] = /<div class="bandes"[^>]*>(.*?)<\/div>/s.exec(page)!;
			const lignes = [...bandes.matchAll(/<p [^>]*>(.*?)<\/p>/gs)].map(([, l]) => [
				...new Set(l.match(/\/bandes\/[^"]+/g)),
			]);
			expect(lignes).toEqual(
				["mariages", "anniversaires", "autres"].map((nom) => [
					`/bandes/${nom}.avif`,
					`/bandes/${nom}.webp`,
				]),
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
	it("annonce le vrai nombre de cartons différents", async () => {
		const page = await new Navigateur().lire("/");
		// Sans couleur, ou une à quatre parmi vingt.
		const palettes = 1 + 20 + 190 + 1140 + 4845;
		expect(Object.keys(COULEURS)).toHaveLength(20);
		expect(page).toContain(`data-compte="${MODELES.length * CLES.length * palettes}"`);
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

describe("modèles à recréer", () => {
	it("sont onze, avec chacun son affiche et son ouverture, pour toutes les grandes fêtes", () => {
		const e = Object.values(EXEMPLES).map((m) => m.e);
		expect(e.map((x) => x.modele)).toEqual(cles.map((x) => `affiche-${x}`));
		expect(cles.toSorted()).toEqual(Object.keys(AFFICHES).toSorted());
		expect(e.map((x) => x.ouverture).toSorted()).toEqual(CLES.toSorted());
		expect(e.map((x) => x.type)).toEqual(
			expect.arrayContaining(["mariage", "dot", "anniversaire", "bapteme", "diplome", "hommage"]),
		);
		for (const x of e) {
			expect(Object.keys(TYPES)).toContain(x.type);
			for (const c of (x.couleurs ?? "").split(",").filter(Boolean)) {
				expect(Object.keys(COULEURS)).toContain(c);
			}
		}
	});
	it("ont tous leur bouton « Recréer »", async () => {
		const n = await organisateur();
		expect(boutons(await n.lire("/"))).toEqual(cles.map((x) => `/evenements/nouveau?comme=${x}`));
		expect(boutons(await new Navigateur().lire("/"))).toEqual(
			cles.map((x) => `/compte/inscription?suite=%2Fevenements%2Fnouveau%3Fcomme%3D${x}`),
		);
	});
	it.each(cles)("%s : le formulaire reprend l'allure et laisse les noms à écrire", async (x) => {
		const n = await organisateur(),
			voulu = recreer(EXEMPLES[x]),
			page = (await n.lire(`/evenements/nouveau?comme=${x}`)).replaceAll("&#39;", "'"),
			f = formulaire(page);
		expect(f.coche("modele")).toEqual([voulu.modele]);
		expect(f.coche("ouverture")).toEqual([voulu.ouverture]);
		expect(f.coche("couleurs[]").toSorted()).toEqual(
			voulu.couleurs.split(",").filter(Boolean).toSorted(),
		);
		expect(page).toMatch(new RegExp(`<option value="${voulu.type}" selected`));
		expect(f.valeur("nom_type")).toBe(voulu.nom_type);
		expect(f.valeur("tenue")).toBe(voulu.tenue);
		expect(page).toContain(`>${voulu.phrase}</textarea>`);
		expect(f.valeur("surtitre")).toBe(voulu.surtitre);
		for (const vide of ["titre", "lieu"]) {
			expect(f.valeur(vide)).toBe("");
		}
		// Le nom, l'âge et le lieu de l'exemple ne restent nulle part dans ce que le client enverra.
		expect(voulu.age).toBe(0);
		expect(page).toContain(`Le modèle «\u00A0${nomModele(voulu.modele)}\u00A0» est prêt`);
	});
	it("demandent le nom de la bonne personne", async () => {
		const n = await organisateur();
		for (const [cle, nom] of [
			["ocre", "vos noms"],
			["emeraude", "vos noms"],
			["ciel", "son prénom"],
			["boss", "votre nom"],
			["adieu", "son nom"],
		]) {
			expect((await n.lire(`/evenements/nouveau?comme=${cle}`)).toLowerCase()).toContain(
				`>${nom}<`,
			);
		}
		const funerailles = await n.envoyer("/evenements/apercu", {
			...carton({ titre: "", type: "autre", nom_type: "Funérailles" }),
		});
		expect(await funerailles.text()).toContain("Son nom");
	});
	it("ouvre le formulaire habituel si le modèle n'existe pas", async () => {
		const n = await organisateur();
		for (const x of ["inconnu", "constructor", "__proto__", ""]) {
			const page = await n.lire(`/evenements/nouveau?comme=${x}`);
			expect(page).toContain("Nouveau carton");
			expect(page).not.toContain("est prêt");
		}
	});
	it("suivent la personne pendant qu'elle crée son compte", async () => {
		const n = new Navigateur(),
			voulu = "/evenements/nouveau?comme=drape",
			suite = `?suite=${encodeURIComponent(voulu)}`;
		const r = await n.aller(voulu);
		expect(r.headers.get("Location")).toBe(`/compte/connexion${suite}`);
		const connexion = await n.lire(`/compte/connexion${suite}`);
		expect(connexion).toContain("vous partirez du modèle «\u00A0Drapé rouge\u00A0»");
		expect(connexion).toContain(`href="/compte/inscription${suite}"`);
		expect(await n.lire(`/compte/inscription${suite}`)).toContain(
			`href="/compte/connexion${suite}"`,
		);
		// Une saisie refusée ne fait pas perdre le modèle.
		const refus = await n.envoyer(`/compte/inscription${suite}`, { prenom: "" });
		expect(await refus.text()).toContain("vous partirez du modèle");
		const fin = await n.envoyer(`/compte/inscription${suite}`, {
			prenom: "Awa",
			email: "recreer@exemple.fr",
			cle: await cle("motdepasse-1"),
		});
		expect(fin.headers.get("Location")).toBe(voulu);
		expect(await n.lire(voulu)).toContain("Le modèle «\u00A0Drapé rouge\u00A0» est prêt");
	});
	it.each(["//exemple.fr", "https://exemple.fr", String.raw`/\exemple.fr`, "javascript:alert(1)"])(
		"n'envoie jamais hors du site après l'inscription (%s)",
		async (piege) => {
			const r = await new Navigateur().envoyer(
				`/compte/inscription?suite=${encodeURIComponent(piege)}`,
				{
					prenom: "Awa",
					email: `piege${Math.random()}@exemple.fr`,
					cle: await cle("motdepasse-1"),
				},
			);
			expect(r.headers.get("Location")).toBe("/evenements/nouveau");
		},
	);
});
