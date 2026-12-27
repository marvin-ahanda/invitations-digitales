/** Composer une invitation sans compte, la voir dix secondes, se connecter, puis prendre un forfait pour la partager. */
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { DETOURAGES_PAR_JOUR } from "../src/portrait.ts";
import { jour } from "../src/modele.ts";
import { fichier, jpeg } from "./images.ts";
import {
	accorder,
	carton,
	cle,
	creer,
	dossier,
	Navigateur,
	organisateur,
	proprietaire,
} from "./outils.ts";

const compter = async (table: string) =>
	env.DB.prepare(`SELECT COUNT(*) n FROM ${table}`).first<number>("n");
const FINIR = "/evenements/nouveau?finir",
	SUITE = `?suite=${encodeURIComponent(FINIR)}`;

describe("sans compte", () => {
	it("ouvre le formulaire complet", async () => {
		const n = new Navigateur(),
			page = await n.lire("/evenements/nouveau?type=anniversaire&invites=60");
		expect(page).toContain("data-visiteur");
		expect(page).toContain('data-envoi="/evenements/detourer"');
		expect(page).toContain("La galerie photos");
		expect(page).toMatch(/value="anniversaire" selected/);
		expect(page).toMatch(/name="nombre"[^>]*value="60"/);
		expect(page).toContain("Enregistrer et voir mon invitation");
	});
	it("n'est pas le formulaire d'un client connecté", async () => {
		const page = await (await organisateur()).lire("/evenements/nouveau");
		expect(page).not.toContain("data-visiteur");
	});
	it("dessine l'aperçu et contrôle les champs, sans rien garder", async () => {
		const n = new Navigateur(),
			avant = await compter("evenements");
		expect(await (await n.envoyer("/evenements/apercu", carton())).text()).toContain("Samuel");
		const verifier = async (champs = {}) =>
			(await n.envoyer("/evenements/verifier", carton(champs))).json<{ erreurs: object }>();
		expect(await verifier()).toEqual({ erreurs: {} });
		expect(await verifier({ titre: "", nombre: "0" })).toEqual({
			erreurs: {
				titre: "Indiquez les noms ou le titre.",
				nombre: "Indiquez combien de personnes vous invitez, vous pourrez le changer.",
			},
		});
		expect(await compter("evenements")).toBe(avant);
	});
	it("n'enregistre rien, ne range aucune photo et ne copie aucun carton", async () => {
		const n = new Navigateur(),
			avant = [await compter("evenements"), await compter("fichiers")],
			image = { image: fichier(jpeg()), nom: "a.jpg" };
		for (const adresse of ["/evenements/nouveau", "/evenements/portrait", "/evenements/galerie"]) {
			const r = await n.envoyer(adresse, { ...carton(), ...image });
			expect(r.headers.get("Location")).toContain("/compte/connexion");
		}
		const code = await creer(await organisateur());
		const copie = await n.aller(`/evenements/nouveau?copie=${code}`);
		expect(copie.headers.get("Location")).toContain("/compte/connexion");
		expect([(await compter("evenements"))! - 1, await compter("fichiers")]).toEqual(avant);
	});
	it("détoure une photo sans la garder, dans la limite du jour", async () => {
		const n = new Navigateur(),
			avant = await compter("fichiers"),
			envoyer = async (octets = jpeg(), qui = n) =>
				(await qui.envoyer("/evenements/detourer", { image: fichier(octets) })).status;
		expect([200, 204]).toContain(await envoyer());
		expect(await envoyer(new Uint8Array(50))).toBe(422);
		expect(await compter("fichiers")).toBe(avant);
		await env.DB.prepare("UPDATE detourages SET nombre = ? WHERE jour = ?")
			.bind(DETOURAGES_PAR_JOUR, jour())
			.run();
		expect(await envoyer()).toBe(204);
		await env.DB.prepare("DELETE FROM detourages").run();
	});
	it("limite les photos d'une même adresse IP", async () => {
		const n = new Navigateur();
		let statut = 0;
		for (let k = 0; k < 21; k++) {
			({ status: statut } = await n.envoyer("/evenements/detourer", {
				image: fichier(new Uint8Array(50)),
			}));
		}
		expect(statut).toBe(429);
	});
});

describe("la connexion", () => {
	it("mène à la page qui termine le carton, et le dit", async () => {
		const n = new Navigateur();
		expect((await n.aller(FINIR)).headers.get("Location")).toBe(`/compte/inscription${SUITE}`);
		for (const p of ["inscription", "connexion"]) {
			expect(await n.lire(`/compte/${p}${SUITE}`)).toContain("Votre invitation est prête.");
			expect(await n.lire(`/compte/${p}`)).not.toContain("Votre invitation est prête.");
		}
		const r = await n.envoyer(`/compte/inscription${SUITE}`, {
			prenom: "Awa",
			email: "finir@exemple.fr",
			telephone: "655443322",
			cle: await cle("motdepasse-1"),
		});
		expect(r.headers.get("Location")).toBe(FINIR);
		expect(await n.lire(FINIR)).toContain("/js/finir.js");
	});
	it("range alors les photos, et montre le carton créé", async () => {
		const n = await organisateur(),
			r = await n.envoyer("/evenements/portrait", {
				image: fichier(jpeg()),
				nom: "a.jpg",
				detouree: "1",
			});
		expect(r.status).toBe(204); // déjà détourée : le quota n'est pas pris deux fois
		expect(r.headers.get("X-Fichier")).toMatch(/^[a-z0-9]{16}$/);
		const code = await creer(n, {}, false, "apercu"),
			page = await n.lire(`/i/${code}`);
		expect(page).toContain("Prenez votre forfait pour partager sur WhatsApp");
		expect(page).toContain('class="ouverture');
		expect(page).not.toContain("Brouillon :");
	});
});

