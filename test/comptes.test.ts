import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vite-plus/test";
import { lireWhatsapp } from "../src/modele.ts";
import { cle, Navigateur, organisateur, ORIGINE, proprietaire } from "./outils.ts";

const connexion = async (n: Navigateur, email: string, mdp: string, suite = "") =>
	n.envoyer(`/compte/connexion${suite}`, { email, cle: await cle(mdp) });

const CLE = "ab".repeat(32);

describe("inscription", () => {
	it("ouvre une session et mène au premier carton", async () => {
		const n = new Navigateur();
		const r = await n.envoyer("/compte/inscription", {
			prenom: "Awa",
			email: " Awa@Exemple.fr ",
			telephone: "6 55 44 33 22",
			cle: await cle("motdepasse-1"),
		});
		expect(r.status).toBe(303);
		expect(r.headers.get("Location")).toBe("/evenements/nouveau");
		const cookie = r.headers.getSetCookie().find((c) => c.startsWith("session="))!;
		expect(cookie).toMatch(/HttpOnly/);
		expect(cookie).toMatch(/Secure/);
		expect(cookie).toMatch(/SameSite=Lax/);
		expect((await n.aller("/evenements")).status).toBe(200);
	});
	it("ne garde ni le mot de passe ni le jeton de session en clair", async () => {
		const n = await organisateur();
		const u = await env.DB.prepare("SELECT mot_de_passe FROM utilisateurs WHERE email = ?")
			.bind(n.email)
			.first<string>("mot_de_passe");
		expect(u).toMatch(/^[0-9a-f]{32}\$[0-9a-f]{64}$/);
		expect(u).not.toContain(await cle("motdepasse-1"));
		const s = await env.DB.prepare("SELECT 1 FROM sessions WHERE empreinte = ?")
			.bind(n.cookies.get("session")!)
			.first();
		expect(s).toBeNull();
	});
	it.each([
		[{ prenom: "", email: "a@b.fr", telephone: "655443322", cle: CLE }, "Indiquez votre prénom."],
		[{ prenom: "A", email: "pas-une-adresse", telephone: "655443322", cle: CLE }, "pas valide"],
		[{ prenom: "A", email: "a@b.fr", cle: CLE }, "Indiquez votre numéro WhatsApp."],
		[{ prenom: "A", email: "a@b.fr", telephone: "65544332", cle: CLE }, "il a 9 chiffres"],
		[{ prenom: "A", email: "a@b.fr", telephone: "655443322", mdp: "x" }, "Activez JavaScript"],
		[{ prenom: "A", email: "a@b.fr", telephone: "655443322", cle: "x" }, "Activez JavaScript"],
	])("refuse une saisie incomplète (%o)", async (champs, attendu) => {
		const r = await new Navigateur().envoyer("/compte/inscription", champs);
		expect(r.status).toBe(422);
		expect(await r.text()).toContain(attendu);
	});
	it("refuse une adresse déjà inscrite", async () => {
		const { email } = await organisateur();
		const r = await new Navigateur().envoyer("/compte/inscription", {
			prenom: "Autre",
			email: email.toUpperCase(),
			telephone: "655443322",
			cle: await cle("motdepasse-2"),
		});
		expect(r.status).toBe(422);
	});
});

