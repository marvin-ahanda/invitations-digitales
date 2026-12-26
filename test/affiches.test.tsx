import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { CHASSES } from "../src/affiches/chasses.ts";
import { Affiche, DESSINS } from "../src/affiches/index.tsx";
import { NOM_TRACE } from "../src/affiches/pieces.tsx";
import { mesure } from "../src/affiches/texte.ts";
import type { Police } from "../src/affiches/texte.ts";
import type { Evenement } from "../src/modele.ts";
import { AFFICHES } from "../src/themes.ts";
import { ANCIENS, montrer, vider } from "./anciens.ts";
import { creer, inviter, Navigateur, organisateur } from "./outils.ts";

const cles = Object.keys(AFFICHES);
const dessiner = (cle: string, e: Evenement, plus: { invite?: string; photo?: string } = {}) =>
	(<Affiche e={e} cle={cle} {...plus} />).toString();
const fichiers = new Set(
	Object.keys(
		import.meta.glob(["../public/affiches/*", "../public/bandes/*", "../public/polices/*"]),
	).map((f) => f.replace("../public", "")),
);
/** Le texte lu sur le carton : les lignes coupées et les capitales de l'affiche ne comptent pas. */
const lisible = (svg: string) =>
	Array.from(svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g), (m) => m[1])
		.join(" ")
		.replaceAll("&amp;", "&")
		.replaceAll("&#39;", "'")
		.replaceAll(/\s+/g, " ")
		.toLowerCase();

type Matrice = [a: number, b: number, c: number, d: number, e: number, f: number];
const fois = ([a, b, c, d, e, f]: Matrice, [g, h, i, j, k, l]: Matrice): Matrice => [
	a * g + c * h,
	b * g + d * h,
	a * i + c * j,
	b * i + d * j,
	a * k + c * l + e,
	b * k + d * l + f,
];
/** « translate(10 20) rotate(-5 540 300) scale(1.2) » en une matrice. */
function matrice(transform = ""): Matrice {
	let m: Matrice = [1, 0, 0, 1, 0, 0];
	for (const [, nom, valeurs] of transform.matchAll(/(\w+)\(([^)]*)\)/g)) {
		const [x, y, z] = valeurs.split(/[ ,]+/).map(Number);
		if (nom === "translate") {
			m = fois(m, [1, 0, 0, 1, x, y || 0]);
		} else if (nom === "scale") {
			m = fois(m, [x, 0, 0, y || x, 0, 0]);
		} else {
			expect(nom).toBe("rotate");
			const t = (x * Math.PI) / 180,
				tour: Matrice = [Math.cos(t), Math.sin(t), -Math.sin(t), Math.cos(t), 0, 0];
			m = fois(fois(fois(m, [1, 0, 0, 1, y || 0, z || 0]), tour), [
				1,
				0,
				0,
				1,
				-(y || 0),
				-(z || 0),
			]);
		}
	}
	return m;
}
/** Chaque ligne de texte avec ses bords sur le carton, une fois ses groupes déplacés, tournés et réduits. */
function lignes(svg: string) {
	const trouvees: Array<{ texte: string; x: Array<number>; y: Array<number> }> = [];
	const groupes: Array<Matrice> = [matrice()];
	const lire = (balise: string, x: string) => new RegExp(` ${x}="([^"]*)"`).exec(balise)?.[1];
	for (const [balise, nom, attributs, contenu] of svg.matchAll(
		/<(g|\/g|text)\b([^>]*)>(?:([^<]*)<\/text>)?/g,
	)) {
		if (nom === "/g") {
			groupes.pop();
			continue;
		}
		if (nom === "text" && contenu === undefined) {
			continue; // Un texte en rond, dans un cachet.
		}
		const m = fois(groupes.at(-1)!, matrice(lire(balise, "transform")));
		if (nom === "g") {
			groupes.push(m);
			continue;
		}
		const police = [lire(attributs, "font-family"), lire(attributs, "font-weight")]
				.filter(Boolean)
				.join("-"),
			texte = contenu.replaceAll("&amp;", "&").replaceAll("&#39;", "'").replaceAll("&quot;", '"'),
			corps = Number(lire(attributs, "font-size")),
			espace = Number(lire(attributs, "letter-spacing") ?? 0),
			base = Number(lire(attributs, "y"));
		expect(Object.keys(CHASSES)).toContain(police);
		const large = mesure(texte, police as Police, corps, espace),
			part = { middle: 0.5, end: 1 }[lire(attributs, "text-anchor") ?? ""] ?? 0,
			gauche = Number(lire(attributs, "x")) - (large + espace) * part;
		const coins = [gauche, gauche + large].flatMap((x) =>
			[base, base - corps * 0.7].map((y) => [
				m[0] * x + m[2] * y + m[4],
				m[1] * x + m[3] * y + m[5],
			]),
		);
		trouvees.push({ texte, x: coins.map(([x]) => x), y: coins.map(([, y]) => y) });
	}
	return trouvees;
}

