import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { jour } from "../src/modele.ts";
import {
	accorder,
	avecGratuit,
	carton,
	creer,
	dossier,
	evenement,
	inviter,
	Navigateur,
	organisateur,
	ORIGINE,
	proprietaire,
} from "./outils.ts";
import type { Champs } from "./outils.ts";
import { fichier, jpeg, webp } from "./images.ts";

/** Ce que le navigateur mesure sur la photo : public/js/portrait.js. */
const CADRAGE = {
	l: 900,
	h: 1200,
	p: [200, 100, 700, 1200],
	t: [450, 200],
	v: [0, 100, 200, 300],
	c: ["#102030", "#112131", "#122232", "#132333", "#142434"],
	b: "#405060",
	d: [0, 0, 1],
};
/** Envoie une image comme le fait le formulaire, et rend son numéro. */
const envoyer = async (n: Navigateur, adresse = "/evenements", champs: Champs = {}) => {
	const r = await n.envoyer(`${adresse}/portrait`, {
		image: fichier(webp(900, 1200)),
		nom: "photo",
		...champs,
	});
	return r.headers.get("X-Fichier") ?? `refus ${r.status}`;
};
/** La photo et sa silhouette, prêtes pour le formulaire. */
const choisir = async (n: Navigateur, adresse = "/evenements"): Promise<Champs> => ({
	portrait_id: await envoyer(n, adresse),
	silhouette_id: await envoyer(n, adresse, { silhouette: "1" }),
	cadrage: JSON.stringify(CADRAGE),
});
const lireFichier = (id: unknown) =>
	env.DB.prepare("SELECT evenement_id, utilisateur_id, origine, dossier FROM fichiers WHERE id = ?")
		.bind(id)
		.first();
const nombre = async (sql: string, ...x: Array<unknown>) =>
	(await env.DB.prepare(`SELECT COUNT(*) n FROM fichiers WHERE ${sql}`)
		.bind(...x)
		.first<number>("n"))!;

