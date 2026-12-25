import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { comparer } from "../src/doublons.ts";
import type { Identite } from "../src/doublons.ts";
import { exemple, jour } from "../src/modele.ts";
import { carton, creer, evenement, organisateur, proprietaire } from "./outils.ts";
import type { Champs, Navigateur } from "./outils.ts";

const NEUF = "/evenements/nouveau",
	MARIAGE = {
		titre: "Jean & Pauline",
		lieu: "Palais des Congrès",
		adresse: "Yaoundé",
		heure: "15:00",
		contact: "",
	};
const essayer = (n: Navigateur, champs: Champs = {}) =>
	n.envoyer(NEUF, carton({ ...MARIAGE, ...champs }));
const combien = async () =>
	env.DB.prepare(
		"SELECT (SELECT COUNT(*) FROM evenements) * 1000 + (SELECT COUNT(*) FROM commandes) n",
	).first<number>("n");
const identite = (x: Partial<Identite>): Identite => ({
	...exemple({ titre: "", lieu: "" }),
	phrase: "",
	surtitre: "",
	...MARIAGE,
	...x,
});
const refuse = (x: Partial<Identite>, memeCompte = false, base: Partial<Identite> = {}) =>
	comparer(identite(x), identite(base), memeCompte)?.refus ?? false;

describe("reconnaître le même événement", () => {
	it.each<[string, Partial<Identite>]>([
		["une copie exacte", {}],
		["l'ordre des noms", { titre: "Pauline et Jean" }],
		["les accents et les majuscules", { titre: "JEAN & PAULÏNE" }],
		["une faute", { titre: "Jean & Paulline" }],
		["des noms de famille en plus", { titre: "Jean Mballa et Pauline Ngo" }],
		["des mots autour", { titre: "Mariage de Jean et Pauline (suite 2)" }],
		["des lettres espacées", { titre: "J e a n & P a u l i n e" }],
		["des chiffres à la place des lettres", { titre: "Jean & Paul1ne" }],
		["les noms cachés dans la phrase", { titre: "Notre mariage", phrase: "Pauline et Jean" }],
		["une autre heure", { heure: "19:00" }],
		["le lieu dans l'adresse", { lieu: "Yaoundé", adresse: "Palais des Congres, Tsinga" }],
		["un lieu vague à la même heure", { lieu: "Yaoundé", adresse: "" }],
	])("malgré %s", (_nom, x) => {
		expect(refuse(x)).toBe(true);
	});
	it("au même contact, même si le lieu change", () => {
		const contact = "Rose, 6 77 12 34 56";
		expect(
			refuse({ lieu: "Chez Rose", adresse: "", heure: "18:00", contact: "+237677123456" }, false, {
				contact,
			}),
		).toBe(true);
	});
	it("dans le même compte, même si le lieu, l'heure ou les noms changent", () => {
		expect(refuse({ lieu: "Mairie", adresse: "", heure: "10:00" }, true)).toBe(true);
		expect(refuse({ titre: "Famille Ngo" }, true)).toBe(true);
	});
	it.each<[string, Partial<Identite>]>([
		["d'autres noms", { titre: "Aïcha & Samuel" }],
		["un seul prénom en commun", { titre: "Jean & Marie" }],
		[
			"les mêmes prénoms dans un autre lieu, à une autre heure",
			{
				lieu: "Hôtel La Falaise",
				adresse: "Douala",
				heure: "18:00",
			},
		],
	])("mais laisse passer %s", (_nom, x) => {
		expect(refuse(x)).toBe(false);
	});
	it("laisse passer deux fêtes d'un même prénom chez soi", () => {
		const fete = { titre: "Anniversaire de Junior", lieu: "À la maison", adresse: "Douala" };
		expect(refuse(fete, false, fete)).toBe(false);
	});
	it("laisse un organisateur préparer deux fêtes le même jour", () => {
		expect(refuse({ titre: "Baptême de Noé", lieu: "Salle Zen", adresse: "" }, true)).toBe(false);
		expect(refuse({ titre: "Aïcha & Samuel", heure: "19:00" }, true)).toBe(false);
	});
});

