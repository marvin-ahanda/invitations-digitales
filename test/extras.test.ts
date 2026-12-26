/** Musique personnalisée et invitation en vidéo : commandées et payées à part, puis faites par le propriétaire du site. */
import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { MAX_EXTRAS } from "../src/commandes-extras.ts";
import type { Extra, Genre } from "../src/extras.ts";
import { fcfa, numero } from "../src/forfaits.ts";
import type { Champs } from "./outils.ts";
import { creer, dossier, evenement, Navigateur, organisateur, proprietaire } from "./outils.ts";
import { fauxSaspay } from "./saspay.ts";

const SOUHAITS = "Jean et Pauline se sont connus à Kribi.";
const demande = (champs: Champs = {}): Champs => ({
	"genre[]": ["musique", "video"],
	musique_style: "Makossa",
	musique_souhaits: SOUHAITS,
	video_style: "Horizontal, pour une télévision",
	video_souhaits: "",
	telephone: "677 00 11 22",
	...champs,
});
/** Les prix que règle le propriétaire du site. Vide : sur demande. */
async function vendre(musique: string, video: string, champs: Champs = {}) {
	const p = await proprietaire(),
		r = await p.envoyer("/admin/tarifs/ventes", {
			musique_prix: musique,
			musique_actif: "1",
			video_prix: video,
			video_actif: "1",
			...champs,
		});
	return { p, r };
}
async function client(forfait = "premium") {
	const n = await organisateur(),
		code = await creer(n, {}, true, forfait);
	return { n, code, page: `/evenements/${code}/musique-video` };
}
async function commande(champs: Champs = {}, forfait = "premium") {
	const x = await client(forfait),
		r = await x.n.envoyer(x.page, demande(champs));
	return { ...x, r, ...(await etat(x.code)) };
}
async function etat(code: string) {
	const d = await dossier(code),
		de = (g: Genre) => d.extras.find((x) => x.genre === g)!;
	return { d, musique: de("musique"), video: de("video") };
}
const payer = (n: Navigateur, page: string, vu: number) =>
	n.envoyer(`${page}/payer`, { vu: String(vu) });
const fiche = (x: Extra) => `/admin/musique-video/${x.id}`;
const suite = (r: Response) => r.headers.get("Location") ?? "";
/** Le texte qu'une adresse WhatsApp ouvre. */
const messageDe = (r: Response) => new URL(suite(r)).searchParams.get("text") ?? "";

beforeEach(async () => {
	await vendre("15000", "10000");
});

