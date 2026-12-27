/** L'administration des créations exclusives : accès, liste, devis, production, argent, réglages. */
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { bilanCreations } from "../src/creations/liste.ts";
import { ecrireVente, lireVente } from "../src/creations/offres.ts";
import { accepter, commander, envoyerVersion, lu, payee, proposer } from "./creations.ts";
import { Navigateur, organisateur, proprietaire } from "./outils.ts";
import type { Champs } from "./outils.ts";

const BASE = "/admin/creations";
const DEVIS: Champs = {
	"musique_nom[]": ["Chanson d'une minute", "Chœur", ""],
	"musique_prix[]": ["5000", "1500", ""],
	musique_corrections: "2",
	complexite: "moyenne",
	commentaire: "Avec un vrai balafon.",
	livraison_le: "2031-03-01",
};

describe("l'accès", () => {
	it("est réservé à l'administrateur, pour chaque adresse", async () => {
		const n = await organisateur(),
			r = await payee(n);
		for (const x of ["", `/${r}`, "/reglages", "/reglages/image?pour=style-royal"]) {
			expect((await n.aller(BASE + x)).status, x).toBe(404);
			expect((await new Navigateur().aller(BASE + x)).status, x).toBe(302);
		}
		expect((await n.aller("/admin/export/creations.csv")).status).toBe(404);
		for (const x of [
			"devis",
			"etape/musique",
			"fichiers/musique",
			"versions/musique",
			"paiement",
			"remboursement",
			"message",
			"annuler",
		]) {
			expect((await n.envoyer(`${BASE}/${r}/${x}`, {})).status, x).toBe(404);
		}
		expect((await n.envoyer(`${BASE}/reglages`, {})).status).toBe(404);
	});
});

describe("la liste", () => {
	it("sépare les musiques, les vidéos et les packs, et se filtre", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			m = await commander(n, "musique"),
			v = await commander(n, "video", { client: "Hervé Fotso" }),
			p = await commander(n, "pack", { type: "anniversaire", noms: "Les 30 ans de Prisca" });
		const vus = async (filtres: string) => {
			const html = await a.lire(`${BASE}?${filtres}`);
			return [m, v, p].map((r) => html.includes(`${BASE}/${r}`));
		};
		expect(await vus("")).toEqual([true, true, true]);
		expect(await vus("vue=musique")).toEqual([true, false, false]);
		expect(await vus("vue=video")).toEqual([false, true, false]);
		expect(await vus("vue=pack")).toEqual([false, false, true]);
		expect(await vus("type=anniversaire")).toEqual([false, false, true]);
		expect(await vus("style=musique:makossa")).toEqual([true, false, true]);
		expect(await vus("style=video:royal")).toEqual([false, true, true]);
		expect(await vus("q=herve")).toEqual([false, true, false]);
		expect(await vus(`q=${m}`)).toEqual([true, false, false]);
		expect(await vus("min=4500")).toEqual([false, false, true]);
		expect(await vus("max=2000")).toEqual([true, false, false]);
		expect(await vus("du=2090-01-01")).toEqual([false, false, false]);
		expect(await vus("etape=new_request")).toEqual([true, true, true]);
		expect(await vus("paiement=paid")).toEqual([false, false, false]);
		// Un filtre qui n'existe pas est oublié, il ne casse rien.
		expect(await vus("etat=toString&style=';--&vue=x&page=-4")).toEqual([true, true, true]);
		const csv = await (await a.aller("/admin/export/creations.csv?vue=pack")).text();
		expect(csv).toContain(p);
		expect(csv).not.toContain(m);
	});
	it("compte chaque étape, et l'argent de chaque prestation", async () => {
		const n = await organisateur(),
			avant = await bilanCreations(),
			packAvant = await bilanCreations("pack");
		await commander(n);
		await proposer(await commander(n));
		await payee(n, "pack", [
			{ genre: "musique", nom: "Chanson", prix: 3000 },
			{ genre: "video", nom: "Film", prix: 5000 },
		]);
		const apres = await bilanCreations(),
			pack = await bilanCreations("pack"),
			plus = (cle: keyof typeof apres.comptes) => apres.comptes[cle] - avant.comptes[cle];
		expect(plus("recues")).toBe(3);
		expect(plus("a_etablir")).toBe(1);
		expect(plus("en_attente")).toBe(1);
		expect(plus("acceptes")).toBe(1);
		expect(plus("payees")).toBe(1);
		expect(plus("production")).toBe(1);
		expect(plus("livrees")).toBe(0);
		expect(apres.recettes.musique - avant.recettes.musique).toBe(3000);
		expect(apres.recettes.video - avant.recettes.video).toBe(5000);
		expect(pack.recettes.video - packAvant.recettes.video).toBe(5000);
	});
});

