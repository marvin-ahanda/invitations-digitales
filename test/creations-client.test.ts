/** « Mes créations » : ce que le client peut faire, et ce qu'il ne peut pas voir. */
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { ecrire, encaisserCreation, noterFichiers, trancher } from "../src/creations/base.ts";
import type { PaiementCreation } from "../src/creations/base.ts";
import type { Transaction } from "../src/forfaits.ts";
import { accepter, commander, envoyerVersion, lu, payee, proposer, STUDIO } from "./creations.ts";
import { Navigateur, organisateur } from "./outils.ts";
import { fauxSaspay } from "./saspay.ts";

const page = (r: string) => `/mes-creations/${r}`;

describe("l'accès", () => {
	it("est réservé à la personne qui a commandé, pour chaque adresse", async () => {
		const n = await organisateur(),
			r = await payee(n),
			v = await envoyerVersion(r),
			d = await lu(r),
			autre = await organisateur();
		expect((await autre.aller(page(r))).status).toBe(404);
		expect((await autre.aller(`${page(r)}/recu/${d.paiements[0].reference}`)).status).toBe(404);
		for (const [suite, champs] of [
			[`devis/${d.devis[0].id}`, { action: "accepter", vu: "6000" }],
			["payer", {}],
			["message", { message: "Bonjour" }],
			["fichiers/musique", {}],
			[`versions/${v.id}`, { action: "accepter" }],
			["annuler", {}],
		] as const) {
			expect((await autre.envoyer(`${page(r)}/${suite}`, champs)).status, suite).toBe(404);
		}
		expect((await new Navigateur().aller(page(r))).headers.get("Location")).toContain(
			"/compte/connexion",
		);
		expect(await autre.lire("/mes-creations")).not.toContain(r);
		expect(await n.lire("/mes-creations")).toContain(r);
		expect((await lu(r)).journal.some((x) => x.texte === "Bonjour")).toBe(false);
	});
	it("ne montre ni les notes, ni la complexité, ni un devis en préparation", async () => {
		const n = await organisateur(),
			r = await commander(n);
		await ecrire(await lu(r), STUDIO, "Client pressé, à rappeler", "note");
		await proposer(r);
		await env.DB.prepare(
			"UPDATE creation_devis SET etat = 'brouillon' WHERE creation_id = (SELECT id FROM creations WHERE reference = ?)",
		)
			.bind(r)
			.run();
		const html = await n.lire(page(r));
		expect(html).not.toContain("Client pressé");
		expect(html).not.toContain("Accepter ce devis");
		expect(html).not.toContain("Avec un chœur.");
	});
});

describe("le devis", () => {
	it("se lit, s'accepte, puis se paie sur WhatsApp sans rien valider tout seul", async () => {
		const n = await organisateur(),
			r = await commander(n);
		await proposer(r);
		const html = await n.lire(page(r));
		expect(html).toContain("Votre devis est prêt");
		expect(html).toContain("Avec un chœur.");
		expect(html).not.toContain("Élevée");
		await accepter(n, r);
		expect((await lu(r)).c).toMatchObject({ prix: 6000, du: 6000, paiement: "unpaid" });
		const p = await n.envoyer(`${page(r)}/payer`);
		expect(p.headers.get("Location")).toContain("wa.me");
		expect(decodeURIComponent(p.headers.get("Location")!)).toContain(r);
		// Un second clic ne crée pas un second paiement, et revenir sur la page ne paie rien.
		await n.envoyer(`${page(r)}/payer`);
		const d = await lu(r);
		await n.lire(`${page(r)}?paiement=${d.paiements[0].reference}`);
		expect((await lu(r)).paiements).toHaveLength(1);
		expect((await lu(r)).c.paye).toBe(0);
	});
	it("changé entre-temps, ne s'accepte pas à l'ancien prix", async () => {
		const n = await organisateur(),
			r = await commander(n),
			q = await proposer(r);
		await proposer(r, [{ genre: "musique", nom: "Chanson", prix: 9000 }]);
		await n.envoyer(`${page(r)}/devis/${q.id}`, { action: "accepter", vu: "6000" });
		expect((await lu(r)).c.prix).toBeNull();
		const [neuf] = (await lu(r)).devis;
		await n.envoyer(`${page(r)}/devis/${neuf.id}`, { action: "accepter", vu: "6000" });
		expect((await lu(r)).c.prix).toBeNull();
	});
	it("se refuse avec un motif, ou reçoit une question", async () => {
		const n = await organisateur(),
			r = await commander(n),
			q = await proposer(r);
		await n.envoyer(`${page(r)}/devis/${q.id}`, { action: "demander", motif: "Et la voix off ?" });
		let d = await lu(r);
		expect(d.devis[0].etat).toBe("envoye");
		expect(d.journal[0]).toMatchObject({ nature: "message", texte: "Et la voix off ?" });
		await n.envoyer(`${page(r)}/devis/${q.id}`, { action: "refuser", motif: "Trop cher" });
		d = await lu(r);
		expect(d.devis[0]).toMatchObject({ etat: "refuse", motif: "Trop cher" });
		expect(d.c).toMatchObject({ prix: null, nouveau_admin: 1 });
	});
});