const LONGS: Partial<Evenement> = {
	titre: "Marie-Christelle Ngo Nlend & Jean-Baptiste Etoundi Mbarga",
	surtitre: "Les familles Ngo Nlend, Etoundi Mbarga, Tchokonthe et Nguemkam ont l'honneur",
	phrase:
		"de vous inviter chaleureusement à la grande célébration de leur union, suivie d'une soirée en musique avec tous leurs proches",
	date: "2027-09-29",
	heure: "14:45",
	lieu: "Complexe hôtelier et résidentiel des Hauteurs de Mbankomo, route de Douala, Yaoundé",
	tenue: "Pagnes traditionnels des quatre aires culturelles du Cameroun",
	couleurs: "ivoire,or,bordeaux,sauge",
	age: 100,
	programme: JSON.stringify(
		Array.from({ length: 9 }, (_, n) => ({
			heure: `${10 + n}:45`,
			titre: "Bénédiction nuptiale et photos avec les familles",
			lieu: "",
		})),
	),
};

describe("affiches", () => {
	it("ont chacune leur dessin et leurs images", () => {
		expect(cles).toHaveLength(11);
		expect(Object.keys(DESSINS).toSorted()).toEqual(cles.toSorted());
		for (const cle of cles) {
			for (const f of [
				`/affiches/${AFFICHES[cle].motif}.webp`,
				...Array.from(
					dessiner(cle, montrer(ANCIENS[cle])).matchAll(/href="(\/[^"]+)"/g),
					(m) => m[1],
				),
			]) {
				expect([...fichiers], cle).toContain(f);
			}
		}
	});
	it("ont toutes leurs polices sur le site", () => {
		const styles = import.meta.glob<string>("../public/carte.css", {
			query: "?raw",
			import: "default",
			eager: true,
		})["../public/carte.css"];
		for (const police of Object.keys(CHASSES)) {
			const famille = police.replace(/-\d+$/, "");
			expect(styles, police).toMatch(new RegExp(`font-family: "?${famille}"?;`));
		}
		for (const [, f] of styles.matchAll(/url\("?(\/polices\/[^")]+)/g)) {
			expect([...fichiers]).toContain(f);
		}
	});
	it.each(cles)("%s : dit tout de l'événement, avec la marque du site", (cle) => {
		const e = montrer(ANCIENS[cle]),
			svg = dessiner(cle, e),
			texte = lisible(svg);
		const annee = e.date.slice(0, 4);
		for (const x of [annee, e.tenue, e.lieu.split(",")[0]]) {
			expect(texte, x).toContain(x.toLowerCase());
		}
		// Le prénom est écrit, ou le nom entier quand il n'y en a qu'un.
		for (const nom of e.titre.replace(/^Baptême de /, "").split(" & ")) {
			expect(texte).toContain(nom.split(" ").at(-1)!.toLowerCase());
		}
		for (const { titre } of JSON.parse(e.programme) as Array<{ titre: string }>) {
			expect(texte).toContain(titre.toLowerCase());
		}
		expect(svg).toContain(NOM_TRACE.trace);
		// Les couleurs du thème, en pastilles.
		expect(svg.match(/<circle/g)!.length).toBeGreaterThanOrEqual(e.couleurs.split(",").length);
	});
	it("portent le nom du site, même s'il change", () => {
		expect(NOM_TRACE.nom).toBe(env.NOM_SITE);
	});
	it.each(cles)("%s : aucun texte ne sort du carton, même très long ou absent", (cle) => {
		const neuf = vider(ANCIENS[cle]);
		for (const e of [
			montrer(ANCIENS[cle]),
			{ ...neuf, ...LONGS },
			{ ...neuf, titre: "Awa", lieu: "Buea", surtitre: "", phrase: "", tenue: "", programme: "[]" },
		]) {
			for (const invite of ["", "Sa Majesté Emmanuel-Christian Abdoulaye Nguemkam et son épouse"]) {
				const lues = lignes(dessiner(cle, e, { invite }));
				expect(lues.length).toBeGreaterThan(3);
				for (const l of lues) {
					if (cle === "chiffres" && /^\d+$/.test(l.texte)) {
						continue; // Le jour, immense, est coupé par le bord comme sur l'affiche d'origine.
					}
					expect(Math.min(...l.x), l.texte).toBeGreaterThanOrEqual(0);
					expect(Math.max(...l.x), l.texte).toBeLessThanOrEqual(1080);
					expect(Math.min(...l.y), l.texte).toBeGreaterThanOrEqual(0);
					expect(Math.max(...l.y), l.texte).toBeLessThanOrEqual(1920);
				}
			}
		}
	});
	it.each(cles)("%s : montre une silhouette, puis la photo du client à sa place", (cle) => {
		const e = vider(ANCIENS[cle]),
			sans = dessiner(cle, e),
			avec = dessiner(cle, e, { photo: "/i/abc/photo.webp?v=1" });
		expect(sans).toContain('class="personne"');
		expect(avec.match(/class="personne"/g)).toHaveLength(1);
		expect(avec).toContain('<image class="personne" href="/i/abc/photo.webp?v=1"');
	});
	it("n'exécutent pas le code glissé dans un texte", () => {
		const piege = '"><script>alert(1)</script>';
		for (const cle of cles) {
			const svg = dessiner(
				cle,
				{ ...montrer(ANCIENS[cle]), titre: piege, lieu: piege, phrase: piege, tenue: piege },
				{ invite: piege },
			);
			expect(svg, cle).not.toContain("<script");
		}
	});
});