describe("numéro WhatsApp", () => {
	const numero = async (n: Navigateur) =>
		env.DB.prepare("SELECT telephone FROM utilisateurs WHERE email = ?")
			.bind(n.email)
			.first<string>("telephone");
	it.each([
		["6 55 44 33 22", "+237655443322"],
		["655-44-33-22", "+237655443322"],
		["237655443322", "+237655443322"],
		["00237 655 44 33 22", "+237655443322"],
		["+237 222 23 40 50", "+237222234050"],
		["+33 6 12 34 56 78", "+33612345678"],
		["0033612345678", "+33612345678"],
	])("se lit comme on l'écrit (%s)", (saisie, attendu) => {
		expect(lireWhatsapp(saisie)).toBe(attendu);
	});
	it.each([
		"",
		"abc",
		"65544332",
		"0655443322",
		"855443322",
		"+0612345678",
		"+33 6 12",
		"6".repeat(20),
	])("se refuse quand il ne peut pas être juste (%s)", (saisie) => {
		expect(lireWhatsapp(saisie)).toBeNull();
	});
	it("est demandé à l'inscription et gardé au format international", async () => {
		const n = await organisateur();
		expect(await numero(n)).toBe("+237655443322");
		expect(await new Navigateur().lire("/compte/inscription")).toMatch(
			/name="telephone"[^>]*required/,
		);
	});
	it("se demande sur « Mes cartons » aux comptes ouverts avant, jusqu'à la réponse", async () => {
		const n = await organisateur(),
			demande = 'action="/compte"';
		expect(await n.lire("/evenements")).not.toContain(demande);
		await env.DB.prepare("UPDATE utilisateurs SET telephone = '' WHERE email = ?")
			.bind(n.email)
			.run();
		expect(await n.lire("/evenements")).toContain(demande);
		const refus = await n.envoyer("/compte", { telephone: "12" });
		expect(refus.status).toBe(422);
		expect(await refus.text()).toContain("il a 9 chiffres");
		const r = await n.envoyer("/compte", { telephone: "+33 6 12 34 56 78" });
		expect([r.status, r.headers.get("Location")]).toEqual([303, "/evenements"]);
		expect(await numero(n)).toBe("+33612345678");
		expect(await n.lire("/evenements")).not.toContain(demande);
	});
	it("ne se demande pas au propriétaire du site", async () => {
		const p = await proprietaire();
		await env.DB.prepare("UPDATE utilisateurs SET telephone = '' WHERE email = ?")
			.bind(p.email)
			.run();
		expect(await p.lire("/evenements")).not.toContain('action="/compte"');
	});
	it("se change dans « Mon compte », avec le prénom, et retrouve le client dans l'administration", async () => {
		const n = await organisateur(),
			p = await proprietaire();
		expect(await n.lire("/compte")).toContain('value="+237 6 55 44 33 22"');
		const r = await n.envoyer("/compte", { prenom: "Clémence", telephone: "677 01 02 03" });
		expect(r.headers.get("Location")).toBe("/compte");
		expect(await numero(n)).toBe("+237677010203");
		for (const q of ["clemence", "677010203"]) {
			const liste = await p.lire(`/admin/clients?q=${q}`);
			expect(liste).toContain(n.email);
			expect(liste).toContain("+237 6 77 01 02 03");
		}
		const vide = await n.envoyer("/compte", { prenom: " ", telephone: "" });
		expect(vide.status).toBe(422);
		expect(await numero(n)).toBe("+237677010203");
	});
	it("reste fermé à qui n'est pas connecté", async () => {
		for (const r of [
			await new Navigateur().aller("/compte"),
			await new Navigateur().envoyer("/compte", { telephone: "655443322" }),
		]) {
			expect(r.headers.get("Location")).toBe("/compte/connexion?suite=%2Fcompte");
		}
	});
});

describe("connexion", () => {
	it("répond de la même façon à un mauvais mot de passe et à une adresse inconnue", async () => {
		const { email } = await organisateur();
		const mauvais = await connexion(new Navigateur(), email, "mauvais-mdp");
		const inconnu = await connexion(new Navigateur(), "inconnu@exemple.fr", "mauvais-mdp");
		expect([mauvais.status, inconnu.status]).toEqual([422, 422]);
		const phrase = "Adresse ou mot de passe incorrect.";
		expect(await mauvais.text()).toContain(phrase);
		expect(await inconnu.text()).toContain(phrase);
	});
	it("ramène à la page demandée, jamais à un autre site", async () => {
		const { email } = await organisateur();
		const aller = async (suite: string) =>
			(
				await connexion(
					new Navigateur(),
					email,
					"motdepasse-1",
					`?suite=${encodeURIComponent(suite)}`,
				)
			).headers.get("Location");
		expect(await aller("/entree/abc/def")).toBe("/entree/abc/def");
		for (const piege of [
			"https://pirate.test",
			"//pirate.test",
			String.raw`/\pirate.test`,
			"pirate",
		]) {
			expect(await aller(piege)).toBe("/evenements");
		}
	});
	it("demande un compte pour les pages privées", async () => {
		const r = await new Navigateur().aller("/evenements/nouveau");
		expect(r.status).toBe(302);
		expect(r.headers.get("Location")).toBe("/compte/connexion?suite=%2Fevenements%2Fnouveau");
	});
	it("bloque après 20 essais par minute, sans gêner les autres adresses", async () => {
		const { email } = await organisateur(),
			n = new Navigateur();
		// Le compteur repart à chaque minute pile : ne pas commencer juste avant.
		const reste = 60_000 - (Date.now() % 60_000);
		if (reste < 5000) {
			await new Promise((ok) => setTimeout(ok, reste));
		}
		const essais: Array<string> = [];
		for (let i = 0; i < 21; i++) {
			// L'un après l'autre : c'est l'ordre qui est testé.
			essais.push(await (await connexion(n, email, "mauvais-mdp")).text());
		}
		expect(essais[19]).toContain("incorrect");
		expect(essais[20]).toContain("Patientez une minute");
		expect((await connexion(new Navigateur(), email, "motdepasse-1")).status).toBe(303);
	}, 15_000);
	it("ferme la session côté serveur à la déconnexion", async () => {
		const n = await organisateur(),
			copie = new Navigateur();
		copie.cookies = new Map(n.cookies);
		expect((await copie.aller("/evenements")).status).toBe(200);
		await n.envoyer("/compte/deconnexion");
		expect((await copie.aller("/evenements")).status).toBe(302);
	});
});