describe("la création", () => {
	it("s'approuve, se corrige et se livre, versions gardées", async () => {
		const n = await organisateur(),
			r = await payee(n),
			v1 = await envoyerVersion(r);
		expect(await n.lire(page(r))).toContain("Écoutez au casque.");
		await n.envoyer(`${page(r)}/versions/${v1.id}`, {
			action: "corriger",
			type: "mineure",
			demande: "Le prénom se dit autrement",
		});
		let d = await lu(r);
		expect(d.corrections[0]).toMatchObject({ incluse: 1, etat: "acceptee" });
		expect(await n.lire(page(r))).toContain("Restantes : 0");
		const v2 = await envoyerVersion(r);
		// L'ancienne version ne reçoit plus d'avis.
		await n.envoyer(`${page(r)}/versions/${v1.id}`, { action: "accepter" });
		expect((await lu(r)).taches[0].etape).toBe("awaiting_client_approval");
		await n.envoyer(`${page(r)}/versions/${v2.id}`, { action: "accepter" });
		expect((await lu(r)).taches[0].etape).toBe("final_version_ready");
		const v3 = await envoyerVersion(r, true);
		await n.envoyer(`${page(r)}/versions/${v3.id}`, { action: "accepter" });
		d = await lu(r);
		expect(d.taches[0].etape).toBe("completed");
		expect(d.versions.map((v) => v.avis)).toEqual(["acceptee", "acceptee", "correction"]);
		const html = await n.lire(page(r));
		expect(html).toContain("Version finale V3");
		expect(html).toContain("Aperçu V1");
	});
	it("au-delà des corrections comprises, montre la réponse du studio", async () => {
		const n = await organisateur(),
			r = await payee(n),
			v = await envoyerVersion(r);
		await n.envoyer(`${page(r)}/versions/${v.id}`, {
			action: "corriger",
			type: "nouvelle",
			demande: "Plutôt un gospel",
		});
		let d = await lu(r);
		expect(d.corrections[0]).toMatchObject({ incluse: 0, etat: "demandee" });
		await trancher(d, d.corrections[0], "refusee", "Ce serait une autre chanson.", STUDIO);
		d = await lu(r);
		expect(d.taches[0].etape).toBe("awaiting_client_approval");
		expect(await n.lire(page(r))).toContain("Ce serait une autre chanson.");
	});
	it("reçoit l'annonce des fichiers, sans jamais en recevoir un", async () => {
		const n = await organisateur(),
			r = await commander(n, "video");
		expect(await n.lire(page(r))).toContain("Envoyer mes fichiers sur WhatsApp");
		await n.envoyer(`${page(r)}/fichiers/video`);
		let d = await lu(r);
		expect(d.taches[0].fichiers).toBe("annonces");
		await noterFichiers(d, d.taches[0], "incomplets", STUDIO, "Il manque le logo");
		expect(await n.lire(page(r))).toContain("Il manque le logo");
		d = await lu(r);
		await noterFichiers(d, d.taches[0], "recus", STUDIO);
		expect(await n.lire(page(r))).toContain("Nous avons tout ce qu&#39;il faut.");
		expect(await n.lire(page(r))).not.toContain('type="file"');
	});
	it("s'annule tant que rien n'est payé", async () => {
		const n = await organisateur(),
			r = await commander(n);
		await n.envoyer(`${page(r)}/annuler`);
		expect((await lu(r)).taches[0].etape).toBe("cancelled");
		const p = await payee(n);
		await n.envoyer(`${page(p)}/annuler`);
		expect((await lu(p)).taches[0].etape).not.toBe("cancelled");
	});
	it("en pack, mène ses deux créations séparément, sous un seul paiement", async () => {
		const n = await organisateur(),
			r = await payee(n, "pack", [
				{ genre: "musique", nom: "Chanson", prix: 5000 },
				{ genre: "video", nom: "Film", prix: 9000 },
			]);
		await envoyerVersion(r);
		const d = await lu(r);
		expect(d.c.paye).toBe(14_000);
		expect(d.paiements).toHaveLength(1);
		expect(JSON.parse(d.paiements[0].parts)).toEqual({ musique: 5000, video: 9000 });
		expect(d.taches.map((t) => t.etape)).toEqual(["awaiting_client_approval", "awaiting_assets"]);
		const recu = await n.lire(`${page(r)}/recu/${d.paiements[0].reference}`);
		expect(recu).toMatch(/14\s000\sFCFA/);
		expect(recu).toMatch(/9\s000\sFCFA/);
	});
});

