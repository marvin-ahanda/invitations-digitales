import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { lireRepertoire } from "../public/js/repertoire.js";
import { lireContacts } from "../src/saisie.ts";
import { accorder, creer, organisateur } from "./outils.ts";
import type { Navigateur } from "./outils.ts";

const choisir = (n: Navigateur, code: string, contacts: unknown) =>
	n.envoyer(`/evenements/${code}/invites/contacts`, { contacts: JSON.stringify(contacts) });
const liste = async (code: string) =>
	(
		await env.DB.prepare(
			"SELECT nom, telephone, places FROM invites WHERE evenement_id = (SELECT id FROM evenements WHERE code = ?) ORDER BY id",
		)
			.bind(code)
			.all<{ nom: string; telephone: string; places: number }>()
	).results;

describe("lire un répertoire", () => {
	it("lit un fichier d'iPhone, le mobile d'abord", () => {
		const vcf = [
			"BEGIN:VCARD",
			"VERSION:3.0",
			"N:Ndiaye;Rose;;;",
			"FN:Rose  Ndiaye",
			"item1.TEL;type=HOME;type=VOICE:+237 222 11 22 33",
			"TEL;type=CELL;type=VOICE;type=pref:+237 677-00-00-01",
			"TEL;type=WORK:677 00 00 01",
			"PHOTO;ENCODING=b;TYPE=JPEG:/9j/4AAQSk:FN",
			" ABCDEF",
			"END:VCARD",
			"BEGIN:VCARD",
			"VERSION:3.0",
			String.raw`N:Mballa\, fils;Paul;;;`,
			"END:VCARD",
			"BEGIN:VCARD",
			"TEL:699000000",
			"END:VCARD",
		].join("\r\n");
		expect(lireRepertoire(vcf)).toEqual([
			{ nom: "Paul Mballa, fils", tels: [] },
			{ nom: "Rose Ndiaye", tels: ["+237 677-00-00-01", "+237 222 11 22 33"] },
		]);
	});
	it("lit un fichier d'Android ancien, accents encodés et ligne coupée", () => {
		const vcf =
			"BEGIN:VCARD\nVERSION:2.1\nFN;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:=41=C3=AF=\n=63=68=61 Et=C3=B4\nTEL;CELL:677000002\nEND:VCARD\n";
		expect(lireRepertoire(vcf)).toEqual([{ nom: "Aïcha Etô", tels: ["677000002"] }]);
	});
	it("lit les CSV de Google et d'Outlook", () => {
		expect(
			lireRepertoire(
				'First Name,Middle Name,Last Name,Notes,Phone 1 - Label,Phone 1 - Value\r\nJoseph,,Eto,"dit ""Jo"",\r\nami",Mobile,+237 677000003 ::: 699000003\r\n,,,,,677\r\n',
			),
		).toEqual([{ nom: "Joseph Eto", tels: ["+237 677000003", "699000003"] }]);
		expect(
			lireRepertoire(
				"\uFEFFPrénom;Nom;Téléphone (bureau);Tél. mobile\nMarie;Essomba;222000000;677000004",
			),
		).toEqual([{ nom: "Marie Essomba", tels: ["677000004", "222000000"] }]);
		expect(lireRepertoire("n'importe quoi")).toEqual([]);
	});
	it("enlève les doubles et range par nom", () => {
		const c = (nom: string) => `BEGIN:VCARD\nFN:${nom}\nTEL:677000001\nEND:VCARD\n`;
		expect(lireRepertoire(c("Zoé") + c("Élise") + c("Zoé")).map((x) => x.nom)).toEqual([
			"Élise",
			"Zoé",
		]);
	});
	it("ne croit pas ce que le navigateur envoie", () => {
		expect(lireContacts("{", "237")).toEqual([]);
		expect(lireContacts('{"a":1}', "237")).toEqual([]);
		expect(lireContacts('[null,[1,2],["",""],["Rose",{}]]', "237").map((i) => i.nom)).toEqual([
			"Rose",
		]);
		// Un numéro illisible ne fait pas perdre l'invité.
		expect(lireContacts('[["Paul","12"]]', "237")).toMatchObject([{ nom: "Paul", telephone: "" }]);
	});
});

describe("inviter ses contacts", () => {
	it("ajoute les contacts choisis, sans doublon", async () => {
		const n = await organisateur(),
			code = await creer(n);
		expect(await n.lire(`/evenements/${code}`)).toContain("Mes contacts");
		expect(await n.lire(`/evenements/${code}/invites/contacts`)).toContain("Ouvrir mon répertoire");
		await choisir(n, code, [["Rose", "677000001"]]);
		const r = await choisir(n, code, [
			["Rose", "+237 677 00 00 01"],
			["Paul", "699 00 00 02"],
			["Marie", ""],
		]);
		expect(r.status).toBe(303);
		expect(await n.lire(`/evenements/${code}`)).toContain(
			"2 invités ajoutés. 1 doublon laissé de côté.",
		);
		expect(await liste(code)).toMatchObject([
			{ nom: "Rose", places: 1 },
			{ nom: "Paul", places: 1 },
			{ nom: "Marie", telephone: "" },
		]);
	});
	it("garde la sélection quand le forfait est trop petit", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await accorder(code, "essentiel");
		const r = await choisir(
			n,
			code,
			Array.from({ length: 81 }, (_, i) => [`Invité ${i}`, `6770001${String(i).padStart(2, "0")}`]),
		);
		expect(r.status).toBe(422);
		const page = await r.text();
		expect(page).toContain("Invité 80");
		expect(page).toContain("Premium");
		expect(await liste(code)).toHaveLength(0);
	});
	it("est réservé aux forfaits avec une liste, et à ceux qui gèrent le carton", async () => {
		const n = await organisateur(),
			code = await creer(n);
		expect((await choisir(await organisateur(), code, [["Rose", ""]])).status).toBe(404);
		await accorder(code, "decouverte");
		expect((await choisir(n, code, [["Rose", ""]])).status).not.toBe(200);
		expect(await liste(code)).toHaveLength(0);
	});
	it("demande au moins un contact", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await choisir(n, code, []);
		expect(await n.lire(`/evenements/${code}/invites/contacts`)).toContain(
			"Choisissez au moins un contact",
		);
	});
});