describe("commander", () => {
	it("se propose sur la page d'un carton payé, jamais avec le forfait gratuit", async () => {
		const { n, code, page } = await client();
		const gestion = await n.lire(`/evenements/${code}`);
		expect(gestion).toContain(`href="${page}?choix=musique"`);
		expect(gestion).toContain(`href="${page}?choix=video"`);
		expect(gestion).toContain(fcfa(15_000));
		expect(await n.lire(`${page}?choix=video`)).toMatch(/value="video" checked/);

		const g = await client("decouverte");
		expect(await g.n.lire(`/evenements/${g.code}`)).not.toContain(`${g.page}?choix`);
		const fermee = await g.n.lire(g.page);
		expect(fermee).toContain("Avec un forfait payant");
		expect(fermee).not.toContain('name="genre[]"');
		expect(suite(await g.n.envoyer(g.page, demande()))).toBe(`/evenements/${g.code}/forfait`);
		expect((await etat(g.code)).d.extras).toEqual([]);
	});
	it("garde la demande, au prix du serveur", async () => {
		const { n, page, r, d, musique, video } = await commande({ prix: "1", musique_prix: "1" });
		expect(suite(r)).toBe(page);
		expect(musique).toMatchObject({
			prix: 15_000,
			style: "Makossa",
			souhaits: SOUHAITS,
			whatsapp: "+237677001122",
			paiement: "unpaid",
			production: "a_faire",
			paye: 0,
		});
		expect(video).toMatchObject({ prix: 10_000, style: "Horizontal, pour une télévision" });
		expect(d.historique.filter((h) => h.action === "Commande à part")).toHaveLength(2);
		const suivi = await n.lire(page);
		expect(suivi).toContain(SOUHAITS);
		expect(suivi).toContain(`Payer ${fcfa(25_000)}`);
		expect(suivi).not.toContain('name="genre[]"');
	});
	it("ne commande qu'une fois ce qui est envoyé deux fois", async () => {
		const { n, code, page } = await client();
		await Promise.all([n.envoyer(page, demande()), n.envoyer(page, demande())]);
		expect(suite(await n.envoyer(page, demande()))).toBe(page);
		expect((await etat(code)).d.extras).toHaveLength(2);
	});
	it("demande ce qui manque, et garde ce qui est écrit", async () => {
		const { n, code, page } = await client();
		for (const [champs, phrase] of [
			[{ musique_souhaits: "" }, "Dites-nous au moins les prénoms"],
			[{ musique_souhaits: "a".repeat(1501) }, "1500 caractères au maximum"],
			[{ telephone: "12" }, "Ce numéro n&#39;est pas valable"],
			[{ telephone: "" }, "Ce numéro n&#39;est pas valable"],
			[{ "genre[]": [] }, "Choisissez la musique, la vidéo, ou les deux."],
			[{ "genre[]": ["autre"] }, "Choisissez la musique, la vidéo, ou les deux."],
		] as Array<[Champs, string]>) {
			const r = await n.envoyer(
					page,
					demande({ video_souhaits: "Une phrase à garder", ...champs }),
				),
				lue = await r.text();
			expect(r.status, phrase).toBe(422);
			expect(lue).toContain(phrase);
			expect(lue).toContain("Une phrase à garder");
		}
		expect((await etat(code)).d.extras).toEqual([]);
		// Un style inconnu devient le premier de la liste.
		await n.envoyer(page, demande({ musique_style: "<b>Autre</b>" }));
		expect((await etat(code)).musique.style).toBe("Je vous laisse choisir");
	});
	it("reste au client de ce carton", async () => {
		const { page, musique, code } = await commande(),
			autre = await organisateur(),
			sienne = await commande();
		for (const r of [
			await autre.aller(page),
			await autre.envoyer(page, demande()),
			await payer(autre, page, 25_000),
			await autre.envoyer(`${page}/${musique.id}`, { souhaits: "x", telephone: "677001122" }),
			await autre.envoyer(`${page}/${musique.id}/annuler`),
			// Par sa propre adresse, il ne touche pas la commande d'un autre.
			await sienne.n.envoyer(`${sienne.page}/${musique.id}/annuler`),
		]) {
			expect(r.status).toBe(404);
		}
		expect(suite(await new Navigateur().aller(page))).toContain("/compte/");
		expect((await etat(code)).musique).toEqual(musique);
	});
	it("s'ouvre à un auxiliaire, qui le note dans le journal du carton", async () => {
		const { n, code, page } = await client();
		await n.envoyer(`/evenements/${code}/auxiliaires`, { nom: "Paul", telephone: "" });
		const jeton = await env.DB.prepare(
				"SELECT jeton FROM auxiliaires WHERE evenement_id = (SELECT id FROM evenements WHERE code = ?)",
			)
				.bind(code)
				.first<string>("jeton"),
			paul = new Navigateur();
		await paul.envoyer(`/auxiliaire/${jeton}`);
		expect(suite(await paul.envoyer(page, demande()))).toBe(page);
		const { d } = await etat(code);
		expect(d.extras).toHaveLength(2);
		expect(d.historique[0].auteur).toContain("Paul");
		expect(await n.lire(`/evenements/${code}/auxiliaires`)).toContain(
			"Commande passée (musique personnalisée et invitation en vidéo)",
		);
	});
	it("garde le numéro donné si le compte n'en a pas", async () => {
		const { n, page } = await client();
		await env.DB.prepare("UPDATE utilisateurs SET telephone = '' WHERE email = ?")
			.bind(n.email)
			.run();
		await n.envoyer(page, demande());
		const numeroGarde = () =>
			env.DB.prepare("SELECT telephone FROM utilisateurs WHERE email = ?")
				.bind(n.email)
				.first<string>("telephone");
		expect(await numeroGarde()).toBe("+237677001122");
	});
	it("s'arrête à un nombre raisonnable de commandes", async () => {
		const { n, page, code, d } = await commande();
		await env.DB.batch(
			Array.from({ length: MAX_EXTRAS }, () =>
				env.DB.prepare(
					"INSERT INTO extras (commande_id, genre, style, souhaits, whatsapp, production, cree_le, modifie_le) VALUES (?, 'video', '', '', '', 'annulee', 0, 0)",
				).bind(d.commande.id),
			),
		);
		await env.DB.prepare("UPDATE extras SET production = 'envoyee' WHERE commande_id = ?")
			.bind(d.commande.id)
			.run();
		await n.envoyer(page, demande());
		expect((await etat(code)).d.extras).toHaveLength(MAX_EXTRAS + 2);
	});
	it("se précise ou s'annule, tant que la création n'a pas commencé", async () => {
		const { n, code, page, musique, video } = await commande();
		await n.envoyer(`${page}/${musique.id}`, {
			style: "Gospel",
			souhaits: "Avec un chœur",
			telephone: "+33 6 12 34 56 78",
		});
		expect((await etat(code)).musique).toMatchObject({
			style: "Gospel",
			souhaits: "Avec un chœur",
			whatsapp: "+33612345678",
		});
		await n.envoyer(`${page}/${musique.id}`, { souhaits: "", telephone: "677001122" });
		expect((await etat(code)).musique.souhaits).toBe("Avec un chœur");

		await n.envoyer(`${page}/${video.id}/annuler`);
		const apres = await etat(code);
		expect(apres.video.production).toBe("annulee");
		const lue = await n.lire(page);
		expect(lue).toContain(`Payer ${fcfa(15_000)}`);
		// La vidéo se propose de nouveau, sans être cochée d'avance.
		expect(lue).not.toMatch(/value="video" checked/);
		expect(lue).toMatch(/name="genre\[\]" value="video"/);

		const p = await proprietaire();
		await p.envoyer(`${fiche(musique)}/etape`, { etape: "en_cours" });
		await n.envoyer(`${page}/${musique.id}`, { souhaits: "Trop tard", telephone: "677001122" });
		await n.envoyer(`${page}/${musique.id}/annuler`);
		expect((await etat(code)).musique).toMatchObject({
			souhaits: "Avec un chœur",
			production: "en_cours",
		});
	});
});