describe("photo choisie par le client", () => {
	it("attend dans son compte, puis part avec le carton", async () => {
		const n = await organisateur(),
			photo = await choisir(n);
		expect(photo["portrait_id"]).toMatch(/^[a-z0-9]{16}$/);
		expect(await lireFichier(photo["portrait_id"])).toMatchObject({
			evenement_id: null,
			origine: "client",
			dossier: "premiere",
		});
		// Il voit sa photo avant même que le carton existe.
		const image = await n.aller(`/evenements/images/${photo["portrait_id"]}`);
		expect(image.headers.get("Content-Type")).toBe("image/webp");
		expect(image.headers.get("Cache-Control")).toContain("private");
		const code = await creer(n, photo),
			e = await evenement(code);
		expect(e).toMatchObject({
			portrait_id: photo["portrait_id"],
			silhouette_id: photo["silhouette_id"],
		});
		expect(JSON.parse(e.cadrage)).toEqual(CADRAGE);
		for (const id of [e.portrait_id, e.silhouette_id]) {
			expect(await lireFichier(id)).toMatchObject({ evenement_id: e.id, utilisateur_id: null });
		}
	});
	it("fait la première page, avec le nom derrière la tête", async () => {
		const n = await organisateur(),
			photo = await choisir(n),
			code = await creer(n, { ...photo, modele: "photo-nom" }),
			[i] = await inviter(n, code, "Awa");
		for (const adresse of [`/i/${code}`, `/i/${code}/${i.jeton}`]) {
			const page = await new Navigateur().lire(adresse);
			const fond = page.indexOf(`href="/i/${code}/image/${photo["silhouette_id"]}"`),
				personne = page.indexOf(`href="/i/${code}/image/${photo["portrait_id"]}"`);
			expect(fond).toBeGreaterThan(0);
			expect(personne).toBeGreaterThan(0);
		}
		const r = await new Navigateur().aller(`/i/${code}/image/${photo["portrait_id"]}`);
		expect(r.status).toBe(200);
		expect(r.headers.get("Cache-Control")).toContain("immutable");
		expect(new Uint8Array(await r.arrayBuffer())).toEqual(webp(900, 1200));
	});
	it("accepte une seconde photo, que montrent les modèles qui ont sa place", async () => {
		const n = await organisateur(),
			{ portrait_id, silhouette_id } = await choisir(n),
			[p, s] = [await envoyer(n), await envoyer(n, "/evenements", { silhouette: "1" })],
			cadrage = JSON.stringify({ ...CADRAGE, f: 1, deux: { p, s, c: { ...CADRAGE, f: 1 } } }),
			champs = { portrait_id, silhouette_id, cadrage, modele: "photo-arche" },
			code = await creer(n, champs),
			{ id } = await evenement(code),
			invite = new Navigateur(),
			vues = async () => {
				const page = await invite.lire(`/i/${code}`);
				return [
					page.includes(`/i/${code}/image/${silhouette_id}`),
					[p, s].some((x) => page.includes(`/i/${code}/image/${x}`)),
				];
			};
		for (const image of [p, s]) {
			expect(await lireFichier(image)).toMatchObject({ evenement_id: id, utilisateur_id: null });
			expect((await invite.aller(`/i/${code}/image/${image}`)).status).toBe(200);
		}
		expect(await vues()).toEqual([true, true]);
		// Ce modèle n'en montre qu'une : la seconde attend, sans se perdre.
		await n.envoyer(`/evenements/${code}/modifier`, carton({ ...champs, modele: "photo-stores" }));
		expect(await vues()).toEqual([true, false]);
		expect((await evenement(code)).cadrage).toContain(p);
		await n.envoyer(
			`/evenements/${code}/modifier`,
			carton({ ...champs, cadrage: JSON.stringify({ ...CADRAGE, f: 1 }) }),
		);
		expect(await vues()).toEqual([true, false]);
		expect((await evenement(code)).cadrage).not.toContain(p);
	});
	it("refuse la seconde photo d'un autre client", async () => {
		const n = await organisateur(),
			volee = await envoyer(await organisateur()),
			photo = await choisir(n),
			cadrage = JSON.stringify({ ...CADRAGE, deux: { p: volee, s: "", c: CADRAGE } }),
			r = await n.envoyer(
				"/evenements/nouveau",
				carton({ ...photo, cadrage, titre: "Vol à deux" }),
			);
		expect(r.status).toBe(422);
		expect(await lireFichier(volee)).toMatchObject({ evenement_id: null });
	});
	it("ne se montre aux invités qu'avec un forfait payant", async () => {
		const n = await organisateur(),
			photo = await choisir(n),
			code = await creer(n, photo, true, "decouverte"),
			visiteur = new Navigateur(),
			image = `/i/${code}/image/${photo["portrait_id"]}`;
		expect(await visiteur.lire(`/i/${code}`)).not.toContain(String(photo["portrait_id"]));
		expect((await visiteur.aller(image)).status).toBe(404);
		// Le client, lui, la voit déjà, avec le chemin pour la montrer.
		const page = await n.lire(`/evenements/${code}`);
		expect(page).toContain("Votre photo vous attend");
		expect(page).toContain(String(photo["portrait_id"]));
		await accorder(code, "essentiel");
		expect(await visiteur.lire(`/i/${code}`)).toContain(image);
		expect((await visiteur.aller(image)).status).toBe(200);
		expect(await n.lire(`/evenements/${code}`)).not.toContain("Votre photo vous attend");
	});
	it("se voit en entier sur son carton avant de payer, par lui seul", async () => {
		const n = await organisateur(),
			photo = await choisir(n),
			code = await creer(n, { ...photo, titre: "Judith & Alain" }, true, "apercu"),
			image = `/i/${code}/image/${photo["portrait_id"]}`;
		expect(await n.lire(`/i/${code}`)).toContain(image);
		expect((await n.aller(image)).status).toBe(200);
		for (const adresse of [`/i/${code}`, image]) {
			expect((await new Navigateur().aller(adresse)).status).toBe(404);
			expect((await (await organisateur()).aller(adresse)).status).toBe(404);
		}
	});
	it("mène au premier forfait qui la comprend, si le client veut la montrer", () =>
		avecGratuit(async () => {
			const n = await organisateur(),
				photo = await choisir(n);
			const r = await n.envoyer(
				"/evenements/nouveau",
				carton({ ...photo, photo: "1", titre: "Clarisse & Moïse" }),
			);
			const suite = r.headers.get("Location")!,
				code = suite.split("/")[2];
			expect(suite).toBe(`/evenements/${code}/forfait`);
			// Vingt invités suffiraient au forfait gratuit : le nombre monte à celui du premier avec photo.
			expect((await dossier(code)).commande.nombre_invites).toBe(26);
			const page = await n.lire(suite);
			expect(page).toContain("Forfait Essentiel");
			expect(page).toContain("Dès le paiement, vos invités voient votre photo");
		}));
	it("reste facultative : sans elle, ou sans payer, un forfait gratuit suffit", () =>
		avecGratuit(async () => {
			const n = await organisateur();
			for (const champs of [
				{ titre: "Fanny & Loïc", date: jour(41), lieu: "Hôtel du Lac" },
				{ ...(await choisir(n)), titre: "Ines & Paul" },
			] as Array<Champs>) {
				const r = await n.envoyer("/evenements/nouveau", carton({ ...champs, photo: "" })),
					code = r.headers.get("Location")!.split("/")[2];
				expect(r.headers.get("Location")).toBe(`/evenements/${code}`);
				expect((await dossier(code)).commande).toMatchObject({ nombre_invites: 20, prix: 0 });
				await n.envoyer(`/evenements/${code}/publier`);
				expect((await new Navigateur().aller(`/i/${code}`)).status).toBe(200);
			}
		}));
	it("ne passe jamais d'un compte à l'autre", async () => {
		const awa = await organisateur(),
			autre = await organisateur(),
			photo = await choisir(awa);
		expect((await autre.aller(`/evenements/images/${photo["portrait_id"]}`)).status).toBe(404);
		const vol = await autre.envoyer("/evenements/nouveau", carton({ ...photo, titre: "Vol" }));
		expect(vol.status).toBe(422);
		expect(await vol.text()).toContain("Choisissez de nouveau votre photo");
		const code = await creer(awa, photo),
			sien = await creer(autre, { titre: "Le mien" });
		for (const adresse of [`/evenements/${code}`, "/evenements/aaaaaaaaaa"]) {
			expect((await autre.envoyer(`${adresse}/portrait`)).status).toBe(404);
		}
		// Une photo déjà sur un carton ne se reprend pas non plus sur un autre.
		const r = await autre.envoyer(
			`/evenements/${sien}/modifier`,
			carton({ ...photo, titre: "Le mien" }),
		);
		expect(r.status).toBe(422);
		expect((await evenement(sien)).portrait_id).toBeNull();
		expect(
			(await new Navigateur().envoyer("/evenements/portrait")).headers.get("Location"),
		).toMatch(/^\/compte\/connexion/);
	});
	it("se change et se retire, sans rien laisser derrière elle", async () => {
		const n = await organisateur(),
			code = await creer(n, await choisir(n)),
			{ id } = await evenement(code),
			adresse = `/evenements/${code}`;
		const nouvelle = await choisir(n, adresse);
		expect(await nombre("evenement_id = ?", id)).toBe(4);
		await n.envoyer(`${adresse}/modifier`, carton(nouvelle));
		expect((await evenement(code)).portrait_id).toBe(nouvelle["portrait_id"]);
		// L'ancienne attend un jour, au cas où un autre formulaire serait ouvert, puis s'efface.
		await env.DB.prepare("UPDATE fichiers SET cree_le = cree_le - 90000000 WHERE evenement_id = ?")
			.bind(id)
			.run();
		await n.envoyer(`${adresse}/modifier`, carton(nouvelle));
		expect(await nombre("evenement_id = ?", id)).toBe(2);
		await n.envoyer(`${adresse}/modifier`, carton());
		expect(await evenement(code)).toMatchObject({
			portrait_id: null,
			silhouette_id: null,
			cadrage: "",
		});
		expect(await nombre("evenement_id = ?", id)).toBe(0);
	});
	it("ne laisse pas s'accumuler les essais", async () => {
		const n = await organisateur(),
			code = await creer(n, await choisir(n)),
			{ id, portrait_id } = await evenement(code);
		for (let k = 0; k < 12; k++) {
			await envoyer(n);
			await envoyer(n, `/evenements/${code}`);
		}
		const compte = await env.DB.prepare("SELECT id FROM utilisateurs WHERE email = ?")
			.bind(n.email)
			.first<number>("id");
		expect(await nombre("utilisateur_id = ?", compte)).toBeLessThanOrEqual(10);
		expect(await nombre("evenement_id = ?", id)).toBeLessThanOrEqual(12);
		// Celle du carton reste, même si dix autres ont été essayées depuis.
		expect(await lireFichier(portrait_id)).not.toBeNull();
	});
	it("n'accepte qu'une vraie image et des mesures raisonnables", async () => {
		const n = await organisateur(),
			texte = new TextEncoder().encode("<svg onload=alert(1)>".padEnd(80));
		for (const image of [texte, new Uint8Array(), webp(900, 1200, 950_000)]) {
			expect(await envoyer(n, "/evenements", { image: fichier(image) })).toBe("refus 422");
		}
		const photo = await choisir(n);
		for (const cadrage of [
			"",
			"{}",
			"pas du JSON",
			JSON.stringify({ ...CADRAGE, l: 1e9 }),
			JSON.stringify({ ...CADRAGE, b: "red;background:url(//x)" }),
			JSON.stringify({ ...CADRAGE, d: [0, 0, 90] }),
		]) {
			const code = await creer(n, { ...photo, cadrage });
			expect(await evenement(code), cadrage).toMatchObject({ portrait_id: null, cadrage: "" });
		}
	});
	it("suit l'auxiliaire et le propriétaire du site, qui peuvent aussi la changer", async () => {
		const n = await organisateur(),
			code = await creer(n, await choisir(n));
		await n.envoyer(`/evenements/${code}/auxiliaires`, { nom: "Marie", telephone: "677000009" });
		const jeton = await env.DB.prepare("SELECT jeton FROM auxiliaires WHERE evenement_id = ?")
				.bind((await evenement(code)).id)
				.first<string>("jeton"),
			marie = new Navigateur();
		await marie.envoyer(`/auxiliaire/${jeton}`);
		const nouvelle = await choisir(marie, `/evenements/${code}`);
		expect((await marie.aller(`/evenements/images/${nouvelle["portrait_id"]}`)).status).toBe(200);
		await marie.envoyer(`/evenements/${code}/modifier`, carton(nouvelle));
		expect((await evenement(code)).portrait_id).toBe(nouvelle["portrait_id"]);
		const p = await proprietaire(),
			studio = `/admin/studio/${code}`,
			la_sienne = await choisir(p, studio);
		await p.envoyer(`${studio}/modifier`, carton(la_sienne));
		// Son travail attend dans un brouillon : le carton en ligne garde la photo du client.
		expect((await evenement(code)).portrait_id).toBe(nouvelle["portrait_id"]);
		expect(await p.lire(studio)).toContain(String(la_sienne["portrait_id"]));
	});
	it("reste au carton sous une image complète importée", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, await choisir(n)),
			avant = await evenement(code);
		await p.envoyer(`/admin/studio/${code}/couverture`, {
			image: fichier(jpeg(1080, 1920)),
			nom: "affiche",
		});
		await valider(p, n, code);
		expect((await evenement(code)).couverture_id).not.toBeNull();
		const formulaire = await n.lire(`/evenements/${code}/modifier`);
		expect(formulaire).toContain(`name="portrait_id" value="${avant.portrait_id}"`);
		await n.envoyer(
			`/evenements/${code}/modifier`,
			carton({
				portrait_id: avant.portrait_id!,
				silhouette_id: avant.silhouette_id!,
				cadrage: avant.cadrage,
				lieu: "Ailleurs",
			}),
		);
		expect(await evenement(code)).toMatchObject({
			lieu: "Ailleurs",
			portrait_id: avant.portrait_id,
			cadrage: avant.cadrage,
		});
	});
	it("ne suit pas une copie, et disparaît avec l'événement", async () => {
		const n = await organisateur("pro"),
			code = await creer(n, await choisir(n)),
			{ id, portrait_id } = await evenement(code),
			copie = await n.lire(`/evenements/nouveau?copie=${code}`);
		expect(copie).not.toContain(portrait_id);
		await n.envoyer(`/evenements/${code}/supprimer`);
		expect(await evenement(code)).toBeNull();
		expect(await nombre("evenement_id = ? OR id = ?", id, portrait_id)).toBe(0);
	});
	it("ouvre la fenêtre des forfaits seulement quand le forfait ne la comprend pas", async () => {
		const n = await organisateur(),
			payant = await creer(n, {}, true, "essentiel"),
			gratuit = await creer(n, { titre: "Lise & Marc" }, true, "decouverte");
		await avecGratuit(async () => {
			const page = await n.lire(`/evenements/${gratuit}/modifier`);
			expect(page).toContain('<dialog id="offre"');
			expect(page).toContain("Réservé aux forfaits payants");
			expect(page).toContain("7\u00A0000\u00A0FCFA");
			// Un nouveau carton ne parle jamais de forfait.
			expect(await n.lire("/evenements/nouveau?type=mariage")).not.toContain('id="offre"');
		});
		expect(await n.lire("/evenements/nouveau?type=mariage")).not.toContain('id="offre"');
		expect(await n.lire(`/evenements/${payant}/modifier`)).not.toContain('id="offre"');
		expect(
			await (await organisateur("pro")).lire("/evenements/nouveau?type=mariage"),
		).not.toContain('id="offre"');
	});
	it("ne laisse pas le client s'accorder des droits", async () => {
		const n = await organisateur(),
			triche = {
				droits: '["photo","sans_filigrane"]',
				capacite: "1000",
				calque_id: "aaaaaaaaaaaaaaaa",
				couverture_id: "aaaaaaaaaaaaaaaa",
				photo_modele: "affiche-ocre",
			},
			code = await creer(n, { ...OCRE, ...triche }, true, "decouverte");
		await n.envoyer(`/evenements/${code}/modifier`, carton({ ...OCRE, ...triche }));
		expect(await evenement(code)).toMatchObject({
			modele: "affiche-ocre",
			droits: "[]",
			capacite: 25,
			calque_id: null,
			couverture_id: null,
			photo_modele: "",
		});
		expect((await poser(n, code)).status).toBe(404);
	});
	it("ne parle plus d'envoyer une photo : les anciennes adresses n'existent plus", async () => {
		const n = await organisateur(),
			code = await creer(n);
		expect((await n.aller(`/evenements/${code}/fichiers`)).status).toBe(404);
		expect((await n.envoyer(`/evenements/${code}/photo`)).status).toBe(404);
		for (const adresse of [
			"/",
			"/tarifs",
			"/tarifs/comparer",
			"/evenements/nouveau",
			`/evenements/${code}`,
			`/evenements/${code}/forfait`,
		]) {
			expect(await n.lire(adresse), adresse).not.toMatch(
				/montage|envoyez(-nous)? (votre|vos) photo/i,
			);
		}
	});
});

