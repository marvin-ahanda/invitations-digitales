import { env } from "cloudflare:workers";
import { describe, expect, it, vi } from "vite-plus/test";
import { NOM_TRACE } from "../src/affiches/pieces.tsx";
import { bilan, fcfa, forfaitPour, lireGrille, lireNombre, numero } from "../src/forfaits.ts";
import { jour } from "../src/modele.ts";
import {
	accorder,
	avecGratuit,
	carton,
	creer,
	dossier,
	evenement,
	grille,
	inviter,
	invites,
	Navigateur,
	organisateur,
	ORIGINE,
	proprietaire,
} from "./outils.ts";
import { fauxSaspay, secrets } from "./saspay.ts";

/** Une nouvelle commande, pour ce nombre d'invités. */
async function commander(nombre: number, n?: Navigateur) {
	const client = n ?? (await organisateur()),
		code = await creer(client, { nombre: String(nombre) }, true, "apercu");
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

/** Où s'arrête le plus grand forfait. */
const plafonner = (max: number) =>
	env.DB.prepare("UPDATE forfaits SET max_invites = ? WHERE code = 'ultra'").bind(max).run();

describe("forfait selon le nombre d'invités", () => {
	it.each([
		[1, "essentiel", 7000],
		[60, "essentiel", 7000],
		[61, "premium", 10_000],
		[100, "premium", 10_000],
		[101, "ultra", 16_500],
		[1001, "ultra", 16_500],
		[100_000, "ultra", 16_500],
	])("%i invités : %s, %i FCFA", async (nombre, code, prix) => {
		expect(forfaitPour(await lireGrille(), nombre)).toMatchObject({ code, prix });
	});
	it("devis personnalisé quand la grille s'arrête avant", async () => {
		await plafonner(1000);
		try {
			const grille = await lireGrille();
			expect(forfaitPour(grille, 1001)).toBeNull();
			const { n, code, base } = await commander(1001);
			expect(bilan(await etat(code), grille, 50)).toMatchObject({ surDevis: true, choix: [] });
			const page = await n.lire(base);
			expect(page).toContain("Demander un devis personnalisé");
			expect(page).toContain(`https://wa.me/${env.WHATSAPP}`);
			expect((await payer(n, base, "total", 16_500)).status).toBe(303);
			expect((await dossier(code)).transactions).toEqual([]);
			for (const adresse of ["/", "/tarifs"]) {
				expect(await new Navigateur().lire(adresse)).toContain("Plus de 1\u00A0000\u00A0invités");
			}
		} finally {
			await plafonner(100_000);
		}
	});
	it("refuse un nombre qui n'en est pas un", async () => {
		expect(["0", "-3", "2,5", "abc", "", "100001"].map(lireNombre)).toEqual(
			Array.from({ length: 6 }, () => null),
		);
		expect(lireNombre("1 000")).toBe(1000);
	});
	it("part du plus petit forfait quand le formulaire n'en dit rien", async () => {
		for (const nombre of ["", "0"]) {
			const { commande } = await dossier(
				await creer(await organisateur(), { nombre }, false, "apercu"),
			);
			expect(commande).toMatchObject({ nombre_invites: 60, prix: 0, capacite: 0 });
		}
		await avecGratuit(async () => {
			const code = await creer(await organisateur(), { nombre: "" }, false, "apercu");
			expect((await dossier(code)).commande).toMatchObject({ nombre_invites: 25, prix: 0 });
		});
	});
	it("montre le carton après la création, ou mène au forfait quand un gratuit est en vente", async () => {
		const n = await organisateur();
		const suite = async (nombre: string, dans: number) =>
			(
				await n.envoyer(
					"/evenements/nouveau",
					carton({ nombre, date: jour(dans), titre: `Essai ${dans}`, lieu: `Salle ${dans}` }),
				)
			).headers.get("Location")!;
		expect(await suite("20", 20)).toMatch(/^\/i\/\w{10}$/);
		await avecGratuit(async () => {
			expect(await suite("25", 25)).toMatch(/^\/evenements\/\w{10}$/);
			expect(await suite("26", 30)).toMatch(/^\/evenements\/\w{10}\/forfait$/);
		});
	});
});

describe("carton sans forfait", () => {
	it("se voit en entier par son auteur seul, et ne se publie pas", async () => {
		const { n, code, base } = await commander(40);
		expect(await etat(code)).toMatchObject({
			forfait_code: "apercu",
			forfait_id: null,
			capacite: 0,
			prix: 0,
			paiement: "unpaid",
		});
		expect(await evenement(code)).toMatchObject({ capacite: 0, publie: 0 });
		const r = await n.envoyer(`/evenements/${code}/publier`);
		expect(r.headers.get("Location")).toBe(base);
		expect((await evenement(code)).publie).toBe(0);
		expect((await new Navigateur().aller(`/i/${code}`)).status).toBe(404);
		// Lui le voit, avec le filigrane.
		expect(await n.lire(`/i/${code}`)).toContain(NOM_TRACE.trace);
		const page = await n.lire(`/evenements/${code}`);
		expect(page).toContain("Votre carton est prêt à partir");
		expect(page).not.toContain(`action="/evenements/${code}/publier"`);
		const forfait = await n.lire(base);
		expect(forfait).toContain("Votre carton est prêt");
		expect(forfait).toContain("Non payé");
		expect(forfait).toContain(`Payer l&#39;acompte : ${fcfa(3500)}`);
		expect(await n.lire("/evenements")).toContain("Prenez votre forfait pour l&#39;envoyer");
	});
	it("n'accepte ni invité ni réponse", async () => {
		const { n, code, base } = await commander(40);
		for (const r of [
			await n.envoyer(`/evenements/${code}/invites/ajouter`, { nom: "Awa", places: "1" }),
			await n.envoyer(`/evenements/${code}/invites/importer`, { liste: "Awa" }),
		]) {
			expect(r.headers.get("Location")).toBe(base);
		}
		await new Navigateur().envoyer(`/i/${code}`, { nom: "Awa", reponse: "oui", presents: "1" });
		expect(await invites(code)).toEqual([]);
	});
	it("se publie dès le paiement, depuis la page du forfait", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(40);
		await regler(n, p, code, "acompte", 3500);
		expect(await n.lire(base)).toContain(`action="/evenements/${code}/publier"`);
		await n.envoyer(`/evenements/${code}/publier`);
		expect((await new Navigateur().aller(`/i/${code}`)).status).toBe(200);
		expect(await n.lire(base)).not.toContain(`action="/evenements/${code}/publier"`);
	});
	it("peut prendre un forfait plus grand pour ses fonctions", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(40);
		const page = await n.lire(base);
		expect(page).toContain("Envie de plus");
		expect(page).toContain('name="nombre" value="101"');
		await n.envoyer(`${base}/nombre`, { nombre: "101" });
		await regler(n, p, code, "total", 16_500);
		expect(await etat(code)).toMatchObject({ forfait_nom: "Prestige", capacite: 100_000 });
		expect(await n.lire(base)).not.toContain("Envie de plus");
		expect(await n.lire(`/evenements/${code}`)).toContain("Invités illimités");
	});
});