describe("payer à part, hors ligne", () => {
	it("ne note rien comme payé avant la confirmation, et ne touche pas au forfait", async () => {
		const { n, code, page, musique, d: avant } = await commande();
		expect(suite(await payer(n, page, 1))).toBe(page);
		expect((await etat(code)).d.transactions).toEqual(avant.transactions);

		const r = await payer(n, page, 25_000);
		expect(suite(r)).toContain(`https://wa.me/${env.WHATSAPP}`);
		expect(messageDe(r)).toContain(numero(avant.commande));
		expect(messageDe(r)).toContain("ma musique personnalisée et mon invitation en vidéo");
		const attente = await etat(code),
			[t] = attente.d.transactions;
		expect(t).toMatchObject({ montant: 25_000, statut: "pending", prestataire: "manuel" });
		expect(attente.musique).toMatchObject({ paye: 0, paiement: "pending" });
		// Déjà annoncé : rien d'autre à payer, ni ici, ni sur la page du forfait.
		const lue = await n.lire(page);
		expect(lue).toContain("Paiement à confirmer</h2>");
		expect(lue).not.toContain("Payer ");
		await payer(n, page, 25_000);
		expect((await etat(code)).d.transactions).toHaveLength(avant.transactions.length + 1);
		expect(await n.lire(`/evenements/${code}/forfait`)).not.toContain("Paiement à confirmer</p>");

		const p = await proprietaire();
		expect(await p.lire("/admin/musique-video")).toContain("Paiement à confirmer");
		const recu = await p.envoyer(`${fiche(musique)}/paiement`, { suite: "recu" });
		expect(await p.lire(suite(recu))).toContain(
			`${fcfa(25_000)} notés pour musique personnalisée et invitation en vidéo`,
		);
		const apres = await etat(code);
		expect(apres.musique).toMatchObject({ paye: 15_000, paiement: "paid" });
		expect(apres.video).toMatchObject({ paye: 10_000, paiement: "paid" });
		expect(apres.d.commande).toEqual({ ...avant.commande, modifie_le: expect.any(Number) });
		// Confirmé deux fois, compté une fois.
		await p.envoyer(`${fiche(musique)}/paiement`, { suite: "recu" });
		expect((await etat(code)).musique.paye).toBe(15_000);
	});
	it("redevient à payer si rien n'est arrivé", async () => {
		const { n, code, page, musique } = await commande(),
			p = await proprietaire();
		await payer(n, page, 25_000);
		await p.envoyer(`${fiche(musique)}/paiement`, { suite: "refuse" });
		const x = await etat(code);
		expect(x.musique).toMatchObject({ paye: 0, paiement: "failed" });
		expect(x.video.paiement).toBe("failed");
		expect(await n.lire(page)).toContain(`Payer ${fcfa(25_000)}`);
	});
	it("l'autre redevient à payer quand l'une s'annule après l'annonce", async () => {
		const { n, code, page, musique } = await commande();
		await payer(n, page, 25_000);
		await n.envoyer(`${page}/${musique.id}/annuler`);
		const x = await etat(code);
		expect(x.musique.production).toBe("annulee");
		expect(x.video.paiement).toBe("unpaid");
		expect(x.d.transactions[0].statut).toBe("failed");
		expect(await n.lire(page)).toContain(`Payer ${fcfa(10_000)}`);
	});
	it("se note aussi sans annonce du client, une création à la fois", async () => {
		const { code, video } = await commande(),
			p = await proprietaire();
		await p.envoyer(`${fiche(video)}/paiement`, { suite: "recu" });
		const x = await etat(code);
		expect(x.video).toMatchObject({ paye: 10_000, paiement: "paid" });
		expect(x.musique).toMatchObject({ paye: 0, paiement: "unpaid" });
	});
	it("apparaît sur la commande et dans l'export, sans pouvoir y être remboursé comme un forfait", async () => {
		const { d, video } = await commande(),
			p = await proprietaire();
		await p.envoyer(`${fiche(video)}/paiement`, { suite: "recu" });
		const lue = await p.lire(`/admin/commandes/${d.commande.id}`);
		expect(lue).toContain(`Invitation en vidéo, ${fcfa(10_000)}`);
		expect(lue).toContain(`href="${fiche(video)}"`);
		const { transactions } = (await etat((await evenementDe(d.commande.evenement_id!)).code)).d;
		await p.envoyer(`/admin/commandes/${d.commande.id}/remboursement`, {
			transaction: String(transactions[0].id),
			montant: "10000",
		});
		expect((await etat((await evenementDe(d.commande.evenement_id!)).code)).video).toMatchObject({
			paye: 10_000,
			rembourse: 0,
		});
		expect(await p.lire("/admin/export/paiements.csv")).toContain("Invitation en vidéo");
	});
});
const evenementDe = async (id: number) =>
	(await env.DB.prepare("SELECT code FROM evenements WHERE id = ?")
		.bind(id)
		.first<{ code: string }>())!;