describe("le paiement par SasPay", () => {
	const s = fauxSaspay();
	const changer = (p: PaiementCreation, champs: Record<string, unknown>) =>
		s.changer(p as unknown as Transaction, champs);
	async function ouvert() {
		const n = await organisateur(),
			r = await commander(n);
		await proposer(r);
		await accepter(n, r);
		const x = await n.envoyer(`${page(r)}/payer`);
		return { n, r, adresse: x.headers.get("Location")!, p: (await lu(r)).paiements[0] };
	}
	it("n'est compté qu'une fois confirmé par SasPay, au prix du devis", async () => {
		const { n, r, adresse, p } = await ouvert(),
			retour = `${page(r)}?paiement=${p.reference}`;
		expect(adresse).toContain("https://pay.saspay.test/");
		expect(s.demandes[0].corps).toMatchObject({ amount: "6000.00" });
		expect(await n.lire(retour)).toContain("Nous attendons la confirmation");
		expect((await lu(r)).c.paye).toBe(0);
		// Repris, pas doublé.
		expect((await n.envoyer(`${page(r)}/payer`)).headers.get("Location")).toBe(adresse);
		changer(p, { status: "PAID", transaction_id: "tx_1" });
		await n.lire(retour);
		const d = await lu(r);
		expect(d.c).toMatchObject({ paye: 6000, du: 0, paiement: "paid" });
		expect(await encaisserCreation(p, "tx_1", "SasPay")).toBe(false);
		expect((await n.aller(`${page(r)}/recu/${p.reference}`)).status).toBe(200);
	});
	it("notifié deux fois, ne compte qu'une fois ; mal signé, ne compte pas", async () => {
		const { r, p } = await ouvert(),
			corps = JSON.stringify({ id: p.session });
		changer(p, { status: "PAID" });
		expect((await s.notifier(corps, { secret: "faux" })).status).toBe(401);
		expect((await lu(r)).c.paye).toBe(0);
		await Promise.all([s.notifier(corps), s.notifier(corps)]);
		expect((await lu(r)).c).toMatchObject({ paye: 6000, du: 0 });
	});
	it("d'un autre montant, n'est pas accepté", async () => {
		const { n, r, p } = await ouvert();
		changer(p, { status: "PAID", transaction_id: "tx_2", amount: "100.00" });
		await n.lire(`${page(r)}?paiement=${p.reference}`);
		expect((await lu(r)).c.paye).toBe(0);
	});
	it("en panne, ne prélève rien et se recommence", async () => {
		const n = await organisateur(),
			r = await commander(n);
		await proposer(r);
		await accepter(n, r);
		s.enPanne = true;
		expect((await n.envoyer(`${page(r)}/payer`)).headers.get("Location")).toBe(page(r));
		expect((await lu(r)).c).toMatchObject({ paiement: "failed", du: 6000 });
	});
});