describe("page des tarifs", () => {
	it("montre les trois offres et leurs prix, sans compte", async () => {
		const page = await new Navigateur().lire("/tarifs");
		for (const x of [
			"<h2>Essentiel</h2>",
			"<h2>Premium</h2>",
			"<h2>Prestige</h2>",
			"7\u00A0000 <small>FCFA",
			"10\u00A0000 <small>FCFA",
			"16\u00A0500 <small>FCFA",
			"Jusqu&#39;à 60\u00A0invités",
			"Jusqu&#39;à 100\u00A0invités",
			"Invités illimités",
			"Paiement unique, sans abonnement",
			"/evenements/nouveau?invites=101",
		]) {
			expect(page).toContain(x);
		}
		expect(page).not.toContain("Découverte");
		expect(page).not.toContain("Plus de ");
		// Premium, et lui seul.
		expect(page.match(/Le plus populaire/g)).toHaveLength(1);
		expect(page).toMatch(/Le plus populaire<\/p><h2>Premium/);
		const comparer = await new Navigateur().lire("/tarifs/comparer");
		expect(comparer).toContain("Contrôle des entrées");
		expect(comparer).toContain("Illimités");
	});
	it("donne à chaque offre tout ce que comprend la précédente", async () => {
		const [e, p, u] = (await lireGrille()).map((f) => f.contenu.droits as Array<string>);
		expect(p).toEqual(expect.arrayContaining(e));
		expect(u).toEqual(expect.arrayContaining(p));
		expect([e.length, p.length, u.length]).toEqual([5, 9, 14]);
	});
	it("n'est jamais annoncé dans le formulaire d'un nouveau carton", async () => {
		for (const n of [new Navigateur(), await organisateur()]) {
			const page = await n.lire("/evenements/nouveau?type=mariage&invites=101"),
				formulaire = page.slice(page.indexOf('id="editeur"'));
			expect(formulaire).not.toMatch(/forfait|FCFA|tarif|payer|payant|gratuit/i);
			expect(formulaire).not.toContain("Nombre d&#39;invités");
			// Le forfait choisi sur la page des tarifs reste retenu, sans se voir.
			expect(formulaire).toContain('<input type="hidden" name="nombre" value="101"/>');
		}
	});
});