/** Un carton d'avant, avec l'une des onze affiches. */
const OCRE: Champs = { modele: "affiche-ocre", titre: "Jean & Pauline" };
/** Le calque terminé, envoyé par la page « Poser la photo » du Studio. */
const poser = (n: Navigateur, code: string, image = webp(1080, 1920), modele = "affiche-ocre") =>
	n.envoyer(`/admin/studio/${code}/photo`, { image: fichier(image), nom: "photo", modele });
/** Le brouillon part chez le client, qui l'accepte et le publie. */
async function valider(p: Navigateur, n: Navigateur, code: string) {
	await p.envoyer(`/admin/studio/${code}/envoyer`);
	await n.envoyer(`/evenements/${code}/validation`, { choix: "accepter" });
	await n.envoyer(`/evenements/${code}/validation`, { choix: "publier" });
}
const calque = (page: string) =>
	/<image class="personne" href="([^"]+)"/.exec(page)?.[1].replaceAll("&amp;", "&");
/** La commande d'un client qui avait demandé sa photo du temps où il l'envoyait. */
const demander = async (code: string) =>
	env.DB.prepare("UPDATE commandes SET production = 'awaiting_assets' WHERE evenement_id = ?")
		.bind((await evenement(code)).id)
		.run();

describe("photo posée sur une ancienne affiche", () => {
	it("avance d'étape en étape, avec une note que le client ne voit pas", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE),
			afaire = "/admin/studio?raccourci=a_faire",
			{ commande } = await dossier(code),
			fiche = `/admin/commandes/${commande.id}`;
		const passer = (production: string, note = "") =>
			p.envoyer(`${fiche}/production`, { production, note });
		expect(await p.lire(afaire)).not.toContain(code);
		await demander(code);
		expect(await p.lire(afaire)).toMatch(new RegExp(`${code}[\\s\\S]*Photo en attente`));
		await passer("assets_received", "Photo un peu sombre");
		await passer("in_production");
		// Ces étapes suivent les versions : elles ne se choisissent pas.
		for (const x of ["awaiting_client_approval", "approved", "published", "toString"]) {
			expect((await passer(x)).status, x).toBe(404);
		}
		expect((await poser(p, code)).status).toBe(204);
		expect((await dossier(code)).commande.production).toBe("draft_ready");
		expect(calque(await new Navigateur().lire(`/i/${code}`))).toBeUndefined();
		await valider(p, n, code);
		expect((await dossier(code)).commande.production).toBe("published");
		expect(await p.lire(afaire)).not.toContain(code);
		expect(await p.lire(fiche)).toContain("Photo un peu sombre");
		for (const page of [`/evenements/${code}`, `/evenements/${code}/forfait`]) {
			expect(await n.lire(page), page).not.toContain("Photo un peu sombre");
		}
		const { calque_id: id } = await evenement(code),
			adresse = calque(await new Navigateur().lire(`/i/${code}`))!;
		expect(adresse).toBe(`/i/${code}/image/${id}`);
		const r = await new Navigateur().aller(adresse);
		expect(r.headers.get("Content-Type")).toBe("image/webp");
		expect(r.headers.get("Cache-Control")).toContain("immutable");
		expect(new Uint8Array(await r.arrayBuffer())).toEqual(webp(1080, 1920));
	});
	it("met les forfaits prioritaires en tête de liste", async () => {
		const p = await proprietaire(),
			simple = await creer(await organisateur(), OCRE, true, "essentiel"),
			prioritaire = await creer(await organisateur(), OCRE);
		await demander(simple);
		await demander(prioritaire);
		const page = await p.lire("/admin/studio?raccourci=a_faire");
		expect(page.indexOf(prioritaire)).toBeGreaterThan(0);
		expect(page.indexOf(prioritaire)).toBeLessThan(page.indexOf(simple));
	});
	it("n'accepte qu'une vraie image, cadrée pour le modèle du moment", async () => {
		const p = await proprietaire(),
			code = await creer(await organisateur(), OCRE);
		const texte = new TextEncoder().encode("<svg onload=alert(1)>".padEnd(80));
		for (const image of [texte, new Uint8Array()]) {
			expect((await poser(p, code, image)).status).toBe(422);
		}
		expect((await poser(p, code, webp(), "affiche-coeurs")).status).toBe(409);
		expect(await p.lire(`/admin/studio/${code}`)).not.toContain("Brouillon, version");
	});
	it("laisse sa place quand le client choisit une nouvelle première page", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE);
		await poser(p, code);
		await valider(p, n, code);
		const passer = (modele: string) =>
			n.envoyer(`/evenements/${code}/modifier`, carton({ ...OCRE, modele }));
		expect(await n.lire(`/evenements/${code}/modifier`)).toContain("Page actuelle");
		// Garder la sienne, oui. En prendre une autre d'avant, non.
		expect((await passer("affiche-ocre")).status).toBe(303);
		expect((await passer("affiche-coeurs")).status).toBe(422);
		await passer("photo-colonnade");
		expect((await evenement(code)).modele).toBe("photo-colonnade");
		expect(calque(await n.lire(`/i/${code}`))).toBeUndefined();
		expect(await p.lire("/admin/studio?raccourci=a_faire")).not.toContain(code);
		expect((await p.aller(`/admin/studio/${code}/photo`)).status).toBe(404);
		expect((await passer("affiche-ocre")).status).toBe(422);
	});
	it("se voit dans l'aperçu du formulaire et sur le carton de chaque invité", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE),
			[i] = await inviter(n, code, "Awa");
		await poser(p, code);
		await valider(p, n, code);
		const { calque_id: id } = await evenement(code);
		const apercu = await n.envoyer("/evenements/apercu", {
			...OCRE,
			code,
			calque_id: id!,
			photo_modele: "affiche-ocre",
		});
		expect(calque(await apercu.text())).toBe(`/evenements/images/${id}`);
		expect(calque(await n.lire(`/evenements/${code}/modifier`))).toBeTruthy();
		expect(calque(await new Navigateur().lire(`/i/${code}/${i.jeton}`))).toBeTruthy();
	});
	it("ne suit pas une copie, et disparaît avec l'événement", async () => {
		const p = await proprietaire(),
			n = await organisateur("pro"),
			code = await creer(n, OCRE);
		await poser(p, code);
		await valider(p, n, code);
		const { id, calque_id } = await evenement(code),
			copie = await n.lire(`/evenements/nouveau?copie=${code}`);
		// Le nouveau carton prend la première page conseillée pour sa fête.
		expect(copie).toMatch(/<input[^>]*value="photo-cadres-or"[^>]*checked/);
		expect(copie).not.toContain(calque_id);
		await n.envoyer(`/evenements/${code}/supprimer`);
		expect(await evenement(code)).toBeNull();
		expect(
			await env.DB.prepare("SELECT COUNT(*) n FROM versions WHERE evenement_id = ?")
				.bind(id)
				.first<number>("n"),
		).toBe(0);
	});
	it("refait l'aperçu WhatsApp avec la photo", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE);
		await poser(p, code);
		await valider(p, n, code);
		const { modifie_le: version } = await evenement(code);
		const envoyer = (v: number) =>
			p.aller(`/admin/evenements/${code}/apercu-lien?version=${v}`, {
				method: "POST",
				body: jpeg(),
				headers: { "Content-Type": "image/jpeg", Origin: ORIGINE },
			});
		expect((await envoyer(version - 1)).status).toBe(422);
		expect((await envoyer(version)).status).toBe(204);
		const image = await new Navigateur().aller(`/i/${code}/apercu.jpg?v=${version}`);
		expect(image.headers.get("Content-Type")).toBe("image/jpeg");
	});
});
