import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { fcfa } from "../src/forfaits.ts";
import { creer, dossier, Navigateur, organisateur, proprietaire } from "./outils.ts";
import { fauxSaspay } from "./saspay.ts";

const s = fauxSaspay();
let numero = 0;
const page = (code: string) => `/evenements/${code}/forfait`;
const etat = async (code: string) => (await dossier(code)).commande;
/** Une personne à part entière : son propre numéro WhatsApp. */
async function client() {
	const n = await organisateur();
	await env.DB.prepare("UPDATE utilisateurs SET telephone = ? WHERE email = ?")
		.bind(`+2376${String(++numero).padStart(8, "0")}`, n.email)
		.run();
	return n;
}
const carton = (n: Navigateur, nombre = 20) =>
	creer(n, { nombre: String(nombre) }, false, "apercu");
/** Touche « Payer », sans payer encore. */
async function ouvrir(n: Navigateur, code: string, vu: number, nature = "total") {
	const r = await n.envoyer(`${page(code)}/payer`, { nature, [`vu_${nature}`]: String(vu) });
	return { r, t: (await dossier(code)).transactions[0] };
}
/** SasPay encaisse et prévient le site. */
async function payer(n: Navigateur, code: string, vu: number, nature = "total") {
	const { t } = await ouvrir(n, code, vu, nature);
	s.changer(t, { status: "PAID" });
	await s.notifier(JSON.stringify({ data: { checkout_session_id: t.session } }));
	return t;
}
/** Un client qui a payé un forfait et créé son code. */
async function parrain(code: string) {
	const n = await client();
	await payer(n, await carton(n), 7000);
	expect((await n.envoyer("/code-promo", { code })).status).toBe(303);
	return n;
}
const saisir = (n: Navigateur, code: string, promo: string) =>
	n.envoyer(`${page(code)}/promo`, { promo });
const gains = async (code: string) =>
	(
		await env.DB.prepare(
			"SELECT regle, gain FROM promo_gains JOIN promos p ON p.id = promo_id WHERE code = ? ORDER BY transaction_id",
		)
			.bind(code)
			.all()
	).results;

describe("créer son code promo", () => {
	it("est réservé aux clients qui ont payé un forfait", async () => {
		const n = await client();
		const code = await carton(n);
		expect(await n.lire("/evenements")).not.toContain('href="/code-promo"');
		expect(await n.lire("/code-promo")).toContain("d&#39;abord un forfait");
		await n.envoyer("/code-promo", { code: "TROPTOT" });
		expect(await env.DB.prepare("SELECT 1 FROM promos WHERE code = 'TROPTOT'").first()).toBeNull();
		await payer(n, code, 7000);
		expect(await n.lire("/evenements")).toContain('href="/code-promo"');
		expect((await n.envoyer("/code-promo", { code: "enfin 1" })).status).toBe(303);
		const p = await n.lire("/code-promo");
		expect(p).toContain("ENFIN1");
		expect(p).toContain("https://wa.me/?text=");
	});
	it("ne suffit pas avec un forfait offert", async () => {
		const n = await client();
		await creer(n, {}, false, "ultra");
		expect(await n.lire("/evenements")).not.toContain('href="/code-promo"');
		expect((await n.envoyer("/code-promo", { code: "OFFERT" })).status).toBe(422);
	});
	it("demande un compte", async () => {
		expect((await new Navigateur().aller("/code-promo")).headers.get("Location")).toContain(
			"/compte/connexion",
		);
	});
	it("refuse un code pris, trop court ou réservé, et un second code remplace le premier", async () => {
		const a = await parrain("DEJAPRIS"),
			b = await parrain("LAUTRE");
		for (const code of ["déjà-pris", "abc", "A".repeat(17), "CARTON237", "<b>"]) {
			expect((await b.envoyer("/code-promo", { code })).status, code).toBe(422);
		}
		expect((await a.envoyer("/code-promo", { code: "NOUVEAU1" })).status).toBe(303);
		expect(await a.lire("/code-promo")).not.toContain("DEJAPRIS");
		// Quelqu'un s'en sert : il ne change plus.
		const n = await client(),
			code = await carton(n);
		await saisir(n, code, "NOUVEAU1");
		expect((await a.envoyer("/code-promo", { code: "ENCORE1" })).status).toBe(422);
	});
});

