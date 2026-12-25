import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { bilan, fcfa, forfaitPour, lireGrille, lireNombre, numero } from "../src/forfaits.ts";
import type { Transaction } from "../src/forfaits.ts";
import {
	carton,
	creer,
	dossier,
	evenement,
	inviter,
	invites,
	Navigateur,
	organisateur,
	ORIGINE,
	proprietaire,
} from "./outils.ts";

/** Une nouvelle commande, pour ce nombre d'invités. */
async function commander(nombre: number, n?: Navigateur) {
	const client = n ?? (await organisateur()),
		code = await creer(client, { nombre: String(nombre) }, true, "decouverte");
	return { n: client, code, base: `/evenements/${code}/forfait` };
}
const etat = async (code: string) => (await dossier(code)).commande;
/** Le client accepte le montant qu'il a sous les yeux. */
const payer = (n: Navigateur, base: string, nature: string, vu: number) =>
	n.envoyer(`${base}/payer`, { nature, vu: String(vu) });
/** Paiement hors ligne : le client le demande, le propriétaire du site le confirme. */
async function regler(n: Navigateur, p: Navigateur, code: string, nature: string, vu: number) {
	await payer(n, `/evenements/${code}/forfait`, nature, vu);
	const { commande, transactions } = await dossier(code);
	await p.envoyer(`/admin/commandes/${commande.id}/paiement`, {
		transaction: String(transactions[0].id),
		suite: "recu",
	});
}

describe("forfait selon le nombre d'invités", () => {
	it.each([
		[1, "decouverte", 0],
		[25, "decouverte", 0],
		[26, "essentiel", 7000],
		[80, "essentiel", 7000],
		[81, "premium", 16_000],
		[200, "premium", 16_000],
		[201, "ultra", 20_000],
		[1000, "ultra", 20_000],
	])("%i invités : %s, %i FCFA", async (nombre, code, prix) => {
		expect(forfaitPour(await lireGrille(), nombre)).toMatchObject({ code, prix });
	});
	it("1 001 invités : devis personnalisé", async () => {
		const grille = await lireGrille();
		expect(forfaitPour(grille, 1001)).toBeNull();
		const { n, code, base } = await commander(1001);
		expect(bilan(await etat(code), grille, 50)).toMatchObject({ surDevis: true, choix: [] });
		const page = await n.lire(base);
		expect(page).toContain("Demander un devis personnalisé");
		expect(page).toContain(`https://wa.me/${env.WHATSAPP}`);
		expect((await payer(n, base, "total", 20_000)).status).toBe(303);
		expect((await dossier(code)).transactions).toEqual([]);
	});
	it("refuse un nombre qui n'en est pas un", async () => {
		expect(["0", "-3", "2,5", "abc", "", "100001"].map(lireNombre)).toEqual(
			Array.from({ length: 6 }, () => null),
		);
		expect(lireNombre("1 000")).toBe(1000);
		const n = await organisateur();
		const r = await n.envoyer("/evenements/nouveau", carton({ nombre: "0" }));
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("Indiquez combien de personnes vous invitez");
	});
	it("mène au paiement au-delà de 25, au carton sinon", async () => {
		const n = await organisateur();
		const suite = async (nombre: string) =>
			(await n.envoyer("/evenements/nouveau", carton({ nombre }))).headers.get("Location")!;
		expect(await suite("25")).toMatch(/^\/evenements\/\w{10}$/);
		expect(await suite("26")).toMatch(/^\/evenements\/\w{10}\/forfait$/);
	});
});

describe("page des tarifs", () => {
	it("montre les quatre forfaits, leurs prix et le devis, sans compte", async () => {
		const page = await new Navigateur().lire("/tarifs");
		for (const x of [
			"Découverte",
			"Essentiel",
			"Ultra Premium",
			"Gratuit",
			"7\u00A0000 <small>FCFA",
			"16\u00A0000 <small>FCFA",
			"20\u00A0000 <small>FCFA",
			"Paiement unique, sans abonnement",
			"Demander un devis personnalisé",
		]) {
			expect(page).toContain(x);
		}
		expect(page.match(/Le plus populaire/g)).toHaveLength(1);
		const comparer = await new Navigateur().lire("/tarifs/comparer");
		expect(comparer).toContain("Contrôle des entrées");
		expect(comparer).toContain("201 à 1\u00A0000");
	});
	it("reprend le nombre d'invités dans le formulaire", async () => {
		const page = await (await organisateur()).lire("/evenements/nouveau?invites=80");
		expect(page).toMatch(/name="nombre"[^>]*value="80"/);
		expect(page).toMatch(/data-min="26" data-max="80"(?! hidden)/);
		expect(page).toMatch(/data-min="81" data-max="200" hidden/);
	});
});