describe("le devis", () => {
	it("se prépare en brouillon, s'envoie, se modifie, puis ne bouge plus une fois accepté", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await commander(n),
			poser = (x: Champs) => a.envoyer(`${BASE}/${r}/devis`, { ...DEVIS, ...x });
		expect((await poser({ suite: "garder" })).status).toBe(303);
		expect((await lu(r)).devis[0].etat).toBe("brouillon");
		expect(await n.lire(`/mes-creations/${r}`)).not.toContain("balafon");
		expect(await a.lire(`${BASE}/${r}`)).toContain("Chœur");

		await poser({ suite: "envoyer" });
		let [q] = (await lu(r)).devis;
		expect([q.etat, q.total, q.corrections]).toEqual(["envoye", 6500, { musique: 2 }]);
		expect(q.lignes.map((x) => x.nom)).toEqual(["Chanson d'une minute", "Chœur"]);
		expect(await n.lire(`/mes-creations/${r}`)).toContain("balafon");

		await poser({ suite: "envoyer", "musique_prix[]": ["5000", "1000", ""] });
		[q] = (await lu(r)).devis;
		expect(q.total).toBe(6000);
		expect((await lu(r)).devis.filter((x) => x.etat === "envoye")).toHaveLength(1);

		await accepter(n, r);
		// Un nouveau devis n'efface pas l'accord : le client doit d'abord l'accepter.
		await poser({ suite: "envoyer", "musique_prix[]": ["9000", "1000", ""] });
		const d = await lu(r);
		expect(d.c.prix).toBe(6000);
		expect(d.devis.find((x) => x.etat === "accepte")?.total).toBe(6000);
		expect(d.devis.find((x) => x.etat === "envoye")?.total).toBe(10_000);
	});
	it("refuse un prix oublié ou absurde, sans rien perdre de ce qui était écrit", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await commander(n);
		for (const prix of [
			["5000", "", ""],
			["-5", "1", ""],
			["12,5", "1", ""],
			["100000000", "1", ""],
		]) {
			const rep = await a.envoyer(`${BASE}/${r}/devis`, {
				...DEVIS,
				"musique_prix[]": prix,
				suite: "envoyer",
			});
			expect(rep.status, prix.join(" ")).toBe(422);
			expect(await rep.text()).toContain("Avec un vrai balafon.");
		}
		expect((await lu(r)).devis).toHaveLength(0);
	});
});