describe("utiliser un code promo", () => {
	it.each([
		[20, 7000, 5950, 893],
		[80, 10_000, 8500, 1275],
		[300, 16_500, 14_025, 2104],
	])("%i invités : %i devient %i, et rapporte %i", async (nombre, plein, prix, gain) => {
		const promo = `TAUX${nombre}`,
			p = await parrain(promo),
			n = await client(),
			code = await carton(n, nombre);
		expect(await n.lire(page(code))).toContain("(facultatif)");
		await saisir(n, code, ` ${promo.toLowerCase()} `);
		const vue = await n.lire(page(code));
		for (const x of [plein, plein - prix, prix]) {
			expect(vue).toContain(fcfa(x));
		}
		// C'est bien ce montant que SasPay reçoit.
		const t = await payer(n, code, prix);
		expect(s.demandes.find((d) => d.corps && Number(d.corps["amount"]) === prix)).toBeTruthy();
		expect(t.montant).toBe(prix);
		expect(await etat(code)).toMatchObject({ paye: prix, prix, paiement: "paid" });
		expect(await gains(promo)).toEqual([{ regle: prix, gain }]);
		expect(await p.lire("/code-promo")).toContain(fcfa(gain));
		// Une notification répétée ne rapporte pas deux fois.
		await s.notifier(JSON.stringify({ data: { checkout_session_id: t.session } }));
		expect(await gains(promo)).toHaveLength(1);
	});
	it("refuse un code inconnu, le sien, ou celui d'un compte au même numéro", async () => {
		const p = await parrain("LESIEN1"),
			sien = await carton(p, 21);
		await saisir(p, sien, "LESIEN1");
		expect((await etat(sien)).promo_id).toBeNull();
		expect(await p.lire(page(sien))).toContain("Ce code est le vôtre");
		const n = await client(),
			code = await carton(n);
		await saisir(n, code, "INCONNU9");
		expect(await n.lire(page(code))).toContain("existe pas");
		await env.DB.prepare(
			"UPDATE utilisateurs SET telephone = (SELECT telephone FROM utilisateurs WHERE email = ?) WHERE email = ?",
		)
			.bind(p.email, n.email)
			.run();
		await saisir(n, code, "LESIEN1");
		expect((await etat(code)).promo_id).toBeNull();
	});
	it("ne croit pas le montant du navigateur, et montre le nouveau montant avant de payer", async () => {
		await parrain("CROIRE1");
		const n = await client(),
			code = await carton(n);
		// Réduction inventée sans code.
		await ouvrir(n, code, 5950);
		expect((await dossier(code)).transactions).toEqual([]);
		// Code écrit puis « Payer » : rien ne s'ouvre avant d'avoir vu le nouveau montant.
		await n.envoyer(`${page(code)}/payer`, {
			nature: "total",
			vu_total: "7000",
			promo: "croire1",
		});
		expect((await dossier(code)).transactions).toEqual([]);
		expect((await etat(code)).promo_code).toBe("CROIRE1");
		await ouvrir(n, code, 7000);
		expect((await dossier(code)).transactions).toEqual([]);
		expect((await ouvrir(n, code, 5950)).t.montant).toBe(5950);
	});
	it("se retire avant le paiement, et ne s'ajoute plus après", async () => {
		await parrain("RETIRER1");
		const n = await client(),
			code = await carton(n);
		await saisir(n, code, "RETIRER1");
		await n.envoyer(`${page(code)}/promo`, { retirer: "oui" });
		expect(await etat(code)).toMatchObject({ promo_id: null, promo_code: "" });
		await payer(n, code, 7000);
		await saisir(n, code, "RETIRER1");
		expect(await etat(code)).toMatchObject({ promo_id: null, prix: 7000, paye: 7000 });
		expect(await gains("RETIRER1")).toEqual([]);
	});
	it("tient le prix d'une page SasPay ouverte avant de retirer le code", async () => {
		await parrain("OUVERTE1");
		const n = await client(),
			code = await carton(n);
		await saisir(n, code, "OUVERTE1");
		const { t } = await ouvrir(n, code, 5950);
		await n.envoyer(`${page(code)}/promo`, { retirer: "oui" });
		s.changer(t, { status: "PAID" });
		await s.notifier(JSON.stringify({ data: { checkout_session_id: t.session } }));
		expect(await etat(code)).toMatchObject({
			paye: 5950,
			prix: 5950,
			paiement: "paid",
			promo_code: "OUVERTE1",
		});
		expect(await gains("OUVERTE1")).toEqual([{ regle: 5950, gain: 893 }]);
	});
	it("vaut aussi pour le complément vers un forfait plus grand", async () => {
		await parrain("PLUSGRAND");
		const n = await client(),
			code = await carton(n);
		await saisir(n, code, "PLUSGRAND");
		await payer(n, code, 5950);
		await n.envoyer(`${page(code)}/nombre`, { nombre: "80" });
		await payer(n, code, 2550, "complement");
		expect(await etat(code)).toMatchObject({ paye: 8500, prix: 8500, paiement: "paid" });
		expect((await gains("PLUSGRAND")).map((x) => x["gain"])).toEqual([893, 383]);
	});
	it("ne sert pas au carton d'un autre", async () => {
		await parrain("AUTRUI1");
		const code = await carton(await client());
		expect((await saisir(await client(), code, "AUTRUI1")).status).toBe(404);
	});
});