describe("forfait gratuit", () => {
	it("ne demande aucun paiement et partage un carton commun", async () => {
		const { n, code, base } = await commander(25);
		expect(await etat(code)).toMatchObject({
			forfait_code: "decouverte",
			prix: 0,
			paiement: "unpaid",
			devise: "XAF",
		});
		expect(await n.lire(base)).toContain("Rien à payer");
		const page = await n.lire(`/evenements/${code}`);
		expect(page).toContain("Un carton commun pour tous vos invités");
		expect(page).toContain("https://wa.me/?text=");
		expect(await new Navigateur().lire(`/i/${code}`)).toContain('class="filigrane"');
	});
	it("ferme côté serveur ce qu'il ne comprend pas", async () => {
		const { n, code, base } = await commander(25);
		const e = `/evenements/${code}`;
		for (const r of [
			await n.aller(`${e}/invites/ajouter`),
			await n.envoyer(`${e}/invites/ajouter`, { nom: "Awa", places: "1" }),
			await n.envoyer(`${e}/invites/importer`, { liste: "Awa" }),
			await n.aller(`${e}/invites/export.csv`),
			await n.aller(`${e}/statistiques.csv`),
			await n.aller(`${e}/qr.svg`),
			await n.aller(`${e}/entree`),
			await n.aller(`${e}/fichiers`),
		]) {
			expect(r.status).toBe(303);
			expect(r.headers.get("Location")).toBe(base);
		}
		expect(await invites(code)).toEqual([]);
	});
	it("n'enregistre pas de réponse, même avec l'inscription libre", async () => {
		const n = await organisateur(),
			code = await creer(n, { inscription_libre: "1" }, true, "decouverte");
		await new Navigateur().envoyer(`/i/${code}`, { nom: "Paul", reponse: "oui" });
		expect(await invites(code)).toEqual([]);
	});
});

describe("droits de chaque forfait", () => {
	it.each([
		["essentiel", [303, 303, 303, 303]],
		["premium", [200, 200, 303, 303]],
		["ultra", [200, 200, 200, 200]],
	])("%s", async (forfait, attendus) => {
		const n = await organisateur(),
			code = await creer(n, {}, true, forfait),
			statuts = [];
		for (const x of ["invites/export.csv", "qr.svg", "entree", "statistiques.csv"]) {
			statuts.push((await n.aller(`/evenements/${code}/${x}`)).status);
		}
		expect(statuts).toEqual(attendus);
		expect((await n.aller(`/evenements/${code}/invites/ajouter`)).status).toBe(200);
		expect((await n.aller(`/evenements/${code}`)).status).toBe(200);
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain('class="filigrane"');
	});
	it("réserve les accompagnateurs à Ultra Premium", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "premium"),
			ajout = `/evenements/${code}/invites/ajouter`;
		const r = await n.envoyer(ajout, { nom: "Awa", places: "2" });
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("une personne par invitation");
		expect((await n.envoyer(ajout, { nom: "Awa", places: "1" })).status).toBe(303);
	});
	it("donne un QR code à chaque invité en Ultra Premium seulement", async () => {
		for (const [forfait, attendu] of [
			["premium", false],
			["ultra", true],
		] as const) {
			const n = await organisateur(),
				code = await creer(n, {}, true, forfait),
				[i] = await inviter(n, code, "Awa"),
				invite = new Navigateur();
			await invite.envoyer(`/i/${code}/${i.jeton}`, { reponse: "oui", presents: "1" });
			expect((await invite.lire(`/i/${code}/${i.jeton}`)).includes('class="qr"')).toBe(attendu);
		}
	});
});

