import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { accorder, creer, evenement, inviter, Navigateur, organisateur } from "./outils.ts";

interface Plan {
	visibles: number;
	tables: Array<[id: number, nom: string, places: number, reservee: number]>;
	invites: Array<
		[
			id: number,
			nom: string,
			places: number,
			reponse: string,
			presents: number,
			table: number | null,
		]
	>;
}
const lire = async (n: Navigateur, code: string) =>
	JSON.parse(
		/id="plan">([\s\S]*?)<\/script>/.exec(await n.lire(`/evenements/${code}/tables`))![1],
	) as Plan;
const agir = (n: Navigateur, code: string, action: string, champs: Record<string, string> = {}) =>
	n.envoyer(`/evenements/${code}/tables/${action}`, champs);
const plan = async (r: Promise<Response>) => (await r).json<Plan>();
const placer = (n: Navigateur, code: string, ...choix: Array<[number, number]>) =>
	plan(agir(n, code, "placer", { choix: JSON.stringify(choix) }));

describe("plan de table", () => {
	it("crée des tables à la suite, sans deux fois le même nom", async () => {
		const n = await organisateur(),
			code = await creer(n);
		let p = await plan(agir(n, code, "ajouter", { nom: "Table", places: "8", nombre: "3" }));
		expect(p.tables.map((t) => t.slice(1))).toEqual([
			["Table 1", 8, 0],
			["Table 2", 8, 0],
			["Table 3", 8, 0],
		]);
		await agir(n, code, "ajouter", { nom: "table", places: "10", nombre: "2" });
		p = await plan(
			agir(n, code, "ajouter", { nom: "Table d'honneur", places: "6", nombre: "1", reservee: "1" }),
		);
		expect(p.tables.map((t) => t[1])).toEqual([
			"Table 1",
			"Table 2",
			"Table 3",
			"table 4",
			"table 5",
			"Table d'honneur",
		]);
		expect(p.tables[5][3]).toBe(1);
	});
	it("refuse un nom vide, trop de places ou trop de tables", async () => {
		const n = await organisateur(),
			code = await creer(n);
		const fautes: Array<Record<string, string>> = [
			{ nom: " ", places: "8" },
			{ nom: "A", places: "0" },
			{ nom: "A", places: "61" },
			{ nom: "A", places: "8", nombre: "151" },
			{ nom: "A", places: "8", nombre: "-1" },
		];
		for (const f of fautes) {
			expect((await agir(n, code, "ajouter", f)).status, JSON.stringify(f)).toBe(422);
		}
		expect((await agir(n, code, "placer", { choix: "{" })).status).toBe(422);
		expect((await agir(n, code, "placer", { choix: "[]" })).status).toBe(422);
		expect((await agir(n, code, "exploser")).status).toBe(422);
	});
	it("place, déplace et retire des invités", async () => {
		const n = await organisateur(),
			code = await creer(n),
			[a, b] = await inviter(n, code, "Rose;;3\nPaul");
		const [[t1], [t2]] = (
			await plan(agir(n, code, "ajouter", { nom: "Table", places: "8", nombre: "2" }))
		).tables;
		let p = await placer(n, code, [a.id, t1], [b.id, t2]);
		expect(p.invites.map((i) => [i[1], i[2], i[5]])).toEqual([
			["Paul", 1, t2],
			["Rose", 3, t1],
		]);
		expect(await n.lire(`/evenements/${code}`)).toContain("Table 1, 3 places");
		p = await placer(n, code, [a.id, 0]);
		expect(p.invites[1][5]).toBeNull();
		expect(await lire(n, code)).toEqual(p);
	});
	it("renomme et supprime une table avec ses invités", async () => {
		const n = await organisateur(),
			code = await creer(n),
			[a] = await inviter(n, code, "Rose");
		const [[t1], [t2]] = (
			await plan(agir(n, code, "ajouter", { nom: "Table", places: "8", nombre: "2" }))
		).tables;
		await placer(n, code, [a.id, t1]);
		expect(
			(await agir(n, code, "changer", { id: String(t1), nom: "TABLE 2", places: "8" })).status,
		).toBe(422);
		let p = await plan(agir(n, code, "changer", { id: String(t1), nom: "Bamoun", places: "12" }));
		expect(p.tables[0]).toEqual([t1, "Bamoun", 12, 0]);
		expect(p.invites[0][5]).toBe(t1);
		p = await plan(agir(n, code, "supprimer", { id: String(t1) }));
		expect(p.tables.map((t) => t[0])).toEqual([t2]);
		expect(p.invites[0][5]).toBeNull();
	});
	it("reprend les tables écrites chez les invités", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await inviter(n, code, "Rose;;2;Table 4\nPaul;;1;table 4\nMarie;;1;<b>Famille</b>");
		const p = await lire(n, code);
		expect(p.tables.map((t) => [t[1].toLowerCase(), t[2]])).toEqual(
			expect.arrayContaining([
				["<b>famille</b>", 10],
				["table 4", 10],
			]),
		);
		expect(p.tables).toHaveLength(2);
		expect(p.invites.every((i) => i[5])).toBe(true);
		expect(await n.lire(`/evenements/${code}/tables`)).not.toContain("<b>Famille");
	});
	it("montre sa table à l'invité présent, sauf avis contraire", async () => {
		const n = await organisateur(),
			code = await creer(n),
			[i] = await inviter(n, code, "Rose;;1;Table 4"),
			r = new Navigateur(),
			lien = `/i/${code}/${i.jeton}`;
		expect(await r.lire(`${lien}?vu`)).not.toContain("Table 4");
		await r.envoyer(lien, { reponse: "oui", presents: "1" });
		expect(await r.lire(`${lien}?vu`)).toContain("Table 4");
		expect((await plan(agir(n, code, "montrer", { oui: "0" }))).visibles).toBe(0);
		expect(await r.lire(`${lien}?vu`)).not.toContain("Table 4");
	});
	it("tient 1 000 invités", async () => {
		const n = await organisateur(),
			code = await creer(n),
			{ id } = await evenement(code);
		await env.DB.prepare(
			`WITH RECURSIVE x(k) AS (SELECT 1 UNION ALL SELECT k + 1 FROM x WHERE k < 1000)
			INSERT INTO invites (evenement_id, jeton, nom, telephone, places, numero_table, cherche, cle_nom, cle_tel)
			SELECT ?, 'gros' || ? || k, 'Invité ' || k, '', 1, '', '', 'i' || k, '' FROM x`,
		)
			.bind(id, code)
			.run();
		const { tables } = await plan(
			agir(n, code, "ajouter", { nom: "Table", places: "10", nombre: "100" }),
		);
		const tous = (await lire(n, code)).invites;
		const p = await placer(
			n,
			code,
			...tous.map((i, k) => [i[0], tables[Math.floor(k / 10)][0]] as [number, number]),
		);
		expect(p.invites).toHaveLength(1000);
		expect(p.invites.every((i) => i[5])).toBe(true);
	});
	it("n'ouvre rien aux autres ni aux forfaits plus petits", async () => {
		const n = await organisateur(),
			autre = await organisateur(),
			code = await creer(n),
			sien = await creer(autre),
			[a] = await inviter(n, code, "Rose");
		expect((await autre.aller(`/evenements/${code}/tables`)).status).toBe(404);
		expect((await agir(autre, code, "ajouter", { nom: "A", places: "8" })).status).toBe(404);
		// Ni l'invité d'un autre carton, ni sa table.
		const [[t]] = (await plan(agir(autre, sien, "ajouter", { nom: "A", places: "8" }))).tables;
		await agir(autre, sien, "placer", { choix: JSON.stringify([[a.id, t]]) });
		await agir(autre, sien, "supprimer", { id: String(t) });
		expect((await placer(n, code, [a.id, t])).invites[0][5]).toBeNull();
		const petit = await creer(n, { titre: "Fête de Zoé" });
		await accorder(petit, "essentiel");
		const r = await n.aller(`/evenements/${petit}/tables`);
		expect(r.headers.get("Location")).toBe(`/evenements/${petit}/forfait`);
		expect((await agir(n, petit, "ajouter", { nom: "A", places: "8" })).status).toBe(303);
	});
});