describe("les dix secondes d'un visiteur", () => {
	const voir = async (n: Navigateur, champs = {}) =>
			(await n.envoyer("/evenements/decouvrir", carton(champs))).text(),
		fini = (page: string) => page.includes('data-fini=""'),
		ouvrir = async (n: Navigateur) => n.envoyer("/evenements/decouvrir/ouverte"),
		/** L'invitation a été ouverte il y a tant de temps, par le dernier visiteur. */
		reculer = async (ms: number) =>
			env.DB.prepare(
				"UPDATE decouvertes SET ouverte_le = ? WHERE rowid = (SELECT MAX(rowid) FROM decouvertes)",
			)
				.bind(Date.now() - ms)
				.run();
	it("montrent la vraie invitation, le partage et la connexion", async () => {
		const n = new Navigateur(),
			avant = await compter("evenements"),
			id = "0123456789abcdef",
			page = await voir(n, { mot: "Venez nombreux", galerie: `${id},,,` });
		for (const x of [
			"Venez nombreux",
			`/evenements/images/${id}`,
			'class="ouverture',
			"data-partager",
			"<span>Connectez-vous</span> pour voir votre invitation",
			`action="/compte/inscription${SUITE}"`,
			`href="/compte/connexion${SUITE}"`,
			"Votre numéro WhatsApp",
		]) {
			expect(page).toContain(x);
		}
		expect(page).not.toContain("16\u00A0500");
		expect(page).not.toContain("agenda.ics");
		expect(fini(page)).toBe(false);
		expect(await compter("evenements")).toBe(avant);
		expect((await n.envoyer("/evenements/decouvrir", { titre: "" })).status).toBe(422);
	});
	it("se comptent sur le serveur, à partir de l'ouverture", async () => {
		const n = new Navigateur();
		await voir(n);
		expect(fini(await voir(n))).toBe(false); // jamais ouverte : rien n'a commencé
		await reculer(9000);
		const debut = Date.now();
		expect((await ouvrir(n)).status).toBe(204);
		expect(Date.now() - debut).toBeGreaterThan(700);
		expect(Date.now() - debut).toBeLessThan(2500);
		// Recharger n'en rend pas ; corriger l'invitation, si.
		const page = await voir(n);
		expect(fini(page)).toBe(true);
		expect(page).not.toContain('class="ouverture');
		expect(fini(await voir(n, { mot: "Autre mot" }))).toBe(false);
	});
	it("sont propres à chaque visiteur", async () => {
		const a = new Navigateur(),
			b = new Navigateur();
		await voir(b);
		await voir(a);
		await reculer(60_000);
		expect(fini(await voir(a))).toBe(true);
		expect(fini(await voir(b))).toBe(false);
	});
	it("ne concernent pas un client connecté", async () => {
		const n = await organisateur();
		expect((await n.aller("/evenements/decouvrir")).headers.get("Location")).toBe(FINIR);
		expect(await new Navigateur().lire("/evenements/decouvrir")).toContain("/js/decouvrir.js");
	});
});

describe("une fois connecté", () => {
	it("l'invitation se regarde sans limite, et la partager propose les trois forfaits", async () => {
		const n = await organisateur(),
			code = await creer(n, { nombre: "80" }, false, "apercu"),
			page = await n.lire(`/i/${code}`),
			fenetre = page.slice(page.indexOf('id="arret"'));
		expect(page).toContain("data-partager");
		expect(fenetre).not.toContain("data-fini");
		expect(fenetre).not.toContain("data-visiteur");
		for (const x of ["7\u00A0000", "10\u00A0000", "16\u00A0500", "Invités illimités"]) {
			expect(fenetre).toContain(x);
		}
		// Le nombre annoncé reste quand il convient au forfait.
		expect([...fenetre.matchAll(/name="nombre" value="(\d+)"/g)].map(([, v]) => v)).toEqual([
			"60",
			"80",
			"101",
		]);
		const r = await n.envoyer(`/evenements/${code}/forfait/nombre`, { nombre: "101" });
		expect(r.headers.get("Location")).toBe(`/evenements/${code}/forfait`);
		expect((await dossier(code)).commande.nombre_invites).toBe(101);
	});
	it("un carton payé, un autre visiteur et l'administration ne voient pas cette fenêtre", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, false, "apercu");
		expect((await new Navigateur().aller(`/i/${code}`)).status).toBe(404);
		expect(await (await proprietaire()).lire(`/i/${code}`)).not.toContain('id="arret"');
		await accorder(code, "essentiel");
		expect(await n.lire(`/i/${code}`)).not.toContain('id="arret"');
	});
});