describe("capacité et doublons", () => {
	it("compte les personnes, accompagnateurs compris, et propose la suite", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "ultra");
		await env.DB.prepare("UPDATE evenements SET capacite = 5 WHERE code = ?").bind(code).run();
		const ajout = `/evenements/${code}/invites/ajouter`;
		await n.envoyer(ajout, { nom: "Famille Onana", places: "4" });
		const trop = await n.envoyer(ajout, { nom: "Paul", places: "2" });
		expect(trop.status).toBe(422);
		expect(await trop.text()).toContain("Rien n&#39;est encore ajouté");
		expect((await n.envoyer(ajout, { nom: "Paul", places: "1" })).status).toBe(303);
		const [famille] = await invites(code);
		const monter = await n.envoyer(`/evenements/${code}/invites/${famille.id}`, {
			nom: "Famille Onana",
			places: "5",
		});
		expect(monter.status).toBe(422);
		const baisser = await n.envoyer(`/evenements/${code}/invites/${famille.id}`, {
			nom: "Famille Onana",
			places: "3",
		});
		expect(baisser.status).toBe(303);
		expect((await invites(code)).map((i) => i.places)).toEqual([3, 1]);
	});
	it("tient bon quand deux ajouts arrivent ensemble", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await env.DB.prepare("UPDATE evenements SET capacite = 3 WHERE code = ?").bind(code).run();
		await Promise.all(
			["A", "B", "C", "D", "E", "F"].map((nom) =>
				n.envoyer(`/evenements/${code}/invites/ajouter`, { nom, places: "1" }),
			),
		);
		expect(await invites(code)).toHaveLength(3);
	});
	it("n'ajoute pas deux fois la même personne", async () => {
		const n = await organisateur(),
			code = await creer(n, { inscription_libre: "1" }),
			ajout = `/evenements/${code}/invites/ajouter`;
		await n.envoyer(ajout, { nom: "Aïcha Mballa", telephone: "677 00 00 01", places: "1" });
		for (const double of [
			{ nom: "aicha  mballa", telephone: "", places: "1" },
			{ nom: "Mme Mballa", telephone: "+237677000001", places: "1" },
		]) {
			const r = await n.envoyer(ajout, double);
			expect(r.status).toBe(422);
			expect(await r.text()).toContain("déjà dans la liste");
		}
		// Un homonyme avec un autre numéro est une autre personne.
		await n.envoyer(ajout, { nom: "Aïcha Mballa", telephone: "699000002", places: "1" });
		await inviter(n, code, "Aïcha Mballa;677000001\nPaul\npaul\nAwa");
		expect((await invites(code)).map((i) => i.nom)).toEqual([
			"Aïcha Mballa",
			"Aïcha Mballa",
			"Paul",
			"Awa",
		]);
		expect(await n.lire(`/evenements/${code}`)).toContain("2 doublons laissés de côté");
		const libre = await new Navigateur().envoyer(`/i/${code}`, { nom: "PAUL", reponse: "oui" });
		expect(libre.status).toBe(422);
	});
});

