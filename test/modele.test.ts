import { describe, expect, it } from "vite-plus/test";
import {
	dateLongue,
	exemple,
	FUSEAUX,
	heureLongue,
	instant,
	jeton,
	jour,
	numeroWhatsapp,
	reponsesOuvertes,
} from "../src/modele.ts";
import { lireListe } from "../src/saisie.ts";
import { DECORS, tailleTitre, THEMES } from "../src/themes.ts";

describe("dates", () => {
	it("convertit l'heure locale de chaque fuseau", () => {
		expect(new Date(instant("2027-02-21", "15:00", "Africa/Douala")).toISOString()).toBe(
			"2027-02-21T14:00:00.000Z",
		);
		expect(new Date(instant("2027-02-21", "15:00", "America/Toronto")).toISOString()).toBe(
			"2027-02-21T20:00:00.000Z",
		);
	});
	it("suit l'heure d'été", () => {
		expect(new Date(instant("2027-01-10", "12:00", "Europe/Paris")).toISOString()).toBe(
			"2027-01-10T11:00:00.000Z",
		);
		expect(new Date(instant("2027-07-10", "12:00", "Europe/Paris")).toISOString()).toBe(
			"2027-07-10T10:00:00.000Z",
		);
		// Nuit du changement d'heure, le 28 mars 2027.
		expect(new Date(instant("2027-03-28", "04:00", "Europe/Paris")).toISOString()).toBe(
			"2027-03-28T02:00:00.000Z",
		);
		expect(new Date(instant("2027-03-28", "01:00", "Europe/Paris")).toISOString()).toBe(
			"2027-03-28T00:00:00.000Z",
		);
	});
	it("connaît tous les fuseaux proposés", () => {
		for (const f of Object.keys(FUSEAUX)) {
			expect(instant("2027-02-21", "15:00", f)).toBeGreaterThan(0);
		}
	});
	it("écrit les dates et les heures en français", () => {
		expect(dateLongue("2027-05-01")).toBe("samedi 1er mai 2027");
		expect(dateLongue("2027-02-21")).toBe("dimanche 21 février 2027");
		expect(heureLongue("09:00")).toBe("9 h");
		expect(heureLongue("16:30")).toBe("16 h 30");
	});
	it("ferme les réponses à la date limite, ou au début de l'événement", () => {
		expect(reponsesOuvertes(exemple({ date: jour(2) }))).toBe(true);
		expect(reponsesOuvertes(exemple({ date: jour(-1) }))).toBe(false);
		expect(reponsesOuvertes(exemple({ date: jour(9), limite_reponse: jour(-1) }))).toBe(false);
		expect(reponsesOuvertes(exemple({ date: jour(9), limite_reponse: jour(0) }))).toBe(true);
	});
});

describe("numéros WhatsApp", () => {
	it.each([
		["677 00 00 00", "237", "237677000000"],
		["+33 6 12 34 56 78", "237", "33612345678"],
		["0033612345678", "237", "33612345678"],
		["237677000000", "237", "237677000000"],
		["06 12 34 56 78", "33", "33612345678"],
		// En Côte d'Ivoire, le 0 initial fait partie du numéro international.
		["07 07 07 07 07", "225", "2250707070707"],
		["", "237", ""],
	])("%s avec l'indicatif %s donne %s", (telephone, indicatif, attendu) => {
		expect(numeroWhatsapp(telephone, indicatif)).toBe(attendu);
	});
});

describe("import d'une liste", () => {
	it("accepte Excel, les points-virgules et les virgules", () => {
		const attendu = {
			nom: "Awa Diallo",
			telephone: "677000000",
			places: 2,
			numero_table: "T1",
			cherche: "awa diallo 677000000 t1",
			cle_nom: "awa diallo",
			cle_tel: "237677000000",
		};
		for (const sep of ["\t", ";", ","]) {
			expect(lireListe(["Awa Diallo", "677000000", "2", "T1"].join(sep), "237").invites).toEqual([
				attendu,
			]);
		}
	});
	it("saute l'en-tête et les lignes vides", () => {
		const { invites, erreurs } = lireListe("Nom;Téléphone\r\n\r\nAwa\r\n;;;\r\nPaul;;3\r\n", "237");
		expect(invites.map((i) => [i.nom, i.places])).toEqual([
			["Awa", 1],
			["Paul", 3],
		]);
		expect(erreurs).toEqual([]);
	});
	it("désigne la ligne fautive", () => {
		const { erreurs } = lireListe("Awa;12\nPaul;;0\n;677000000\nJean;;2,5", "237");
		expect(erreurs).toHaveLength(4);
		expect(erreurs[0]).toMatch(/^Ligne 1 : /);
		expect(erreurs[3]).toMatch(/^Ligne 4 : /);
	});
	it("refuse une liste vide", () => {
		expect(lireListe(" \n ", "237").erreurs).toHaveLength(1);
	});
});

describe("jetons", () => {
	it("sont longs, distincts et sans caractère ambigu", () => {
		const l = Array.from({ length: 500 }, () => jeton(16));
		expect(new Set(l).size).toBe(500);
		expect(l.every((x) => /^[a-hjkmnp-z2-9]{16}$/.test(x))).toBe(true);
	});
});

describe("décors", () => {
	const luminance = (hexa: string) => {
		const [r, v, b] = [1, 3, 5].map((i) => {
			const x = Number.parseInt(hexa.slice(i, i + 2), 16) / 255;
			return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
		});
		return 0.2126 * r + 0.7152 * v + 0.0722 * b;
	};
	const contraste = (a: string, b: string) => {
		const [x, y] = [luminance(a), luminance(b)].toSorted((m, n) => n - m);
		return (x + 0.05) / (y + 0.05);
	};
	const fichiers = Object.keys(import.meta.glob("../public/decors/*.webp"));

	it.each(Object.entries(THEMES))("%s reste lisible dans toutes ses couleurs", (_, t) => {
		for (const v of Object.values(t.variantes)) {
			expect(contraste(v.encre, v.fond), `${v.nom} : texte`).toBeGreaterThanOrEqual(4.5);
			expect(contraste(v.accent, v.fond), `${v.nom} : titre`).toBeGreaterThanOrEqual(4.5);
			expect(contraste(v.surAccent, v.accent), `${v.nom} : bouton`).toBeGreaterThanOrEqual(4.5);
		}
	});
	it("ont tous leur image et sa miniature", () => {
		for (const m of DECORS) {
			expect(fichiers).toContain(`../public/decors/${m}.webp`);
			expect(fichiers).toContain(`../public/decors/${m}-mini.webp`);
		}
		// Aucune image oubliée : leur poids total est compté.
		expect(fichiers).toHaveLength(2 * DECORS.length);
	});
	it("réduisent le titre quand il est long", () => {
		const t = THEMES["wax"];
		expect(tailleTitre("Awa", t)).toBeGreaterThan(tailleTitre("Marie-Antoinette & Jean", t));
		expect(tailleTitre("A".repeat(60), t) * t.chasse * 60).toBeLessThanOrEqual(t.largeur);
	});
});