describe("la production", () => {
	it("suit une musique, de l'étape à la livraison en MP3 et WAV", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await payee(n);
		await a.envoyer(`${BASE}/${r}/etape/musique`, { etape: "in_production" });
		expect((await lu(r)).taches[0].etape).toBe("in_production");
		// « Payée » ne se pose jamais à la main.
		await a.envoyer(`${BASE}/${r}/etape/musique`, { etape: "paid" });
		await a.envoyer(`${BASE}/${r}/etape/musique`, { etape: "constructor" });
		expect((await lu(r)).taches[0].etape).toBe("in_production");

		await a.envoyer(`${BASE}/${r}/versions/musique`, {
			sorte: "apercu",
			"formats[]": ["MP3"],
			commentaire: "Un extrait.",
		});
		let d = await lu(r);
		expect(d.taches[0].etape).toBe("awaiting_client_approval");
		expect(d.versions[0]).toMatchObject({ numero: 1, finale: 0 });
		await n.envoyer(`/mes-creations/${r}/versions/${d.versions[0].id}`, { action: "accepter" });
		await a.envoyer(`${BASE}/${r}/versions/musique`, {
			sorte: "finale",
			"formats[]": ["MP3", "WAV", "EXE"],
		});
		d = await lu(r);
		expect(d.taches[0].etape).toBe("delivered");
		expect(d.versions[0]).toMatchObject({ numero: 2, finale: 1 });
		const html = await n.lire(`/mes-creations/${r}`);
		expect(html).toContain("WAV");
		expect(html).not.toContain("EXE");
	});
	it("mène les deux créations d'un pack séparément, vidéo en plusieurs formats", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await payee(n, "pack", [
				{ genre: "musique", nom: "Chanson", prix: 3000 },
				{ genre: "video", nom: "Film", prix: 5000 },
			]);
		await a.envoyer(`${BASE}/${r}/versions/video`, {
			sorte: "finale",
			"formats[]": ["MP4 vertical 9:16", "MOV"],
		});
		const d = await lu(r),
			etapes = Object.fromEntries(d.taches.map((t) => [t.genre, t.etape]));
		expect(etapes["video"]).toBe("delivered");
		expect(etapes["musique"]).toBe("paid");
		const html = await a.lire(`${BASE}/${r}`);
		expect(html).toContain('id="musique"');
		expect(html).toContain('id="video"');
	});
	it("demande les fichiers manquants, puis les note reçus", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await payee(n, "video", [{ genre: "video", nom: "Film", prix: 4000 }]);
		await a.envoyer(`${BASE}/${r}/fichiers/video`, {
			etat: "incomplets",
			mot: "Il manque la photo de Kribi.",
		});
		expect((await lu(r)).taches[0].fichiers).toBe("incomplets");
		expect(await n.lire(`/mes-creations/${r}`)).toContain("photo de Kribi");
		await a.envoyer(`${BASE}/${r}/fichiers/video`, { etat: "recus" });
		expect((await lu(r)).taches[0].fichiers).toBe("recus");
		await a.envoyer(`${BASE}/${r}/fichiers/video`, { etat: "annonces" });
		expect((await lu(r)).taches[0].fichiers).toBe("recus");
	});
	it("tranche une correction qui n'est pas comprise", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await payee(n),
			v = await envoyerVersion(r);
		await n.envoyer(`/mes-creations/${r}/versions/${v.id}`, {
			action: "corriger",
			type: "nouvelle",
			demande: "Finalement, plutôt du bikutsi",
		});
		const [k] = (await lu(r)).corrections;
		expect(k.etat).toBe("demandee");
		expect(await a.lire(`${BASE}/${r}`)).toContain("Accepter sans supplément");
		expect(
			(await a.envoyer(`${BASE}/${r}/corrections/${k.id}`, { etat: "constructor" })).status,
		).toBe(404);
		await a.envoyer(`${BASE}/${r}/corrections/${k.id}`, { etat: "devis", reponse: "Voici." });
		expect((await lu(r)).corrections[0].etat).toBe("devis");
		expect(await a.lire(`${BASE}/${r}`)).toContain("Envoyer le devis de la correction");
	});
	it("garde les notes pour l'administration et montre les messages au client", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await commander(n);
		await a.envoyer(`${BASE}/${r}/message`, { texte: "Voix trop basse", nature: "note" });
		await a.envoyer(`${BASE}/${r}/message`, { texte: "Bonjour Aïcha", nature: "message" });
		const chezLui = await n.lire(`/mes-creations/${r}`);
		expect(chezLui).toContain("Bonjour Aïcha");
		expect(chezLui).not.toContain("Voix trop basse");
		expect(await a.lire(`${BASE}/${r}`)).toContain("Voix trop basse");
	});
});