describe("forfait gratuit, si le propriétaire du site le remet en vente", () => {
	it("ne demande aucun paiement et partage un carton commun", async () => {
		let x!: Awaited<ReturnType<typeof commander>>;
		await avecGratuit(async () => {
			x = await commander(25);
		});
		const { n, code, base } = x;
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
		expect(await new Navigateur().lire(`/i/${code}`)).toContain(NOM_TRACE.trace);
	});
	it("ferme côté serveur ce qu'il ne comprend pas", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "decouverte"),
			base = `/evenements/${code}/forfait`;
		const e = `/evenements/${code}`;
		for (const r of [
			await n.aller(`${e}/invites/ajouter`),
			await n.envoyer(`${e}/invites/ajouter`, { nom: "Awa", places: "1" }),
			await n.envoyer(`${e}/invites/importer`, { liste: "Awa" }),
			await n.aller(`${e}/invites/export.csv`),
			await n.aller(`${e}/statistiques.csv`),
			await n.aller(`${e}/qr.svg`),
			await n.aller(`${e}/entree`),
			await n.aller(`${e}/galerie`),
		]) {
			expect(r.status).toBe(303);
			expect(r.headers.get("Location")).toBe(base);
		}
		expect(await invites(code)).toEqual([]);
	});
	it("reçoit les réponses des invités par le lien commun, jusqu'à 25 personnes", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "decouverte"),
			repondre = (nom: string, presents: string) =>
				new Navigateur().envoyer(`/i/${code}`, { nom, reponse: "oui", presents });
		await repondre("Paul", "10");
		await repondre("Awa", "10");
		expect(await (await repondre("Zoé", "6")).text()).toContain("Il ne reste que 5 places");
		await repondre("Zoé", "5");
		expect(await (await repondre("Léa", "1")).text()).toContain("La liste est complète");
		expect((await invites(code)).map((i) => [i.nom, i.presents])).toEqual([
			["Paul", 10],
			["Awa", 10],
			["Zoé", 5],
		]);
		// L'organisateur les voit et peut en retirer une, sans la liste des forfaits payants.
		const page = await n.lire(`/evenements/${code}`);
		for (const nom of ["Paul", "Awa", "Zoé"]) {
			expect(page).toContain(nom);
		}
		const [paul] = await invites(code);
		await n.envoyer(`/evenements/${code}/invites/${paul.id}/supprimer`);
		expect(await invites(code)).toHaveLength(2);
	});
});