describe("payer à part, avec SasPay", () => {
	const s = fauxSaspay();
	it("ouvre une page au bon montant, et attend la réponse de SasPay", async () => {
		const { n, code, page, d: avant } = await commande();
		const r = await payer(n, page, 25_000),
			{
				d: {
					transactions: [t],
				},
			} = await etat(code);
		expect(suite(r)).toBe(`https://pay.saspay.test/${t.session}`);
		const ouverture = s.demandes.find((x) => x.corps?.["amount"]);
		expect(ouverture?.corps).toMatchObject({ amount: "25000.00", currency: "XAF" });
		expect(String(ouverture?.corps?.["return_url"])).toContain(`${page}?paiement=${t.reference}`);

		expect(await n.lire(`${page}?paiement=${t.reference}`)).toContain(
			"Nous attendons la confirmation",
		);
		expect((await etat(code)).musique.paye).toBe(0);

		s.changer(t, { status: "PAID" });
		const corps = JSON.stringify({ id: t.session });
		await Promise.all([s.notifier(corps), s.notifier(corps)]);
		const apres = await etat(code);
		expect(apres.musique).toMatchObject({ paye: 15_000, paiement: "paid" });
		expect(apres.video).toMatchObject({ paye: 10_000, paiement: "paid" });
		expect(apres.d.commande.paye).toBe(avant.commande.paye);
		expect(apres.d.commande.forfait_code).toBe(avant.commande.forfait_code);
		expect(await n.lire(`${page}?paiement=${t.reference}`)).toContain(
			`Paiement de ${fcfa(25_000)} reçu`,
		);
	});
	it("laisse réessayer après un échec, et refuse un autre montant", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		const { n, code, page } = await commande();
		await payer(n, page, 25_000);
		const [t] = (await etat(code)).d.transactions;
		s.changer(t, { status: "PAID", amount: "100.00" });
		expect(await n.lire(`${page}?paiement=${t.reference}`)).toContain(
			"Le paiement n&#39;a pas abouti",
		);
		expect((await etat(code)).musique).toMatchObject({ paye: 0, paiement: "failed" });
		expect(suite(await payer(n, page, 25_000))).toContain("https://pay.saspay.test/");
	});
	it("se vérifie depuis l'administration", async () => {
		const { n, code, page, musique } = await commande(),
			p = await proprietaire();
		await payer(n, page, 25_000);
		const [t] = (await etat(code)).d.transactions;
		expect(await p.lire(fiche(musique))).toContain("Vérifier chez SasPay");
		await p.envoyer(`${fiche(musique)}/paiement`, { suite: "verifier" });
		expect((await etat(code)).musique.paiement).toBe("pending");
		s.changer(t, { status: "PAID" });
		await p.envoyer(`${fiche(musique)}/paiement`, { suite: "verifier" });
		expect((await etat(code)).musique.paiement).toBe("paid");
	});
});

