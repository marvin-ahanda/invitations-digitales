/** La galerie choisie dans le formulaire du carton : présente dès l'enregistrement, absente sans photo. */
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { EN_ATTENTE } from "../src/fichiers.ts";
import { accorder, carton, creer, evenement, Navigateur, organisateur } from "./outils.ts";
import { fichier, jpeg } from "./images.ts";

const choisir = async (n: Navigateur, adresse = "/evenements/galerie", image = jpeg()) =>
	n.envoyer(adresse, { image: fichier(image), mini: fichier(jpeg(64, 80)), nom: "photo.jpg" });
const idDe = async (r: Response) => (await r.json<{ id: string }>()).id;
const plusieurs = async (n: Navigateur, nombre: number, adresse?: string) => {
	const ids = [];
	for (let i = 0; i < nombre; i++) {
		ids.push(await idDe(await choisir(n, adresse)));
	}
	return ids;
};
const places = async (code: string) => {
	const { results } = await env.DB.prepare(
		"SELECT position, fichier_id FROM galerie_photos JOIN evenements e ON e.id = evenement_id WHERE code = ? ORDER BY position",
	)
		.bind(code)
		.all<{ position: number; fichier_id: string }>();
	return results.map((x) => [x.position, x.fichier_id]);
};
const existe = async (id: string) =>
	(await env.DB.prepare("SELECT 1 FROM fichiers WHERE id = ?").bind(id).first()) !== null;
const champCache = (page: string) => /name="galerie" value="([^"]*)"/.exec(page)?.[1];