describe("mot de passe oublié", () => {
	async function demander(email: string): Promise<string | undefined> {
		const console_ = vi.spyOn(console, "log").mockImplementation(() => {});
		const r = await new Navigateur().envoyer("/compte/oubli", { email });
		expect(await r.text()).toContain("Si un compte existe");
		const lien = console_.mock.calls.flat().find((x) => String(x).startsWith(ORIGINE));
		console_.mockRestore();
		return lien as string | undefined;
	}
	it("change le mot de passe, ferme les autres sessions et ne sert qu'une fois", async () => {
		const n = await organisateur(),
			lien = (await demander(n.email))!;
		const autre = new Navigateur();
		expect((await autre.aller(lien)).status).toBe(200);
		expect((await autre.envoyer(lien, { cle: await cle("nouveau-mdp-2") })).status).toBe(303);
		expect((await autre.aller("/evenements")).status).toBe(200);
		expect((await n.aller("/evenements")).status).toBe(302);
		expect((await connexion(new Navigateur(), n.email, "motdepasse-1")).status).toBe(422);
		expect((await connexion(new Navigateur(), n.email, "nouveau-mdp-2")).status).toBe(303);
		expect((await new Navigateur().aller(lien)).status).toBe(410);
		expect((await new Navigateur().envoyer(lien, { cle: await cle("encore-un-mdp") })).status).toBe(
			410,
		);
	});
	it("expire au bout d'une heure", async () => {
		const n = await organisateur(),
			lien = (await demander(n.email))!;
		await env.DB.prepare(
			"UPDATE reinitialisations SET expire_le = ? WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE email = ?)",
		)
			.bind(Date.now() - 1, n.email)
			.run();
		expect((await new Navigateur().aller(lien)).status).toBe(410);
		expect((await new Navigateur().envoyer(lien, { cle: await cle("nouveau-mdp-2") })).status).toBe(
			410,
		);
	});
	it("ne dit pas si l'adresse est inconnue", async () => {
		expect(await demander("personne@exemple.fr")).toBeUndefined();
	});
});

describe("protections", () => {
	it("refuse un formulaire envoyé depuis un autre site", async () => {
		const n = await organisateur();
		const r = await n.envoyer("/compte/deconnexion", {}, "https://pirate.test");
		expect(r.status).toBe(403);
		expect((await n.aller("/evenements")).status).toBe(200);
	});
	it("refuse un envoi démesuré", async () => {
		const r = await new Navigateur().envoyer("/compte/connexion", { cle: "x".repeat(1_100_000) });
		expect(r.status).toBe(413);
	});
	it("pose les en-têtes de sécurité, y compris sur une page absente", async () => {
		const r = await new Navigateur().aller("/absente");
		expect(r.status).toBe(404);
		expect(r.headers.get("Content-Security-Policy")).toContain("default-src 'self'");
		expect(r.headers.get("X-Content-Type-Options")).toBe("nosniff");
		expect(r.headers.get("Referrer-Policy")).toBe("same-origin");
	});
});