describe("commande et changement de forfait", () => {
	it("se règle par un acompte puis un solde, et le filigrane part au solde", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(80);
		expect(await n.lire(base)).toContain("3\u00A0500\u00A0FCFA");
		await regler(n, p, code, "acompte", 3500);
		expect(await etat(code)).toMatchObject({
			forfait_code: "essentiel",
			capacite: 80,
			prix: 7000,
			paye: 3500,
			paiement: "partially_paid",
			production: "",
		});
		expect(await new Navigateur().lire(`/i/${code}`)).toContain('class="filigrane"');
		await regler(n, p, code, "solde", 3500);
		expect(await etat(code)).toMatchObject({ paye: 7000, paiement: "paid" });
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain('class="filigrane"');
	});
	it("ne fait payer que la différence : 9 000 vers Premium, puis 4 000 vers Ultra Premium", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(80);
		await regler(n, p, code, "total", 7000);
		await n.envoyer(`${base}/nombre`, { nombre: "81" });
		const page = await n.lire(base);
		expect(page).toContain("Complément à payer");
		expect(page).toContain(fcfa(9000));
		// Rien ne change avant l'accord et le paiement.
		expect(await etat(code)).toMatchObject({ forfait_code: "essentiel", capacite: 80 });
		await regler(n, p, code, "complement", 9000);
		expect(await etat(code)).toMatchObject({ forfait_code: "premium", paye: 16_000 });
		await n.envoyer(`${base}/nombre`, { nombre: "201" });
		await regler(n, p, code, "complement", 4000);
		expect(await etat(code)).toMatchObject({
			forfait_code: "ultra",
			capacite: 1000,
			paye: 20_000,
			paiement: "paid",
		});
		const { transactions, historique } = await dossier(code);
		expect(transactions.map((t) => [t.nature, t.montant, t.devise, t.statut])).toEqual([
			["complement", 4000, "XAF", "paid"],
			["complement", 9000, "XAF", "paid"],
			["total", 7000, "XAF", "paid"],
		]);
		expect(historique.filter((h) => h.action === "Paiement reçu")).toHaveLength(3);
		expect(historique.filter((h) => h.action === "Nombre d'invités")).toHaveLength(2);
	});
	it("refuse l'ajout au-delà du forfait payé, avec le complément exact", async () => {
		const p = await proprietaire(),
			{ n, code } = await commander(80);
		await regler(n, p, code, "total", 7000);
		await env.DB.prepare(
			"INSERT INTO invites (evenement_id, jeton, nom, places, cherche) SELECT ?, 'plein' || value, 'Invité ' || value, 1, '' FROM json_each(?)",
		)
			.bind((await evenement(code)).id, JSON.stringify(Array.from({ length: 80 }, (_, k) => k)))
			.run();
		const r = await n.envoyer(`/evenements/${code}/invites/ajouter`, { nom: "Paul", places: "1" });
		expect(r.status).toBe(422);
		const page = await r.text();
		expect(page).toContain("Premium");
		expect(page).toContain(fcfa(16_000));
		expect(page).toContain(fcfa(9000));
		expect(await invites(code)).toHaveLength(80);
		// La liste ne peut pas être annoncée plus petite qu'elle n'est.
		await n.envoyer(`/evenements/${code}/forfait/nombre`, { nombre: "10" });
		expect((await etat(code)).nombre_invites).toBe(80);
	});
	it("ne rembourse rien quand le nombre d'invités baisse", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(200);
		await regler(n, p, code, "total", 16_000);
		await n.envoyer(`${base}/nombre`, { nombre: "30" });
		expect(await etat(code)).toMatchObject({
			forfait_code: "premium",
			paye: 16_000,
			rembourse: 0,
			paiement: "paid",
		});
	});
	it("ne croit pas le montant envoyé par le navigateur", async () => {
		const { n, code, base } = await commander(80);
		for (const [nature, vu] of [
			["total", 1],
			["acompte", 0],
			["solde", 7000],
			["complement", 0],
			["toString", 7000],
		] as const) {
			await payer(n, base, nature, vu);
		}
		const d = await dossier(code);
		expect(d.transactions).toEqual([]);
		expect(d.commande.forfait_code).toBe("decouverte");
	});
	it("ne note qu'une demande quand le client insiste, et n'active rien sans confirmation", async () => {
		const { n, code, base } = await commander(80);
		await payer(n, base, "total", 7000);
		const r = await payer(n, base, "total", 7000);
		const message = new URL(r.headers.get("Location")!).searchParams.get("text")!;
		expect(message).toContain(numero(await etat(code)));
		expect((await dossier(code)).transactions).toHaveLength(1);
		expect(await etat(code)).toMatchObject({ paiement: "pending", capacite: 25, paye: 0 });
	});
	it("reste privée", async () => {
		const { code, base } = await commander(80),
			autre = await organisateur();
		for (const r of [
			await autre.aller(base),
			await autre.envoyer(`${base}/nombre`, { nombre: "5" }),
			await payer(autre, base, "total", 7000),
			await autre.envoyer(`${base}/montage`, { avis: "valide" }),
		]) {
			expect(r.status).toBe(404);
		}
		expect((await new Navigateur().aller(base)).headers.get("Location")).toContain("/compte/");
		expect((await etat(code)).nombre_invites).toBe(80);
	});
});