describe("droits de chaque forfait", () => {
	it.each([
		["essentiel", [303, 200, 303, 303]],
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
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain(NOM_TRACE.trace);
	});
	it("réserve les accompagnateurs à Premium et Prestige", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "essentiel"),
			ajout = `/evenements/${code}/invites/ajouter`;
		const r = await n.envoyer(ajout, { nom: "Awa", places: "2" });
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("une personne par invitation");
		expect((await n.envoyer(ajout, { nom: "Awa", places: "1" })).status).toBe(303);
		await accorder(code, "premium");
		expect((await n.envoyer(ajout, { nom: "Paul", places: "2" })).status).toBe(303);
	});
	it("donne un QR code à chaque invité en Prestige seulement", async () => {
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
			code = await creer(n),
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
			{ n, code, base } = await commander(60);
		expect(await n.lire(base)).toContain("3\u00A0500\u00A0FCFA");
		await regler(n, p, code, "acompte", 3500);
		expect(await etat(code)).toMatchObject({
			forfait_code: "essentiel",
			capacite: 60,
			prix: 7000,
			paye: 3500,
			paiement: "partially_paid",
			production: "received",
		});
		await n.envoyer(`/evenements/${code}/publier`);
		expect(await new Navigateur().lire(`/i/${code}`)).toContain(NOM_TRACE.trace);
		await regler(n, p, code, "solde", 3500);
		expect(await etat(code)).toMatchObject({ paye: 7000, paiement: "paid" });
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain(NOM_TRACE.trace);
	});
	it("ne fait payer que la différence : 3 000 vers Premium, puis 6 500 vers Prestige", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(60);
		await regler(n, p, code, "total", 7000);
		await n.envoyer(`${base}/nombre`, { nombre: "61" });
		const page = await n.lire(base);
		expect(page).toContain("Complément à payer");
		expect(page).toContain(fcfa(3000));
		// Rien ne change avant l'accord et le paiement.
		expect(await etat(code)).toMatchObject({ forfait_code: "essentiel", capacite: 60 });
		await regler(n, p, code, "complement", 3000);
		expect(await etat(code)).toMatchObject({ forfait_code: "premium", paye: 10_000 });
		await n.envoyer(`${base}/nombre`, { nombre: "101" });
		await regler(n, p, code, "complement", 6500);
		expect(await etat(code)).toMatchObject({
			forfait_code: "ultra",
			capacite: 100_000,
			paye: 16_500,
			paiement: "paid",
		});
		const { transactions, historique } = await dossier(code);
		expect(transactions.map((t) => [t.nature, t.montant, t.devise, t.statut])).toEqual([
			["complement", 6500, "XAF", "paid"],
			["complement", 3000, "XAF", "paid"],
			["total", 7000, "XAF", "paid"],
		]);
		expect(historique.filter((h) => h.action === "Paiement reçu")).toHaveLength(3);
		expect(historique.filter((h) => h.action === "Nombre d'invités")).toHaveLength(2);
	});
	it("refuse l'ajout au-delà du forfait payé, avec le complément exact", async () => {
		const p = await proprietaire(),
			{ n, code } = await commander(60);
		await regler(n, p, code, "total", 7000);
		await env.DB.prepare(
			"INSERT INTO invites (evenement_id, jeton, nom, places, cherche) SELECT ?, 'plein' || value, 'Invité ' || value, 1, '' FROM json_each(?)",
		)
			.bind((await evenement(code)).id, JSON.stringify(Array.from({ length: 60 }, (_, k) => k)))
			.run();
		const r = await n.envoyer(`/evenements/${code}/invites/ajouter`, { nom: "Paul", places: "1" });
		expect(r.status).toBe(422);
		const page = await r.text();
		expect(page).toContain("Premium");
		expect(page).toContain(fcfa(10_000));
		expect(page).toContain(fcfa(3000));
		expect(await invites(code)).toHaveLength(60);
		// La liste ne peut pas être annoncée plus petite qu'elle n'est.
		await n.envoyer(`/evenements/${code}/forfait/nombre`, { nombre: "10" });
		expect((await etat(code)).nombre_invites).toBe(60);
	});
	it("ne rembourse rien quand le nombre d'invités baisse", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(100);
		await regler(n, p, code, "total", 10_000);
		await n.envoyer(`${base}/nombre`, { nombre: "30" });
		expect(await etat(code)).toMatchObject({
			forfait_code: "premium",
			paye: 10_000,
			rembourse: 0,
			paiement: "paid",
		});
	});
	it("ne croit pas le montant envoyé par le navigateur", async () => {
		const { n, code, base } = await commander(60);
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
		expect(d.commande.forfait_code).toBe("apercu");
	});
	it("ne note qu'une demande quand le client insiste, et n'active rien sans confirmation", async () => {
		const { n, code, base } = await commander(60);
		await payer(n, base, "total", 7000);
		const r = await payer(n, base, "total", 7000);
		const message = new URL(r.headers.get("Location")!).searchParams.get("text")!;
		expect(message).toContain(numero(await etat(code)));
		expect((await dossier(code)).transactions).toHaveLength(1);
		expect(await etat(code)).toMatchObject({ paiement: "pending", capacite: 0, paye: 0 });
	});
	it("reste privée", async () => {
		const { code, base } = await commander(60),
			autre = await organisateur();
		for (const r of [
			await autre.aller(base),
			await autre.envoyer(`${base}/nombre`, { nombre: "5" }),
			await payer(autre, base, "total", 7000),
			await autre.envoyer(`/evenements/${code}/validation`, { choix: "accepter" }),
		]) {
			expect(r.status).toBe(404);
		}
		expect((await new Navigateur().aller(base)).headers.get("Location")).toContain("/compte/");
		expect((await etat(code)).nombre_invites).toBe(60);
	});
});