describe("administration des codes promo", () => {
	it("reste fermée aux clients", async () => {
		const n = await client();
		expect((await n.aller("/admin/promos")).status).toBe(404);
		expect((await n.envoyer("/admin/promos/1/versement", { montant: "1" })).status).toBe(404);
	});
	it("note un versement, jamais plus que ce qui est dû, et suit les remboursements", async () => {
		const p = await parrain("VERSER1"),
			a = await proprietaire(),
			n = await client(),
			code = await carton(n);
		await saisir(n, code, "VERSER1");
		const t = await payer(n, code, 5950),
			id = await env.DB.prepare("SELECT id FROM promos WHERE code = 'VERSER1'").first<number>("id");
		expect(await a.lire("/admin/promos")).toContain("VERSER1");
		const verser = (montant: string) => a.envoyer(`/admin/promos/${id}/versement`, { montant });
		const verses = async () =>
			env.DB.prepare("SELECT COALESCE(SUM(montant), 0) n FROM promo_versements WHERE promo_id = ?")
				.bind(id)
				.first<number>("n");
		for (const trop of ["894", "0", "-5", "1.5", "abc"]) {
			await verser(trop);
		}
		expect(await verses()).toBe(0);
		await verser("893");
		await verser("893");
		expect(await verses()).toBe(893);
		expect(await p.lire("/code-promo")).toContain("Versements reçus");
		const { commande } = await dossier(code);
		await a.envoyer(`/admin/commandes/${commande.id}/remboursement`, {
			transaction: String(t.id),
			montant: "5950",
		});
		expect((await etat(code)).paiement).toBe("refunded");
		expect(await gains("VERSER1")).toEqual([]);
		expect(await a.lire("/admin/promos")).toContain("Trop versé");
	});
	it("suspend un code sans toucher aux commandes commencées", async () => {
		await parrain("PAUSE1");
		const a = await proprietaire(),
			id = await env.DB.prepare("SELECT id FROM promos WHERE code = 'PAUSE1'").first<number>("id"),
			n = await client(),
			code = await carton(n);
		await saisir(n, code, "PAUSE1");
		await a.envoyer(`/admin/promos/${id}/actif`, { actif: "non" });
		expect((await etat(code)).promo_code).toBe("PAUSE1");
		const m = await client(),
			autre = await carton(m);
		await saisir(m, autre, "PAUSE1");
		expect((await etat(autre)).promo_id).toBeNull();
	});
	it("règle les taux pour les codes saisis ensuite", async () => {
		await parrain("REGLER1");
		const a = await proprietaire(),
			n = await client(),
			avant = await carton(n);
		await saisir(n, avant, "REGLER1");
		const regler = (r: string) =>
			a.envoyer("/admin/reglages", {
				acompte: "100",
				paiement: "",
				promo_reduction: r,
				promo_commission: r,
			});
		expect((await regler("80")).status).toBe(422);
		await regler("20");
		try {
			const m = await client(),
				apres = await carton(m);
			await saisir(m, apres, "REGLER1");
			expect((await etat(avant)).promo_reduction).toBe(15);
			expect(await m.lire(page(apres))).toContain(fcfa(5600));
		} finally {
			await regler("15");
		}
	});
});