describe("Flutterwave", () => {
	const secrets = env as unknown as Record<string, string | undefined>;
	/** Ce que Flutterwave répondrait pour chaque référence : rien tant que le client n'a pas tenté de payer. */
	const paiements = new Map<string, Record<string, unknown>>();
	let demandes: Array<{ url: string; corps?: Record<string, unknown>; cle: string | null }> = [];
	let panne = 0;
	beforeEach(() => {
		secrets["FLUTTERWAVE_SECRET_KEY"] = "FLWSECK-essai-X";
		secrets["FLUTTERWAVE_WEBHOOK_SECRET"] = "mot-secret";
		demandes = [];
		panne = 0;
		vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
			const adresse = String(url),
				corps =
					typeof init?.body === "string"
						? (JSON.parse(init.body) as Record<string, unknown>)
						: undefined;
			demandes.push({
				url: adresse,
				...(corps ? { corps } : null),
				cle: new Headers(init?.headers).get("Authorization"),
			});
			if (panne) {
				return new Response("panne", { status: panne });
			}
			if (corps) {
				return Response.json({
					status: "success",
					message: "Hosted Link",
					data: { link: `https://checkout.flutterwave.test/${String(corps["tx_ref"])}` },
				});
			}
			const data = paiements.get(new URL(adresse).searchParams.get("tx_ref")!);
			return data
				? Response.json({ status: "success", message: "Transaction fetched successfully", data })
				: Response.json(
						{ status: "error", message: "No transaction", data: null },
						{ status: 404 },
					);
		});
	});
	afterEach(() => {
		vi.restoreAllMocks();
		delete secrets["FLUTTERWAVE_SECRET_KEY"];
		delete secrets["FLUTTERWAVE_WEBHOOK_SECRET"];
	});

	const notifier = (t: Transaction, mot: string | null = "mot-secret", status = "successful") =>
		new Navigateur().aller("/paiements/flutterwave", {
			method: "POST",
			body: JSON.stringify({ event: "charge.completed", data: { tx_ref: t.reference, status } }),
			headers: { "Content-Type": "application/json", ...(mot ? { "verif-hash": mot } : null) },
		});
	async function ouvrir(nombre = 80, nature = "total", montant = 7000) {
		const x = await commander(nombre),
			r = await payer(x.n, x.base, nature, montant),
			[t] = (await dossier(x.code)).transactions;
		return { ...x, r, t };
	}
	const regle = (t: Transaction, champs: Record<string, unknown> = {}) =>
		paiements.set(t.reference, {
			id: 8_415_006,
			tx_ref: t.reference,
			flw_ref: "FLW-1",
			amount: t.montant,
			currency: "XAF",
			status: "successful",
			...champs,
		});

	it("ouvre sa page avec le montant du serveur, et reprend la même", async () => {
		const { n, base, code, r, t } = await ouvrir();
		expect(r.headers.get("Location")).toBe(`https://checkout.flutterwave.test/${t.reference}`);
		expect(demandes[0]).toMatchObject({
			url: "https://api.flutterwave.com/v3/payments",
			cle: "Bearer FLWSECK-essai-X",
			corps: {
				tx_ref: t.reference,
				amount: 7000,
				currency: "XAF",
				customer: { email: n.email },
				redirect_url: `${ORIGINE}${base}`,
			},
		});
		const encore = await payer(n, base, "total", 7000);
		expect(encore.headers.get("Location")).toBe(t.adresse);
		expect((await dossier(code)).transactions).toHaveLength(1);
	});
	it.each(["FLWSECK_TEST-abc-X", "autre-chose"])("refuse la clé %s", async (cle) => {
		secrets["FLUTTERWAVE_SECRET_KEY"] = cle;
		const { r, t } = await ouvrir();
		expect(r.headers.get("Location")).toContain("https://wa.me/");
		expect(t.prestataire).toBe("manuel");
		expect(demandes).toEqual([]);
		expect(await (await proprietaire()).lire("/admin/reglages")).toContain(
			"Une clé d&#39;essai est refusée",
		);
	});
	it("ne croit pas le retour du navigateur tant que Flutterwave ne confirme pas", async () => {
		const { n, base, code, t } = await ouvrir(),
			retour = `${base}?status=successful&tx_ref=${t.reference}&transaction_id=1`;
		expect(await n.lire(retour)).toContain("Nous attendons la confirmation");
		expect(await etat(code)).toMatchObject({ paiement: "pending", paye: 0, capacite: 25 });
		regle(t, { status: "pending" });
		await n.lire(retour);
		expect(await etat(code)).toMatchObject({ paiement: "pending", paye: 0 });
		regle(t);
		expect(await n.lire(retour)).toContain(`Paiement de ${fcfa(7000)} reçu`);
		expect(await etat(code)).toMatchObject({ paiement: "paid", paye: 7000, capacite: 80 });
		expect((await dossier(code)).transactions[0].transaction_externe).toBe("FLW-1");
	});
	it("active le forfait sur une notification authentique, une seule fois", async () => {
		const { code, t } = await ouvrir();
		regle(t);
		const reponses = await Promise.all([notifier(t), notifier(t)]);
		expect(reponses.map((r) => r.status)).toEqual([200, 200]);
		await notifier(t);
		const d = await dossier(code);
		expect(d.commande).toMatchObject({ paye: 7000, paiement: "paid", forfait_code: "essentiel" });
		expect(d.historique.filter((h) => h.action === "Paiement reçu")).toHaveLength(1);
	});
	it("refuse une notification sans le bon mot secret", async () => {
		const { code, t } = await ouvrir();
		regle(t);
		expect((await notifier(t, "autre")).status).toBe(401);
		expect((await notifier(t, null)).status).toBe(401);
		delete secrets["FLUTTERWAVE_WEBHOOK_SECRET"];
		expect((await notifier(t)).status).toBe(401);
		expect((await etat(code)).paye).toBe(0);
	});
	it("ne se fie pas au contenu de la notification, seulement à l'API", async () => {
		const { code, t } = await ouvrir();
		expect((await notifier(t)).status).toBe(200);
		expect(await etat(code)).toMatchObject({ paye: 0, paiement: "pending" });
	});
	it.each([
		["montant", { amount: 100 }],
		["devise", { currency: "NGN" }],
		["référence", { tx_ref: "autre" }],
	])("refuse un paiement dont la réalité diffère : %s", async (_, champs) => {
		const { code, t } = await ouvrir();
		vi.spyOn(console, "error").mockImplementation(() => {});
		regle(t, champs);
		await notifier(t);
		expect(await etat(code)).toMatchObject({ paye: 0, capacite: 25, paiement: "failed" });
	});
	it("note un refus sans rien activer, puis accepte une nouvelle tentative réussie", async () => {
		const { n, base, code, t } = await ouvrir();
		regle(t, { status: "failed" });
		const page = await n.lire(`${base}?tx_ref=${t.reference}`);
		expect(page).toContain("Le paiement n&#39;a pas abouti");
		expect(await etat(code)).toMatchObject({ paiement: "failed", paye: 0, capacite: 25 });
		// Sur la même page de Flutterwave, le client essaie un autre numéro.
		regle(t);
		await notifier(t);
		expect(await etat(code)).toMatchObject({ paiement: "paid", paye: 7000 });
	});
	it("classe un paiement abandonné depuis un jour", async () => {
		const { n, base, code, t } = await ouvrir();
		await env.DB.prepare("UPDATE transactions SET cree_le = cree_le - 90000000 WHERE id = ?")
			.bind(t.id)
			.run();
		await n.lire(base);
		expect((await etat(code)).paiement).toBe("failed");
		await payer(n, base, "total", 7000);
		expect((await dossier(code)).transactions).toHaveLength(2);
		expect((await etat(code)).paiement).toBe("pending");
	});
	it.each([502, 401])("sur une erreur %i, n'active ni ne classe rien", async (statut) => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		const { code, t } = await ouvrir();
		panne = statut;
		expect((await notifier(t)).status).toBe(503);
		expect((await dossier(code)).transactions[0].statut).toBe("pending");
		const autre = await commander(80),
			r = await payer(autre.n, autre.base, "total", 7000);
		expect(r.headers.get("Location")).toBe(autre.base);
		expect(await autre.n.lire(autre.base)).toContain("Rien n&#39;a été prélevé");
		expect((await etat(autre.code)).paiement).toBe("failed");
	});
	it("encaisse encore un paiement si l'événement a été supprimé entre-temps", async () => {
		const { n, code, t } = await ouvrir();
		await n.envoyer(`/evenements/${code}/supprimer`);
		regle(t);
		expect((await notifier(t)).status).toBe(200);
		const c = await env.DB.prepare("SELECT * FROM commandes WHERE id = ?")
			.bind(t.commande_id)
			.first();
		expect(c).toMatchObject({ evenement_id: null, titre: "Aïcha & Samuel", paye: 7000 });
	});
});

