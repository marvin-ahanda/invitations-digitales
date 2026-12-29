import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import {
	cle,
	creer,
	dossier,
	evenement,
	Navigateur,
	organisateur,
	proprietaire,
} from "./outils.ts";

const compte = async (email: string) =>
	env.DB.prepare("SELECT formule, promo_permis FROM utilisateurs WHERE email = ?")
		.bind(email)
		.first<{ formule: string; promo_permis: number }>();
const offrir = (p: Navigateur, emails: string) => p.envoyer("/admin/offerts", { emails });
async function inscrire(email: string) {
	const n = new Navigateur();
	n.email = email.toLowerCase();
	const r = await n.envoyer("/compte/inscription", {
		prenom: "Influence",
		email,
		telephone: "655 44 33 11",
		cle: await cle("motdepasse-1"),
	});
	expect(r.status).toBe(303);
	return n;
}

describe("accès offerts", () => {
	it("restent réservés à l'administrateur", async () => {
		const n = await organisateur();
		expect((await n.aller("/admin/offerts")).status).toBe(404);
		expect((await offrir(n, n.email)).status).toBe(404);
		expect((await compte(n.email))?.formule).toBe("decouverte");
	});
	it("attendent une adresse sans compte, qui crée ensuite ses cartons et son code sans payer", async () => {
		const p = await proprietaire();
		await offrir(p, " Star@Exemple.com ; autre@exemple.com\n");
		expect(await p.lire("/admin/offerts")).toContain("Pas encore de compte");
		const n = await inscrire("STAR@exemple.com");
		expect(await compte(n.email)).toMatchObject({ formule: "pro" });
		// Plus que la limite d'un compte ordinaire.
		for (let i = 0; i < 12; i++) {
			const code = await creer(n, { titre: `Fête ${i}`, lieu: `Salle ${i}` }, false, "apercu");
			expect((await dossier(code)).commande).toMatchObject({ capacite: 100_000, prix: 0, paye: 0 });
		}
		expect((await n.envoyer("/code-promo", { code: "STAR237" })).status).toBe(303);
		expect(await p.lire("/admin/offerts")).toContain("STAR237");
		// Son code marche chez un autre client.
		const m = await organisateur();
		await env.DB.prepare("UPDATE utilisateurs SET telephone = '+237699887766' WHERE email = ?")
			.bind(m.email)
			.run();
		const code = await creer(m, {}, false, "apercu");
		await m.envoyer(`/evenements/${code}/forfait/promo`, { promo: "star237" });
		expect((await dossier(code)).commande.promo_code).toBe("STAR237");
		// Une adresse voisine n'a rien.
		expect(await compte((await inscrire("star2@exemple.com")).email)).toMatchObject({
			formule: "decouverte",
			promo_permis: 0,
		});
	});
	it("s'ouvrent aussitôt pour un compte existant, puis se retirent sans rien effacer", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, {}, false, "apercu");
		await offrir(p, n.email);
		expect((await evenement(code)).capacite).toBe(100_000);
		await p.envoyer("/admin/offerts/retirer", { email: n.email });
		expect((await compte(n.email))?.formule).toBe("decouverte");
		expect((await evenement(code)).capacite).toBe(100_000);
		expect((await n.envoyer("/code-promo", { code: "RETIRE1" })).status).toBe(422);
	});
	it("refusent une liste fautive en entier", async () => {
		const p = await proprietaire();
		for (const x of [
			"",
			"pas une adresse",
			"bon@exemple.com mauvais@",
			Array.from({ length: 16 }, (_, i) => `n${i}@exemple.com`).join(","),
		]) {
			await offrir(p, x);
		}
		expect(
			await env.DB.prepare(
				"SELECT 1 FROM offerts WHERE email IN ('bon@exemple.com', 'n0@exemple.com')",
			).first(),
		).toBeNull();
	});
	it("laissent les comptes d'avant créer leur code sans payer", async () => {
		const n = await organisateur();
		await env.DB.prepare("UPDATE utilisateurs SET promo_permis = 1 WHERE email = ?")
			.bind(n.email)
			.run();
		expect((await n.envoyer("/code-promo", { code: "ANCIEN1" })).status).toBe(303);
	});
});