describe("SasPay", () => {
	const s = fauxSaspay();
	async function ouvrir(nombre = 60, nature = "total", montant = 7000) {
		const x = await commander(nombre),
			r = await payer(x.n, x.base, nature, montant),
			[t] = (await dossier(x.code)).transactions;
		return { ...x, r, t };
	}

	it("ouvre sa page avec le montant du serveur, et reprend la même", async () => {
		const { n, base, code, r, t } = await ouvrir();
		expect(r.headers.get("Location")).toBe(`https://pay.saspay.test/${t.session}`);
		expect(s.demandes[0]).toMatchObject({
			url: "https://api.saspay.me/api/v1/checkout-sessions/",
			cle: "Bearer sk_live_essai",
			corps: {
				amount: "7000.00",
				currency: "XAF",
				customer_email: n.email,
				return_url: `${ORIGINE}${base}?paiement=${t.reference}`,
			},
		});
		const encore = await payer(n, base, "total", 7000);
		expect(encore.headers.get("Location")).toBe(t.adresse);
		expect((await dossier(code)).transactions).toHaveLength(1);
	});
	it.each(["sk_test_essai", "autre-chose"])("refuse la clé %s", async (cle) => {
		secrets["SASPAY_SECRET_KEY"] = cle;
		const { r, t } = await ouvrir();
		expect(r.headers.get("Location")).toContain("https://wa.me/");
		expect(t.prestataire).toBe("manuel");
		expect(s.demandes).toEqual([]);
		expect(await (await proprietaire()).lire("/admin/reglages")).toContain(
			"elle doit commencer par sk_live_",
		);
	});
	it("ferme la page de paiement au bout d'un jour", async () => {
		const { t } = await ouvrir();
		expect(Date.parse(String(s.demandes[0].corps!["expires_at"])) - t.cree_le).toBe(86_400_000);
	});
	it("reconnaît le paiement dans une vraie notification, qui ne cite pas la page de paiement", async () => {
		const { code, t } = await ouvrir();
		s.changer(t, { status: "PAID", transaction_status: "SUCCESS" });
		// Celle d'une autre application du même compte, ou du bouton d'essai, ne gêne pas.
		s.demandes = [];
		expect(
			(await s.notifier('{"event":"webhook.test"}', { evenement: "webhook.test" })).status,
		).toBe(200);
		expect(s.demandes).toEqual([]);
		const corps = {
			id: "7c1a",
			reference: "TXN-2026-000456",
			status: "SUCCESS",
			amount: "7000.00",
		};
		const r = await s.notifier(JSON.stringify({ event: "transaction.success", data: corps }));
		expect(r.status).toBe(200);
		expect(await etat(code)).toMatchObject({ paye: 7000, paiement: "paid" });
	});
	it("ne croit pas le retour du navigateur tant que SasPay ne confirme pas", async () => {
		const { n, base, code, t } = await ouvrir();
		const attente = await n.lire(`${base}?paiement=${t.reference}&status=PAID`);
		expect(attente).toContain("Nous attendons la confirmation");
		expect(await etat(code)).toMatchObject({ paiement: "pending", paye: 0, capacite: 0 });
		s.changer(t, { status: "PAID", transaction_status: "SUCCESS", transaction_id: "TX-1" });
		const page = await n.lire(`${base}?paiement=${t.reference}`);
		expect(page).toContain(`Paiement de ${fcfa(7000)} reçu`);
		expect(await etat(code)).toMatchObject({ paiement: "paid", paye: 7000, capacite: 60 });
		expect((await dossier(code)).transactions[0].transaction_externe).toBe("TX-1");
	});
	it("active le forfait sur une notification signée, une seule fois", async () => {
		const { code, t } = await ouvrir();
		s.changer(t, { status: "PAID" });
		const corps = JSON.stringify({ event: "checkout.paid", data: { id: t.session } });
		const reponses = await Promise.all([s.notifier(corps), s.notifier(corps)]);
		expect(reponses.map((r) => r.status)).toEqual([200, 200]);
		await s.notifier(corps);
		const d = await dossier(code);
		expect(d.commande).toMatchObject({ paye: 7000, paiement: "paid", forfait_code: "essentiel" });
		expect(d.historique.filter((h) => h.action === "Paiement reçu")).toHaveLength(1);
	});
	it("refuse une notification mal signée, trop vieille ou sans secret", async () => {
		const { code, t } = await ouvrir();
		s.changer(t, { status: "PAID" });
		const corps = JSON.stringify({ data: { id: t.session, status: "PAID" } });
		expect((await s.notifier(corps, { secret: "autre" })).status).toBe(401);
		expect((await s.notifier(corps, { age: 600 })).status).toBe(401);
		const nue = await new Navigateur().aller("/paiements/saspay", { method: "POST", body: corps });
		expect(nue.status).toBe(401);
		delete secrets["SASPAY_WEBHOOK_SECRET"];
		expect((await s.notifier(corps)).status).toBe(401);
		expect((await etat(code)).paye).toBe(0);
	});
	it("ne se fie pas au contenu de la notification, seulement à l'API", async () => {
		const { code, t } = await ouvrir();
		const r = await s.notifier(JSON.stringify({ data: { id: t.session, status: "PAID" } }));
		expect(r.status).toBe(200);
		expect(await etat(code)).toMatchObject({ paye: 0, paiement: "pending" });
	});
	it.each([
		["montant", { amount: "100.00" }],
		["devise", { currency: "USD" }],
	])("refuse un paiement dont la réalité diffère : %s", async (_, champs) => {
		const { code, t } = await ouvrir();
		vi.spyOn(console, "error").mockImplementation(() => {});
		s.changer(t, { status: "PAID", ...champs });
		await s.notifier(JSON.stringify({ id: t.session }));
		expect(await etat(code)).toMatchObject({ paye: 0, capacite: 0, paiement: "failed" });
	});
	it.each(["FAILED", "CANCELLED", "EXPIRED"])(
		"note un paiement %s, sans rien activer",
		async (status) => {
			const { n, base, code, t } = await ouvrir();
			s.changer(t, { status });
			const page = await n.lire(`${base}?paiement=${t.reference}`);
			expect(page).toContain("Le paiement n&#39;a pas abouti");
			expect(await etat(code)).toMatchObject({ paiement: "failed", paye: 0, capacite: 0 });
			// Il peut recommencer.
			await payer(n, base, "total", 7000);
			expect((await dossier(code)).transactions).toHaveLength(2);
			expect((await etat(code)).paiement).toBe("pending");
		},
	);
	it("annonce une panne sans rien activer, et fait renvoyer la notification", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		const { code, t } = await ouvrir();
		s.enPanne = true;
		expect((await s.notifier(JSON.stringify({ id: t.session }))).status).toBe(503);
		expect((await dossier(code)).transactions[0].statut).toBe("pending");
		const autre = await commander(60),
			r = await payer(autre.n, autre.base, "total", 7000);
		expect(r.headers.get("Location")).toBe(autre.base);
		expect(await autre.n.lire(autre.base)).toContain("Rien n&#39;a été prélevé");
		expect((await etat(autre.code)).paiement).toBe("failed");
	});
	it("encaisse encore un paiement si l'événement a été supprimé entre-temps", async () => {
		const { n, code, t } = await ouvrir();
		await n.envoyer(`/evenements/${code}/supprimer`);
		s.changer(t, { status: "PAID" });
		expect((await s.notifier(JSON.stringify({ id: t.session }))).status).toBe(200);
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
		min: "1",
		max: "60",
		photos: "1",
		corrections: "1",
		points: "Votre photo\nListe des invités",
		"droits[]": ["photo", "sans_filigrane", "liste", "rsvp"],
		actif: "1",
		...champs,
	});
	const idDe = async (code: string) => (await grille()).find((f) => f.code === code)!.id;

	it("reste fermée aux clients", async () => {
		const { n, code } = await commander(60),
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
		expect((await etat(code)).capacite).toBe(0);
	});
	it("montre chaque commande et la retrouve par le message du client", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(60);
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
			{ n, code, base } = await commander(60),
			{ id } = await etat(code);
		const r = await p.envoyer(`/admin/commandes/${id}/nombre`, { nombre: "90" });
		expect(await p.lire(r.headers.get("Location")!)).toContain("forfait Premium à proposer");
		expect(await n.lire(base)).toContain(fcfa(10_000));
		expect((await etat(code)).capacite).toBe(0);
	});
	it("propose un devis au-delà de la grille", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(1500),
			{ id } = await etat(code);
		await plafonner(1000);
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
		await plafonner(100_000);
	});
	it("note un remboursement partiel, puis total, sans toucher aux invités", async () => {
		const p = await proprietaire(),
			{ n, code } = await commander(60);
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
			forfait_code: "apercu",
			capacite: 0,
		});
		expect((await dossier(code)).transactions[0].statut).toBe("refunded");
		expect(await invites(code)).toHaveLength(1);
	});
	it("garde l'ancien prix des commandes payées quand la grille change", async () => {
		const p = await proprietaire(),
			{ n, code, base } = await commander(60),
			neuve = await commander(60),
			adresse = `/admin/tarifs/${await idDe("essentiel")}`;
		await regler(n, p, code, "acompte", 3500);
		const r = await p.envoyer(adresse, saisie({ nom: "Confort", prix: "9000" }));
		expect(r.status).toBe(303);
		try {
			expect(await etat(code)).toMatchObject({ forfait_nom: "Essentiel", prix: 7000 });
			expect(await n.lire(base)).toContain(`Payer le solde : ${fcfa(3500)}`);
			expect(await neuve.n.lire(neuve.base)).toContain(fcfa(9000));
			for (const page of ["/tarifs", "/"]) {
				expect(await new Navigateur().lire(page)).toContain("Confort");
			}
		} finally {
			await p.envoyer(adresse, saisie());
		}
	});
	it("refuse une grille incohérente", async () => {
		const p = await proprietaire(),
			essentiel = await idDe("essentiel"),
			gratuit = await idDe("decouverte");
		for (const [champs, texte] of [
			[{ max: "61" }, "Chevauche Premium, de 61 à 100 invités"],
			[{ max: "101" }, "Chevauche Premium"],
			[{ accroche: "x".repeat(61) }, "60 caractères au plus"],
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
		// Le forfait gratuit le reste, quoi qu'on envoie, et ne revient en vente que sur une tranche libre.
		const gratuite = (actif: string, max: string) =>
			p.envoyer(
				`/admin/tarifs/${gratuit}`,
				saisie({ nom: "Découverte", min: "1", max, prix: "500", actif, "droits[]": [] }),
			);
		expect(await (await gratuite("1", "25")).text()).toContain("Chevauche Essentiel");
		expect((await gratuite("", "25")).status).toBe(303);
		expect((await grille()).find((f) => f.code === "decouverte")).toMatchObject({
			prix: 0,
			actif: false,
		});
	});
	it("garde la phrase d'une offre, et montre celle que l'administration écrit", async () => {
		const p = await proprietaire(),
			adresse = `/admin/tarifs/${await idDe("essentiel")}`;
		await p.envoyer(adresse, saisie({ accroche: "Simple <et> beau" }));
		expect(await new Navigateur().lire("/tarifs")).toContain("Simple &lt;et&gt; beau");
		await p.envoyer(adresse, saisie());
	});
	it("retire du site un carton entièrement remboursé", async () => {
		const p = await proprietaire(),
			{ n, code } = await commander(60);
		await regler(n, p, code, "total", 7000);
		await n.envoyer(`/evenements/${code}/publier`);
		expect((await new Navigateur().aller(`/i/${code}`)).status).toBe(200);
		const { commande, transactions } = await dossier(code);
		await p.envoyer(`/admin/commandes/${commande.id}/remboursement`, {
			transaction: String(transactions[0].id),
			montant: "7000",
		});
		expect(await evenement(code)).toMatchObject({ publie: 0, capacite: 0 });
		expect((await new Navigateur().aller(`/i/${code}`)).status).toBe(404);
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
			{ n, base } = await commander(60);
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