describe("administration des commandes et des tarifs", () => {
	const saisie = (champs: Record<string, string | Array<string>> = {}) => ({
		nom: "Essentiel",
		prix: "7000",
		min: "26",
		max: "80",
		photos: "1",
		corrections: "1",
		points: "Votre photo\nListe des invités",
		"droits[]": ["photo", "sans_filigrane", "liste", "rsvp"],
		actif: "1",
		...champs,
	});
	const idDe = async (code: string) => (await lireGrille()).find((f) => f.code === code)!.id;

	it("reste fermée aux clients", async () => {
		const { n, code } = await commander(80),
			{ id } = await etat(code),
			f = await idDe("essentiel");
		for (const r of [
			await n.aller("/admin/commandes"),
			await n.aller(`/admin/commandes/${id}`),
			await n.aller("/admin/tarifs"),
			await n.envoyer(`/admin/tarifs/${f}`, saisie({ prix: "1" })),
			await n.envoyer(`/admin/commandes/${id}/offrir`, { forfait: String(f) }),
			await n.envoyer(`/admin/commandes/${id}/encaisser`, { nature: "total" }),
		]) {
			expect(r.status).toBe(404);
		}
		expect((await etat(code)).capacite).toBe(25);
	});
	it("montre chaque commande et la retrouve par le message du client", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(80);
		const r = await payer(n, base, "total", 7000),
			message = new URL(r.headers.get("Location")!).searchParams.get("text")!,
			c = await etat(code);
		const liste_ = await p.lire(`/admin/commandes?q=${encodeURIComponent(message)}`);
		expect(liste_).toContain(`/admin/commandes/${c.id}"`);
		expect(liste_).toContain("1 commande<");
		for (const filtre of ["a_confirmer", "solde", "montage", "devis"]) {
			expect((await p.aller(`/admin/commandes?filtre=${filtre}`)).status, filtre).toBe(200);
		}
		expect(await p.lire("/admin/commandes?filtre=a_confirmer")).toContain(numero(c));
		const fiche = await p.lire(`/admin/commandes/${c.id}`);
		expect(fiche).toContain("Paiement reçu");
		expect(fiche).toContain(n.email);
	});
	it("change le nombre d'invités et recalcule le forfait à prendre", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(80),
			{ id } = await etat(code);
		const r = await p.envoyer(`/admin/commandes/${id}/nombre`, { nombre: "150" });
		expect(await p.lire(r.headers.get("Location")!)).toContain("forfait Premium à proposer");
		expect(await n.lire(base)).toContain(fcfa(16_000));
		expect((await etat(code)).capacite).toBe(25);
	});
	it("propose un devis au-delà de 1 000 invités", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(1500),
			{ id } = await etat(code);
		expect(await p.lire("/admin/commandes?filtre=devis")).toContain(`/admin/commandes/${id}"`);
		await p.envoyer(`/admin/commandes/${id}/devis`, { capacite: "1500", prix: "45000" });
		expect(await n.lire(base)).toContain(fcfa(45_000));
		await regler(n, p, code, "total", 45_000);
		expect(await etat(code)).toMatchObject({
			forfait_code: "sur_mesure",
			capacite: 1500,
			paye: 45_000,
			paiement: "paid",
		});
	});
	it("note un remboursement partiel, puis total, sans toucher aux invités", async () => {
		const p = await proprietaire(),
			{ n, code } = await commander(80);
		await regler(n, p, code, "total", 7000);
		await n.envoyer(`/evenements/${code}/invites/ajouter`, { nom: "Awa", places: "1" });
		const { commande, transactions } = await dossier(code);
		const rendre = (montant: number) =>
			p.envoyer(`/admin/commandes/${commande.id}/remboursement`, {
				transaction: String(transactions[0].id),
				montant: String(montant),
			});
		await rendre(8000);
		expect((await etat(code)).rembourse).toBe(0);
		await rendre(2000);
		expect(await etat(code)).toMatchObject({
			paye: 5000,
			rembourse: 2000,
			paiement: "partially_refunded",
			forfait_code: "essentiel",
		});
		await rendre(5000);
		expect(await etat(code)).toMatchObject({
			paye: 0,
			paiement: "refunded",
			forfait_code: "decouverte",
			capacite: 25,
		});
		expect((await dossier(code)).transactions[0].statut).toBe("refunded");
		expect(await invites(code)).toHaveLength(1);
	});
	it("garde l'ancien prix des commandes payées quand la grille change", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(80),
			neuve = await commander(80),
			adresse = `/admin/tarifs/${await idDe("essentiel")}`;
		await regler(n, p, code, "acompte", 3500);
		const r = await p.envoyer(adresse, saisie({ nom: "Confort", prix: "9000" }));
		expect(r.status).toBe(303);
		try {
			expect(await etat(code)).toMatchObject({ forfait_nom: "Essentiel", prix: 7000 });
			expect(await n.lire(base)).toContain(`Payer le solde : ${fcfa(3500)}`);
			expect(await neuve.n.lire(neuve.base)).toContain(fcfa(9000));
			expect(await new Navigateur().lire("/tarifs")).toContain("Confort");
		} finally {
			await p.envoyer(adresse, saisie());
		}
	});
	it("refuse une grille incohérente", async () => {
		const p = await proprietaire(),
			essentiel = await idDe("essentiel"),
			gratuit = await idDe("decouverte");
		for (const [champs, texte] of [
			[{ max: "81" }, "Chevauche Premium"],
			[{ min: "25" }, "Chevauche Découverte"],
			[{ prix: "0" }, "Indiquez un prix"],
			[{ prix: "70,5" }, "Indiquez un prix"],
			[{ min: "80", max: "30" }, "au moins égal au minimum"],
			[{ nom: "" }, "Entre 1 et 40"],
			[{ points: " " }, "Entre 1 et 20 lignes"],
		] as const) {
			const r = await p.envoyer(`/admin/tarifs/${essentiel}`, saisie(champs));
			expect(r.status, texte).toBe(422);
			expect(await r.text()).toContain(texte);
		}
		// Le forfait gratuit le reste, quoi qu'on envoie.
		await p.envoyer(
			`/admin/tarifs/${gratuit}`,
			saisie({ nom: "Découverte", min: "1", max: "25", prix: "500", actif: "", "droits[]": [] }),
		);
		expect(forfaitPour(await lireGrille(), 10)).toMatchObject({ code: "decouverte", prix: 0 });
	});
	it("met sur devis la tranche d'un forfait inactif", async () => {
		const p = await proprietaire(),
			adresse = `/admin/tarifs/${await idDe("essentiel")}`;
		await p.envoyer(adresse, saisie({ actif: "" }));
		try {
			expect(forfaitPour(await lireGrille(), 50)).toBeNull();
			expect(await new Navigateur().lire("/tarifs")).not.toContain("<h2>Essentiel</h2>");
		} finally {
			await p.envoyer(adresse, saisie());
		}
	});
	it("règle l'acompte et le moyen de paiement hors ligne", async () => {
		const p = await proprietaire(),
			{ n, base } = await commander(80);
		await p.envoyer("/admin/reglages", { acompte: "30", paiement: "Orange Money : <Awa>" });
		const page = await n.lire(base);
		expect(page).toContain(fcfa(2100));
		expect(page).toContain("Orange Money : &lt;Awa&gt;");
		await p.envoyer("/admin/reglages", { acompte: "100", paiement: "" });
		expect(await n.lire(base)).not.toContain("Payer l&#39;acompte");
		expect((await p.envoyer("/admin/reglages", { acompte: "5", paiement: "" })).status).toBe(422);
		await p.envoyer("/admin/reglages", { acompte: "50", paiement: "" });
	});
});