describe("l'argent", () => {
	it("se confirme une seule fois, se rend en partie, et bloque l'annulation", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await commander(n);
		await proposer(r);
		await accepter(n, r);
		expect(await a.lire(`${BASE}/${r}`)).toContain("J&#39;ai reçu");
		await a.envoyer(`${BASE}/${r}/paiement`, { suite: "recu" });
		await a.envoyer(`${BASE}/${r}/paiement`, { suite: "recu" });
		let d = await lu(r);
		expect([d.c.paye, d.c.du, d.paiements.length]).toEqual([6000, 0, 1]);
		await a.envoyer(`${BASE}/${r}/annuler`, {});
		expect((await lu(r)).taches[0].etape).toBe("paid");

		const paiement = String(d.paiements[0].id);
		for (const montant of ["0", "-1", "6001", "abc"]) {
			await a.envoyer(`${BASE}/${r}/remboursement`, { paiement, montant });
		}
		expect((await lu(r)).c.rembourse).toBe(0);
		await a.envoyer(`${BASE}/${r}/remboursement`, { paiement, montant: "2000" });
		d = await lu(r);
		expect(d.c.rembourse).toBe(2000);
		expect(d.paiements[0].rembourse).toBe(2000);
	});
	it("ne valide pas un paiement annoncé mais jamais reçu", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await commander(n);
		await proposer(r);
		await accepter(n, r);
		await n.envoyer(`/mes-creations/${r}/payer`, {});
		await a.envoyer(`${BASE}/${r}/paiement`, { suite: "refuse" });
		const d = await lu(r);
		expect([d.c.paye, d.paiements[0].statut]).toEqual([0, "failed"]);
	});
	it("annule une commande que personne n'a payée", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			r = await commander(n, "pack");
		await a.envoyer(`${BASE}/${r}/annuler`, {});
		expect((await lu(r)).taches.every((t) => t.etape === "cancelled")).toBe(true);
	});
});

describe("les réglages", () => {
	it("changent les prix et cachent une offre, sans toucher aux demandes déjà faites", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			avant = await lireVente(),
			r = await commander(n);
		await a.envoyer(`${BASE}/reglages`, {
			musique_prix: "2500",
			musique_actif: "1",
			video_prix: "4500",
			video_actif: "1",
			pack_prix: "6000",
		});
		expect(await lireVente()).toEqual({
			musique: { prix: 2500, actif: true },
			video: { prix: 4500, actif: true },
			pack: { prix: 6000, actif: false },
		});
		expect((await lu(r)).c.prix_depart).toBe(avant.musique.prix);
		expect(await n.lire("/creations")).not.toContain("Pack Immersion");
		expect(
			(await a.envoyer(`${BASE}/reglages`, { musique_prix: "", video_prix: "1", pack_prix: "1" }))
				.status,
		).toBe(422);
		await ecrireVente(avant);
	});
	it("ajoutent, cachent et retirent une réalisation", async () => {
		const n = await organisateur(),
			a = await proprietaire(),
			poser = (x: Champs) =>
				a.envoyer(`${BASE}/reglages/exemples`, {
					genre: "musique",
					titre: "Chanson de Kribi",
					lien: "https://youtu.be/abcdefghijk",
					...x,
				});
		expect((await poser({ lien: "javascript:alert(1)" })).status).toBe(422);
		expect((await poser({ titre: "" })).status).toBe(422);
		expect((await poser({})).status).toBe(303);
		expect(await n.lire("/creations/musique")).toContain("Chanson de Kribi");
		const id = await env.DB.prepare("SELECT MAX(id) id FROM creation_exemples").first<number>("id"),
			changer = (suite: string) => a.envoyer(`${BASE}/reglages/exemples/${id}`, { suite });
		await changer("cacher");
		expect(await n.lire("/creations/musique")).not.toContain("Chanson de Kribi");
		await changer("supprimer");
		expect((await changer("montrer")).status).toBe(404);
	});
	it("ne prennent une image que dans la bibliothèque", async () => {
		const a = await proprietaire();
		expect((await a.aller(`${BASE}/reglages/image?pour=style-royal`)).status).toBe(200);
		expect((await a.aller(`${BASE}/reglages/image?pour=style-constructor`)).status).toBe(302);
		expect(
			(await a.envoyer(`${BASE}/reglages/image`, { pour: "style-royal", image: "inconnue" }))
				.status,
		).toBe(404);
	});
});
