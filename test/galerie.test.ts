import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { examiner } from "../src/images.ts";
import { accorder, creer, evenement, Navigateur, organisateur } from "./outils.ts";
import { fichier, jpeg, png, webp } from "./images.ts";

const base = (code: string) => `/evenements/${code}/galerie`;
const ajouter = (n: Navigateur, code: string, image = jpeg(), position = "") =>
	n.envoyer(`${base(code)}/photos`, {
		image: fichier(image),
		mini: fichier(jpeg(64, 80)),
		nom: "photo.jpg",
		position,
	});
/** Les identifiants, place par place. */
const places = async (code: string) => {
	const { id } = await evenement(code);
	const { results } = await env.DB.prepare(
		"SELECT position, fichier_id FROM galerie_photos WHERE evenement_id = ? ORDER BY position",
	)
		.bind(id)
		.all<{ position: number; fichier_id: string }>();
	return results.map((x) => [x.position, x.fichier_id]);
};
const nombreFichiers = async (code: string) =>
	env.DB.prepare(
		"SELECT COUNT(*) n FROM fichiers WHERE evenement_id = (SELECT id FROM evenements WHERE code = ?)",
	)
		.bind(code)
		.first<number>("n");
const montrer = (n: Navigateur, code: string, titre = "") =>
	n.envoyer(base(code), { titre, active: "1" });
const idDe = async (r: Response) => (await r.json<{ id: string }>()).id;

describe("reconnaissance des images", () => {
	it("lit le type et les dimensions dans le contenu", () => {
		expect(examiner(jpeg(1200, 900))).toEqual({ type: "image/jpeg", largeur: 1200, hauteur: 900 });
		expect(examiner(png(1080, 1920))).toEqual({ type: "image/png", largeur: 1080, hauteur: 1920 });
		expect(examiner(webp(640, 480))).toEqual({ type: "image/webp", largeur: 640, hauteur: 480 });
	});
	it("refuse le reste", () => {
		const texte = new TextEncoder().encode("<svg onload=alert(1)>".padEnd(80, " "));
		for (const o of [new Uint8Array(), texte, jpeg().slice(0, 12), png(9000, 10), png(0, 10)]) {
			expect(examiner(o)).toBeNull();
		}
	});
});

describe("galerie selon le forfait", () => {
	it("est refusée au forfait Découverte, même par un envoi direct", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "decouverte");
		const page = await n.aller(base(code));
		expect(page.headers.get("Location")).toBe(`/evenements/${code}/forfait`);
		expect((await ajouter(n, code)).status).toBe(403);
		expect((await n.envoyer(`${base(code)}/ordre`, { ordre: "a,b" })).status).toBe(403);
		await montrer(n, code);
		expect((await evenement(code)).galerie_active).toBe(0);
		expect(await nombreFichiers(code)).toBe(0);
	});
	it("accepte quatre photos en Essentiel, Premium et Ultra Premium, jamais cinq", async () => {
		for (const forfait of ["essentiel", "premium", "ultra"]) {
			const n = await organisateur(),
				code = await creer(n, {}, true, forfait);
			expect(await n.lire(base(code))).toContain("0/4");
			for (let i = 1; i <= 4; i++) {
				expect((await ajouter(n, code)).status).toBe(200);
				expect(await n.lire(base(code))).toMatch(new RegExp(`<b>\\s*${i}/4`));
			}
			const cinquieme = await ajouter(n, code);
			expect(cinquieme.status).toBe(422);
			expect(await cinquieme.text()).toContain("4 photos, c'est le maximum");
			expect((await ajouter(n, code, jpeg(), "5")).status).toBe(422);
			expect(await places(code)).toHaveLength(4);
			expect(await nombreFichiers(code)).toBe(4);
		}
	});
	it("tient aussi dans la base, sans passer par le site", async () => {
		const code = await creer(await organisateur()),
			{ id } = await evenement(code);
		await expect(
			env.DB.prepare("INSERT INTO galerie_photos VALUES (?, 5, 'x')").bind(id).run(),
		).rejects.toThrow(/CHECK/);
	});
	it("ne compte pas la couverture, et ne la change pas", async () => {
		const n = await organisateur(),
			code = await creer(n, { modele: "affiche-ocre" }),
			avant = await evenement(code);
		for (let i = 0; i < 4; i++) {
			await ajouter(n, code);
		}
		await montrer(n, code);
		const apres = await evenement(code);
		expect(apres).toMatchObject({
			modele: avant.modele,
			photo_posee_le: avant.photo_posee_le,
			modifie_le: avant.modifie_le,
		});
	});
	it("disparaît du carton public si le forfait ne la comprend plus", async () => {
		const n = await organisateur(),
			code = await creer(n),
			id = await idDe(await ajouter(n, code));
		await montrer(n, code);
		const invite = new Navigateur();
		expect((await invite.aller(`/i/${code}/galerie/${id}`)).status).toBe(200);
		await env.DB.prepare("UPDATE evenements SET droits = '[]' WHERE code = ?").bind(code).run();
		expect(await invite.lire(`/i/${code}`)).not.toContain('id="album"');
		expect((await invite.aller(`/i/${code}/galerie/${id}`)).status).toBe(404);
	});
	it("figure dans la grille des forfaits payants", async () => {
		const page = await new Navigateur().lire("/tarifs");
		expect(page).toContain("Galerie de 4 photos sur le carton");
		const comparer = await new Navigateur().lire("/tarifs/comparer");
		expect(comparer).toContain("Galerie de quatre photos");
	});
});