describe("galerie dans le formulaire du carton", () => {
	it("est facultative : sans photo, le carton n'a pas de galerie", async () => {
		const n = await organisateur();
		const page = await n.lire("/evenements/nouveau?type=mariage");
		expect(page).toContain("La galerie photos");
		expect(page).toContain("Facultatif");
		expect(champCache(page)).toBe(",,,");
		const code = await creer(n, { galerie: ",,,", galerie_avant: "", galerie_titre: "" });
		expect(await places(code)).toEqual([]);
		expect(await evenement(code)).toMatchObject({
			galerie_active: 0,
			galerie_titre: "Notre galerie",
		});
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain('id="album"');
	});
	it("est déjà sur le carton après l'enregistrement, dans l'ordre choisi", async () => {
		const n = await organisateur(),
			[a, b, c] = await plusieurs(n, 3),
			code = await creer(n, { galerie: `${b},${a},${c},`, galerie_titre: "Nous deux" });
		expect(await places(code)).toEqual([
			[1, b],
			[2, a],
			[3, c],
		]);
		expect(await evenement(code)).toMatchObject({ galerie_active: 1, galerie_titre: "Nous deux" });
		const invite = new Navigateur(),
			page = await invite.lire(`/i/${code}`);
		expect(page).toContain('id="album"');
		expect(page).toContain("Nous deux");
		expect((await invite.aller(`/i/${code}/galerie/${a}`)).status).toBe(200);
	});
	it("attend un forfait qui la comprend pour se montrer aux invités", async () => {
		const n = await organisateur(),
			[a] = await plusieurs(n, 1),
			code = await creer(n, { galerie: `${a},,,` }, true, "decouverte"),
			invite = new Navigateur();
		expect(await places(code)).toEqual([[1, a]]);
		expect(await invite.lire(`/i/${code}`)).not.toContain('id="album"');
		expect((await invite.aller(`/i/${code}/galerie/${a}`)).status).toBe(404);
		// Le client, lui, retrouve sa photo dans le formulaire.
		expect(champCache(await n.lire(`/evenements/${code}/modifier`))).toBe(`${a},,,`);
		expect((await n.aller(`/evenements/images/${a}`)).status).toBe(200);
		await accorder(code, "essentiel");
		expect(await invite.lire(`/i/${code}`)).toContain('id="album"');
	});
	it("ne garde jamais plus de quatre photos, ni deux fois la même", async () => {
		const n = await organisateur(),
			ids = await plusieurs(n, 5);
		expect(await places(await creer(n, { galerie: ids.join() }))).toEqual(
			ids.slice(0, 4).map((id, k) => [k + 1, id]),
		);
		const [a] = await plusieurs(n, 1);
		expect(await places(await creer(n, { galerie: `${a},${a},,` }))).toEqual([[1, a]]);
	});
	it("refuse la photo d'un autre compte, et ce qui n'est pas une image", async () => {
		const n = await organisateur(),
			autre = await organisateur(),
			[a] = await plusieurs(autre, 1),
			r = await n.envoyer("/evenements/nouveau", carton({ galerie: `${a},,,` }));
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("plus disponible");
		expect((await n.aller(`/evenements/images/${a}`)).status).toBe(404);
		const faux = new TextEncoder().encode("<svg onload=alert(1)>".padEnd(80, " "));
		expect((await choisir(n, undefined, faux)).status).toBe(422);
		expect((await choisir(new Navigateur())).status).toBe(302);
		const code = await creer(autre);
		expect((await choisir(n, `/evenements/${code}/galerie/attente`)).status).toBe(404);
	});
	it("garde les photos quand le formulaire revient avec une erreur", async () => {
		const n = await organisateur(),
			[a, b] = await plusieurs(n, 2),
			r = await n.envoyer(
				"/evenements/nouveau",
				carton({ titre: "", galerie: `${a},${b},,`, galerie_titre: "Souvenirs" }),
			);
		expect(r.status).toBe(422);
		const page = await r.text();
		expect(champCache(page)).toBe(`${a},${b},,`);
		expect(page).toContain('value="Souvenirs"');
	});
	it("change avec le carton : ajouter, retirer, tout enlever", async () => {
		const n = await organisateur(),
			[a, b] = await plusieurs(n, 2),
			code = await creer(n, { galerie: `${a},${b},,` }),
			modifier = async (galerie: string) => {
				const page = await n.lire(`/evenements/${code}/modifier`);
				return n.envoyer(
					`/evenements/${code}/modifier`,
					carton({ galerie, galerie_avant: champCache(page)! }),
				);
			},
			[c] = await plusieurs(n, 1, `/evenements/${code}/galerie/attente`);
		await modifier(`${c},${b},,`);
		expect(await places(code)).toEqual([
			[1, c],
			[2, b],
		]);
		expect(await existe(a)).toBe(false);
		await modifier(",,,");
		expect(await places(code)).toEqual([]);
		expect((await evenement(code)).galerie_active).toBe(0);
		expect([await existe(b), await existe(c)]).toEqual([false, false]);
	});
	it("laisse cachée une galerie que le client avait cachée, si ses photos ne changent pas", async () => {
		const n = await organisateur(),
			[a] = await plusieurs(n, 1),
			code = await creer(n, { galerie: `${a},,,` });
		await n.envoyer(`/evenements/${code}/galerie`, { titre: "Cachée" });
		await n.envoyer(
			`/evenements/${code}/modifier`,
			carton({ galerie: `${a},,,`, galerie_avant: `${a},,,`, galerie_titre: "Autre titre" }),
		);
		expect(await evenement(code)).toMatchObject({
			galerie_active: 0,
			galerie_titre: "Autre titre",
		});
		// Un formulaire ouvert avant l'arrivée de cette rubrique ne touche à rien.
		await n.envoyer(`/evenements/${code}/modifier`, carton());
		expect(await places(code)).toEqual([[1, a]]);
		expect((await evenement(code)).galerie_titre).toBe("Autre titre");
	});
	it("n'accumule pas les photos abandonnées", async () => {
		const n = await organisateur(),
			ids = await plusieurs(n, EN_ATTENTE + 1);
		expect(await existe(ids[0])).toBe(false);
		expect(await existe(ids[1])).toBe(true);
	});
});