describe("refuser le deuxième carton", () => {
	it("dans le même compte, et mène au premier", async () => {
		const n = await organisateur(),
			code = await creer(n, MARIAGE, false, "decouverte"),
			avant = await combien();
		const r = await essayer(n, { titre: "Pauline et Jean", heure: "20:00" });
		expect(r.status).toBe(409);
		const page = await r.text();
		expect(page).toContain("Vous avez déjà un carton pour cet événement");
		expect(page).toContain(`href="/evenements/${code}/forfait"`);
		// La saisie n'est pas perdue.
		expect(page).toContain('value="Pauline et Jean"');
		expect(await combien()).toBe(avant);
	});
	it("dans un autre compte, sans rien dire du premier", async () => {
		const n = await organisateur(),
			date = jour(41),
			code = await creer(n, { ...MARIAGE, date, titre: "Jean & Pauline Zambou" }, false),
			avant = await combien();
		const malin = await organisateur(),
			r = await essayer(malin, { date });
		expect(r.status).toBe(409);
		const page = await r.text();
		expect(page).toContain("Un carton existe déjà pour cet événement");
		expect(page).toContain("auxiliaire");
		for (const secret of [code, "Zambou", n.email]) {
			expect(page, secret).not.toContain(secret);
		}
		expect(await combien()).toBe(avant);
	});
	it("même avec deux envois au même instant", async () => {
		const [a, b] = await Promise.all([organisateur(), organisateur()]),
			date = jour(42);
		const r = await Promise.all([essayer(a, { date }), essayer(b, { date }), essayer(a, { date })]);
		expect(r.map((x) => x.status).toSorted((x, y) => x - y)).toEqual([303, 409, 409]);
		expect(
			await env.DB.prepare("SELECT COUNT(*) n FROM evenements WHERE date = ?")
				.bind(date)
				.first<number>("n"),
		).toBe(1);
	});
	it("quand on crée un faux carton puis qu'on le modifie", async () => {
		const date = jour(43),
			n = await organisateur();
		await creer(n, { ...MARIAGE, date }, false);
		const malin = await organisateur(),
			code = await creer(malin, { titre: "Essai", lieu: "Ici", date }, false, "decouverte"),
			url = `/evenements/${code}/modifier`;
		expect((await malin.envoyer(url, carton({ ...MARIAGE, date }))).status).toBe(409);
		expect((await evenement(code)).titre).toBe("Essai");
		// Les autres changements restent permis.
		expect((await malin.envoyer(url, carton({ titre: "Essai 2", lieu: "Ici", date }))).status).toBe(
			303,
		);
	});
	it("sans bloquer les cartons déjà créés, ni un événement supprimé", async () => {
		const date = jour(44),
			n = await organisateur(),
			code = await creer(n, { ...MARIAGE, date }, false, "decouverte"),
			double = await creer(n, { titre: "Autre", lieu: "Ailleurs", heure: "09:00", date }, false);
		await env.DB.prepare("UPDATE evenements SET titre = ?, lieu = ? WHERE code = ?")
			.bind(MARIAGE.titre, MARIAGE.lieu, double)
			.run();
		const suite = { ...MARIAGE, date, titre: "Jean & Pauline Ngo", phrase: "À bientôt" };
		expect((await n.envoyer(`/evenements/${double}/modifier`, carton(suite))).status).toBe(303);
		for (const x of [code, double]) {
			await n.envoyer(`/evenements/${x}/supprimer`);
		}
		expect((await essayer(n, { date })).status).toBe(303);
	});
});

describe("l'administration", () => {
	it("voit l'essai, l'autorise pour ce compte seulement, et peut revenir dessus", async () => {
		const p = await proprietaire(),
			date = jour(45),
			n = await organisateur();
		await creer(n, { ...MARIAGE, date }, false);
		const homonyme = await organisateur();
		await essayer(homonyme, { date });
		await essayer(homonyme, { date });
		const page = await p.lire("/admin/doublons");
		expect(page).toContain(homonyme.email);
		expect(page).toContain("2 essais");
		const id = await env.DB.prepare("SELECT id FROM doublons WHERE date = ?")
			.bind(date)
			.first<number>("id");
		expect((await homonyme.envoyer(`/admin/doublons/${id}`, { statut: "autorise" })).status).toBe(
			404,
		);
		expect((await essayer(homonyme, { date })).status).toBe(409);
		await p.envoyer(`/admin/doublons/${id}`, { statut: "autorise" });
		expect((await essayer(await organisateur(), { date })).status).toBe(409);
		expect((await essayer(homonyme, { date })).status).toBe(303);
		// L'accord vaut pour un carton, pas pour dix.
		expect((await essayer(homonyme, { date })).status).toBe(409);
		expect(await p.lire("/admin/doublons?filtre=autorises")).toContain("Autorisé");
	});
	it("voit ce qui se ressemble sans certitude, sans bloquer le client", async () => {
		const p = await proprietaire(),
			date = jour(46);
		await creer(await organisateur(), { ...MARIAGE, date }, false);
		const n = await organisateur();
		expect((await essayer(n, { date, titre: "Familles Ngo et Biya" })).status).toBe(303);
		const page = await p.lire("/admin/doublons");
		expect(page).toContain("Créé, mais il ressemble à un autre");
		expect(page).toContain(n.email);
	});
});