describe("affiches chez l'invité", () => {
	it("gardent leurs textes à leur place : la suite de la page n'emploie pas les mêmes noms", async () => {
		const n = new Navigateur(),
			noms = (css: string) => new Set(css.match(/\.[a-z][a-z-]*(?=[^{}]*\{)/g)),
			page = new Set([...noms(await n.lire("/carton.css")), ...noms(await n.lire("/style.css"))]);
		// Les textes d'un carton créé avec un ancien décor : src/vues/carte.tsx.
		for (const nom of "surtitre titre occasion phrase quand lieu pour filigrane".split(" ")) {
			expect(page.has(`.${nom}`), nom).toBe(false);
		}
	});
	it("s'ouvrent avec son nom, et donnent le programme entier sous le carton", async () => {
		const n = await organisateur(),
			code = await creer(n, {
				modele: "affiche-adieu",
				type: "hommage",
				titre: "Papa Antoine",
				"etape_heure[]": ["09:00"],
				"etape_titre[]": ["Messe de requiem"],
				"etape_lieu[]": [""],
			}),
			[i] = await inviter(n, code, "Awa Mballa");
		const page = await new Navigateur().lire(`/i/${code}/${i.jeton}`);
		expect(page).toContain('class="carte affiche"');
		expect(page).toContain("Messe de requiem");
		expect(page).toContain("sobre");
	});
	it("remplacent l'aperçu WhatsApp tant qu'il n'est pas dessiné", async () => {
		const n = await organisateur(),
			code = await creer(n, { modele: "affiche-coeurs" }),
			r = await new Navigateur().aller(`/i/${code}/apercu.jpg`);
		expect([...fichiers]).toContain(r.headers.get("Location"));
	});
});