describe("prix sur demande", () => {
	it("se fixe à chaque commande, ou s'offre", async () => {
		const { p } = await vendre("", "");
		const { n, code, page, musique, video } = await commande();
		expect(musique.prix).toBeNull();
		const attente = await n.lire(page);
		expect(attente).toContain("Prix à venir");
		expect(attente).not.toContain("Payer ");
		expect(suite(await payer(n, page, 0))).toBe(page);
		expect(await p.lire(fiche(musique))).toContain("Enregistrer le prix");

		for (const prix of ["", "-1", "12.5", "abc", "100000001"]) {
			await p.envoyer(`${fiche(musique)}/prix`, { prix });
		}
		expect((await etat(code)).musique.prix).toBeNull();
		await p.envoyer(`${fiche(musique)}/prix`, { prix: "20000" });
		await p.envoyer(`${fiche(video)}/prix`, { prix: "0" });
		const x = await etat(code);
		expect(x.musique).toMatchObject({ prix: 20_000, paiement: "unpaid" });
		expect(x.video).toMatchObject({ prix: 0, paiement: "paid", paye: 0 });
		const lue = await n.lire(page);
		expect(lue).toContain(`Payer ${fcfa(20_000)}`);
		expect(lue).toContain("Elle vous est offerte.");

		// Annoncé, puis payé : le prix ne bouge plus.
		await payer(n, page, 20_000);
		await p.envoyer(`${fiche(musique)}/prix`, { prix: "30000" });
		expect((await etat(code)).musique.prix).toBe(20_000);
		await p.envoyer(`${fiche(musique)}/paiement`, { suite: "recu" });
		await p.envoyer(`${fiche(musique)}/prix`, { prix: "30000" });
		expect((await etat(code)).musique).toMatchObject({ prix: 20_000, paye: 20_000 });
	});
	it("ne change pas le prix des commandes déjà passées", async () => {
		const { code } = await commande();
		await vendre("99000", "99000");
		expect((await etat(code)).musique.prix).toBe(15_000);
	});
});

describe("réglages des ventes", () => {
	it("refuse un prix impossible, et garde ce qui est écrit", async () => {
		for (const prix of ["0", "-5", "abc", "1.5"]) {
			const { r } = await vendre(prix, "10000", { video_texte: "Un texte à garder" });
			expect(r.status, prix).toBe(422);
			expect(await r.text()).toContain("Un texte à garder");
		}
		const { n, page } = await client();
		expect(await n.lire(page)).toContain(fcfa(15_000));
	});
	it("change le texte, et retire une création de la vente", async () => {
		await vendre("15000", "10000", { musique_texte: "Votre chanson en studio", video_actif: "" });
		const { n, code, page } = await client();
		const lue = await n.lire(page);
		expect(lue).toContain("Votre chanson en studio");
		expect(lue).not.toContain('value="video"');
		await n.envoyer(page, demande());
		expect((await etat(code)).d.extras.map((x) => x.genre)).toEqual(["musique"]);
		await vendre("15000", "10000", { musique_actif: "", video_actif: "" });
		const autre = await client();
		expect(await autre.n.lire(`/evenements/${autre.code}`)).not.toContain('id="extras"');
	});
});