describe("gestion des photos", () => {
	it("remplace, supprime, et efface les anciennes images", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await idDe(await ajouter(n, code)),
			b = await idDe(await ajouter(n, code)),
			c = await idDe(await ajouter(n, code, png(), "1"));
		expect(await places(code)).toEqual([
			[1, c],
			[2, b],
		]);
		expect(await env.DB.prepare("SELECT 1 FROM fichiers WHERE id = ?").bind(a).first()).toBeNull();
		await n.envoyer(`${base(code)}/retirer`, { photo: c });
		expect(await places(code)).toEqual([[2, b]]);
		expect(await nombreFichiers(code)).toBe(1);
	});
	it("garde l'ordre choisi, places vides comprises", async () => {
		const n = await organisateur(),
			code = await creer(n),
			ids: Array<string> = [];
		for (let i = 0; i < 3; i++) {
			ids.push(await idDe(await ajouter(n, code, jpeg(800, 1000, i))));
		}
		const [a, b, c] = ids,
			ordre = (x: string) => n.envoyer(`${base(code)}/ordre`, { ordre: x });
		expect((await ordre(`${c},,${a},${b}`)).status).toBe(204);
		expect(await places(code)).toEqual([
			[1, c],
			[3, a],
			[4, b],
		]);
		await montrer(n, code);
		const page = await new Navigateur().lire(`/i/${code}`);
		expect([...page.matchAll(/galerie\/(\w+)\?mini/g)].map((x) => x[1])).toEqual([c, a, b]);
		// Une photo de moins, de trop ou inconnue : la page n'était plus à jour.
		for (const x of [`${a},${b}`, `${a},${b},${c},${c}`, `${a},${b},inconnue`]) {
			expect((await ordre(x)).status).toBe(409);
		}
		expect(await places(code)).toHaveLength(3);
	});
	it("refuse un fichier qui n'est pas une image, ou trop lourd", async () => {
		const n = await organisateur(),
			code = await creer(n),
			faux = new TextEncoder().encode("GIF89a".padEnd(200, "x"));
		expect((await ajouter(n, code, faux)).status).toBe(422);
		expect((await ajouter(n, code, jpeg(800, 1000, 950_000))).status).toBe(422);
		expect((await ajouter(n, code, jpeg(800, 1000, 1_100_000))).status).toBe(413);
		expect((await n.envoyer(`${base(code)}/photos`, {})).status).toBe(422);
		expect(await nombreFichiers(code)).toBe(0);
	});
	it("part avec l'événement supprimé", async () => {
		const n = await organisateur(),
			code = await creer(n),
			id = await idDe(await ajouter(n, code));
		await n.envoyer(`/evenements/${code}/supprimer`);
		expect(await env.DB.prepare("SELECT 1 FROM fichiers WHERE id = ?").bind(id).first()).toBeNull();
	});
});

describe("qui voit les photos", () => {
	it("les invités seulement si le carton est publié et la galerie montrée", async () => {
		const n = await organisateur(),
			invite = new Navigateur(),
			code = await creer(n, {}, false),
			id = await idDe(await ajouter(n, code)),
			photo = `/i/${code}/galerie/${id}`;
		expect((await invite.aller(photo)).status).toBe(404);
		await n.envoyer(`/evenements/${code}/publier`);
		expect((await invite.aller(photo)).status).toBe(404);
		expect(await invite.lire(`/i/${code}`)).not.toContain('id="album"');
		await montrer(n, code, "Nos souvenirs");
		const page = await invite.lire(`/i/${code}`);
		expect(page).toContain("<h2>Nos souvenirs</h2>");
		expect(page).toContain('loading="lazy"');
		const r = await invite.aller(photo);
		expect(r.headers.get("Content-Type")).toBe("image/jpeg");
		expect(new Uint8Array(await r.arrayBuffer())).toEqual(jpeg());
		const mini = await invite.aller(`${photo}?mini`);
		expect(new Uint8Array(await mini.arrayBuffer())).toEqual(jpeg(64, 80));
		// Sans titre, celui par défaut.
		await montrer(n, code, "");
		expect(await invite.lire(`/i/${code}`)).toContain("<h2>Notre galerie</h2>");
	});
	it("jamais un autre client, ni par une adresse, ni par un envoi", async () => {
		const n = await organisateur(),
			autre = await organisateur(),
			code = await creer(n, {}, false),
			sien = await creer(autre),
			id = await idDe(await ajouter(n, code));
		for (const adresse of [
			base(code),
			`${base(code)}/photos/${id}`,
			`/i/${code}/galerie/${id}`,
			`${base(sien)}/photos/${id}`,
			`/i/${sien}/galerie/${id}`,
		]) {
			expect((await autre.aller(adresse)).status).toBe(404);
		}
		expect((await ajouter(autre, code)).status).toBe(404);
		expect((await autre.envoyer(`${base(code)}/retirer`, { photo: id })).status).toBe(404);
		expect((await autre.envoyer(`${base(sien)}/ordre`, { ordre: id })).status).toBe(409);
		expect(await places(code)).toEqual([[1, id]]);
		expect((await n.aller(`${base(code)}/photos/${id}`)).status).toBe(200);
	});
	it("un site étranger ne peut rien envoyer à la place du client", async () => {
		const n = await organisateur(),
			code = await creer(n);
		const r = await n.envoyer(`${base(code)}/retirer`, { photo: "x" }, "https://pirate.test");
		expect(r.status).toBe(403);
	});
});

it("le forfait payé après coup ouvre la galerie", async () => {
	const n = await organisateur(),
		code = await creer(n, {}, true, "decouverte");
	expect((await ajouter(n, code)).status).toBe(403);
	await accorder(code, "essentiel");
	expect((await ajouter(n, code)).status).toBe(200);
});