describe("dans l'administration", () => {
	it("reste fermée aux clients", async () => {
		const { n, musique, code } = await commande();
		for (const r of [
			await n.aller("/admin/musique-video"),
			await n.aller(fiche(musique)),
			await n.envoyer(`${fiche(musique)}/prix`, { prix: "0" }),
			await n.envoyer(`${fiche(musique)}/paiement`, { suite: "recu" }),
			await n.envoyer(`${fiche(musique)}/etape`, { etape: "envoyee" }),
			await n.envoyer(`${fiche(musique)}/annuler`),
			await n.envoyer(`${fiche(musique)}/remboursement`, { montant: "1" }),
			await n.envoyer("/admin/tarifs/ventes", { musique_prix: "1" }),
		]) {
			expect(r.status).toBe(404);
		}
		expect((await etat(code)).musique).toEqual(musique);
	});
	it("montre chaque commande dès l'accueil, puis la suit jusqu'à l'envoi sur WhatsApp", async () => {
		// L'accueil montre les premières à traiter : celles des autres essais sont closes.
		await env.DB.prepare("UPDATE extras SET production = 'envoyee'").run();
		const { n, code, page, musique } = await commande({ "genre[]": ["musique"] }),
			p = await proprietaire();
		expect(await p.lire("/admin")).toContain(`href="${fiche(musique)}"`);
		const attente = await p.lire(fiche(musique));
		expect(attente).toContain(SOUHAITS);
		expect(attente).toContain("+237 6 77 00 11 22");
		expect(attente).toContain("https://wa.me/237677001122?text=");
		expect(attente).toContain(encodeURIComponent(`https://carton.test${page}`));

		await p.envoyer(`${fiche(musique)}/paiement`, { suite: "recu" });
		expect(await p.lire(fiche(musique))).toContain("Commencer la création");
		await p.envoyer(`${fiche(musique)}/etape`, { etape: "en_cours" });
		expect(await n.lire(page)).toContain("Nous y travaillons");
		expect(await p.lire(fiche(musique))).toContain(
			encodeURIComponent("Votre musique personnalisée pour"),
		);
		await p.envoyer(`${fiche(musique)}/etape`, { etape: "envoyee" });
		expect((await etat(code)).musique.production).toBe("envoyee");
		expect(await n.lire(page)).toContain("Nous vous l&#39;avons envoyée sur WhatsApp");
		expect(await p.lire("/admin/musique-video")).not.toContain(`href="${fiche(musique)}"`);
		expect(await p.lire("/admin/musique-video?filtre=envoyees")).toContain(
			`href="${fiche(musique)}"`,
		);
		// Une fois envoyée, le client peut en commander une autre.
		expect(await n.lire(page)).toMatch(/name="genre\[\]" value="musique"/);
		for (const etape of ["annulee", "autre", ""]) {
			expect((await p.envoyer(`${fiche(musique)}/etape`, { etape })).status).toBe(404);
		}
		expect((await p.aller("/admin/musique-video/999999")).status).toBe(404);
	});
	it("note un remboursement partiel, puis total", async () => {
		const { n, code, page, musique } = await commande(),
			p = await proprietaire(),
			rendre = (montant: number) =>
				p.envoyer(`${fiche(musique)}/remboursement`, { montant: String(montant) });
		await rendre(1000);
		expect((await etat(code)).musique.rembourse).toBe(0);
		await payer(n, page, 25_000);
		await p.envoyer(`${fiche(musique)}/paiement`, { suite: "recu" });
		// Payée : elle ne s'annule plus sans remboursement.
		await p.envoyer(`${fiche(musique)}/annuler`);
		expect((await etat(code)).musique.production).toBe("a_faire");

		await rendre(5000);
		let x = await etat(code);
		expect(x.musique).toMatchObject({
			paye: 10_000,
			rembourse: 5000,
			paiement: "partially_refunded",
			production: "a_faire",
		});
		expect(x.d.transactions[0]).toMatchObject({ rembourse: 5000, statut: "partially_refunded" });
		await rendre(10_001);
		await rendre(10_000);
		x = await etat(code);
		expect(x.musique).toMatchObject({
			paye: 0,
			rembourse: 15_000,
			paiement: "refunded",
			production: "annulee",
		});
		// La vidéo payée en même temps n'a pas bougé, ni le forfait.
		expect(x.video).toMatchObject({ paye: 10_000, paiement: "paid" });
		expect(x.d.commande.forfait_code).toBe("premium");
		expect(await n.lire(page)).toMatch(/name="genre\[\]" value="musique"/);
	});
	it("garde la commande quand le carton est supprimé", async () => {
		const { n, code, musique } = await commande(),
			p = await proprietaire();
		expect(await n.lire(`/evenements/${code}/supprimer`)).toContain(
			"La musique ou la vidéo commandée tient toujours",
		);
		await n.envoyer(`/evenements/${code}/supprimer`);
		expect(await evenement(code)).toBeNull();
		const lue = await p.lire(fiche(musique));
		expect(lue).toContain("(carton supprimé)");
		expect(lue).toContain(SOUHAITS);
		expect(await p.lire("/admin/musique-video")).toContain("carton supprimé");
	});
});
