/** Les règles d'une création exclusive : devis, paiement, versions et corrections, sans passer par les pages. */
import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import {
	accepterDevis,
	annulerCreation,
	approuver,
	avancer,
	corriger,
	correctionsDe,
	demander,
	deviser,
	encaisserCreation,
	echouerCreation,
	lireCreation,
	noterEnvoi,
	noterFichiers,
	ouvrirPaiement,
	recevoir,
	refuserDevis,
	rembourserCreation,
	trancher,
} from "../src/creations/base.ts";
import type { Demande, Dossier, LigneDevis } from "../src/creations/base.ts";
import { complexiteDe, exigences, resume } from "../src/creations/offres.ts";
import type { Offre } from "../src/creations/offres.ts";
import { organisateur } from "./outils.ts";

const CLIENT = { cote: "client", nom: "Aïcha" } as const,
	STUDIO = { cote: "studio", nom: "Marvin" } as const;
const MUSIQUE = {
		duree: "m1",
		univers: "makossa",
		ambiance: "festive",
		paroles: "simples",
		production: "vocal",
		prenoms: "Aïcha et Samuel",
		message: "Dix ans d'amour",
	},
	VIDEO = {
		duree: "s30",
		style: "autre",
		style_autre: "Bande dessinée",
		motion: "classique",
		photos: 8,
		clips: 0,
		logo: "non",
		formats: ["vertical", "horizontal"],
		vision: "La mer",
	};
let envois = 0;
async function nouvelle(offre: Offre = "musique", reste: Partial<Demande> = {}) {
	const n = await organisateur(),
		id = (await env.DB.prepare("SELECT id FROM utilisateurs WHERE email = ?")
			.bind(n.email)
			.first<number>("id"))!,
		demande: Demande = {
			offre,
			type: "mariage",
			nom_type: "",
			noms: "Aïcha & Samuel",
			date: "2027-04-10",
			description: "",
			client: "Aïcha Ndongo",
			whatsapp: "237655443322",
			email: "",
			ville: "Douala",
			pays: "Cameroun",
			prix_depart: 2000,
			evenement_id: null,
			envoi: `envoi-${++envois}`,
			briefs: {
				...(offre === "video" ? null : { musique: MUSIQUE }),
				...(offre === "musique" ? null : { video: VIDEO }),
			},
			...reste,
		},
		reference = (await demander(demande, id))!;
	return {
		id,
		demande,
		reference,
		d: async () => (await lireCreation(reference))!,
	};
}
const ligne = (prix: number, genre: LigneDevis["genre"] = "musique"): LigneDevis => ({
	genre,
	nom: `Création ${genre}`,
	prix,
});
const proposer = async (
	d: Dossier,
	lignes: Array<LigneDevis>,
	corrections = { musique: 1, video: 1 },
) =>
	deviser(
		d,
		{ lignes, corrections, complexite: "moyenne", commentaire: "", livraison_le: "2027-03-01" },
		true,
		STUDIO,
	);
const accepter = async (d: Dossier) => {
	const q = d.devis.find((x) => x.etat === "envoye")!;
	return accepterDevis(d, q.id, q.total, CLIENT);
};
/** Une musique payée, prête à commencer. */
async function payee(prix = 6000, corrections = 1) {
	const x = await nouvelle();
	await proposer(await x.d(), [ligne(prix)], { musique: corrections, video: 0 });
	await accepter(await x.d());
	await recevoir(await x.d(), STUDIO);
	return x;
}

describe("la demande", () => {
	it("naît avec une référence, une tâche et une ligne de journal, sans carton", async () => {
		const x = await nouvelle(),
			d = await x.d();
		expect(x.reference).toMatch(/^CR-[B-Z2-9]{6}$/);
		expect(d.c).toMatchObject({ paiement: "unpaid", prix: null, du: 0, nouveau_admin: 1 });
		expect(d.taches).toMatchObject([
			{ genre: "musique", etape: "new_request", fichiers: "inutiles" },
		]);
		expect(d.journal).toHaveLength(1);
		expect(d.carton).toBeNull();
	});
	it("ne se crée qu'une fois, même envoyée deux fois", async () => {
		const x = await nouvelle();
		expect(await demander(x.demande, x.id)).toBe(x.reference);
		expect((await x.d()).taches).toHaveLength(1);
	});
	it("d'un pack a deux demandes et deux tâches", async () => {
		const d = await (await nouvelle("pack")).d();
		expect(d.taches.map((t) => [t.genre, t.fichiers])).toEqual([
			["musique", "inutiles"],
			["video", "attendus"],
		]);
		expect(d.taches[0].brief["univers"]).toBe("makossa");
		expect(d.taches[1].brief["univers"]).toBeUndefined();
	});
	it("est refusée à la seizième ouverte", async () => {
		const x = await nouvelle();
		for (let i = 0; i < 14; i++) {
			expect(await demander({ ...x.demande, envoi: `suite-${i}` }, x.id)).not.toBeNull();
		}
		expect(await demander({ ...x.demande, envoi: "suite-15" }, x.id)).toBeNull();
	});
	it("n'est lue que par son client", async () => {
		const x = await nouvelle(),
			autre = await nouvelle();
		expect(await lireCreation(x.reference, x.id)).not.toBeNull();
		expect(await lireCreation(x.reference, autre.id)).toBeNull();
	});
	it("se résume et s'évalue", () => {
		expect(resume("video", VIDEO)).toContainEqual(["Style visuel", "Autre : Bande dessinée"]);
		expect(resume("video", VIDEO)).toContainEqual(["Formats", "Vertical 9:16, Horizontal 16:9"]);
		expect(resume("video", VIDEO).map(([nom]) => nom)).not.toContain("Vidéos à intégrer");
		expect(complexiteDe(exigences("musique", MUSIQUE))).toBe("simple");
		expect(complexiteDe(exigences("musique", { ...MUSIQUE, duree: "plus" }))).toBe("moyenne");
	});
});

describe("le devis", () => {
	it("en préparation reste invisible au client", async () => {
		const x = await nouvelle();
		await deviser(
			await x.d(),
			{
				lignes: [ligne(9000)],
				corrections: {},
				complexite: "elevee",
				commentaire: "",
				livraison_le: "",
			},
			false,
			STUDIO,
		);
		expect((await x.d()).devis).toHaveLength(1);
		const vu = (await lireCreation(x.reference, x.id))!;
		expect(vu.devis).toHaveLength(0);
		expect(vu.taches[0].etape).toBe("under_review");
	});
	it("se modifie tant qu'il n'est pas accepté, et l'historique reste", async () => {
		const x = await nouvelle();
		await proposer(await x.d(), [ligne(6000)]);
		const ancien = (await x.d()).devis[0];
		await proposer(await x.d(), [ligne(5000)]);
		const d = await x.d();
		expect(d.devis.map((q) => [q.version, q.etat, q.total])).toEqual([
			[2, "envoye", 5000],
			[1, "remplace", 6000],
		]);
		// L'ancien, resté ouvert dans un onglet, ne s'accepte plus.
		expect(await accepterDevis(d, ancien.id, 6000, CLIENT)).toBe(false);
		// Ni le nouveau au prix de l'ancien.
		expect(await accepterDevis(d, d.devis[0].id, 6000, CLIENT)).toBe(false);
	});
	it("accepté fixe le prix, avec une copie de la demande", async () => {
		const x = await nouvelle();
		await proposer(await x.d(), [ligne(6000)]);
		expect(await accepter(await x.d())).toBe(true);
		const d = await x.d();
		expect(d.c).toMatchObject({ prix: 6000, du: 6000, livraison_le: "2027-03-01" });
		expect(d.taches[0]).toMatchObject({ etape: "quote_accepted", corrections: 1 });
		const copie = await env.DB.prepare(
			"SELECT instantane FROM creation_devis WHERE etat = 'accepte' AND creation_id = ?",
		)
			.bind(d.c.id)
			.first<string>("instantane");
		expect(copie).toContain("Makossa");
	});
	it("refusé ramène la demande à l'étude", async () => {
		const x = await nouvelle();
		await proposer(await x.d(), [ligne(6000)]);
		const d = await x.d();
		expect(await refuserDevis(d, d.devis[0].id, "Trop cher", CLIENT)).toBe(true);
		expect((await x.d()).taches[0].etape).toBe("under_review");
		expect((await x.d()).devis[0]).toMatchObject({ etat: "refuse", motif: "Trop cher" });
	});
	it("offert lance la création sans paiement", async () => {
		const x = await nouvelle();
		await proposer(await x.d(), [ligne(0)]);
		await accepter(await x.d());
		const d = await x.d();
		expect(d.c).toMatchObject({ prix: 0, paiement: "paid" });
		expect(d.taches[0].etape).toBe("paid");
	});
	it("révisé ne vaut que s'il est accepté, et ne demande que la différence", async () => {
		const x = await payee(6000);
		await proposer(await x.d(), [ligne(9000)]);
		let d = await x.d();
		expect(d.c).toMatchObject({ prix: 6000, du: 0, paiement: "paid" });
		await refuserDevis(d, d.devis[0].id, "", CLIENT);
		expect((await x.d()).devis.find((q) => q.etat === "accepte")?.total).toBe(6000);
		await proposer(await x.d(), [ligne(8000)]);
		await accepter(await x.d());
		d = await x.d();
		expect(d.c).toMatchObject({ prix: 8000, du: 2000, paye: 6000, paiement: "partially_paid" });
		// Le travail commencé continue.
		expect(d.taches[0].etape).toBe("paid");
		expect(await proposer(d, [ligne(5000)])).toContain("remboursement");
	});
	it("refuse les prix absurdes et les lignes étrangères à la commande", async () => {
		const d = await (await nouvelle()).d();
		expect(await proposer(d, [])).not.toBeNull();
		expect(await proposer(d, [ligne(-5)])).not.toBeNull();
		expect(await proposer(d, [ligne(12.5)])).not.toBeNull();
		expect(await proposer(d, [ligne(5000, "video")])).not.toBeNull();
	});
});

describe("le paiement", () => {
	it("ne se compte qu'une fois et lance chaque création du pack", async () => {
		const x = await nouvelle("pack");
		await proposer(await x.d(), [ligne(4000), ligne(8000, "video")]);
		await accepter(await x.d());
		const p = await ouvrirPaiement(await x.d(), "saspay");
		expect(JSON.parse(p.parts)).toEqual({ musique: 4000, video: 8000 });
		expect((await x.d()).taches.map((t) => t.etape)).toEqual([
			"payment_pending",
			"payment_pending",
		]);
		expect(await encaisserCreation(p, "TX1", "SasPay")).toBe(true);
		expect(await encaisserCreation(p, "TX1", "SasPay")).toBe(false);
		const d = await x.d();
		expect(d.c).toMatchObject({ paye: 12_000, du: 0, paiement: "paid" });
		expect(d.taches.map((t) => t.etape)).toEqual(["paid", "awaiting_assets"]);
	});
	it("échoué, se recommence", async () => {
		const x = await nouvelle();
		await proposer(await x.d(), [ligne(6000)]);
		await accepter(await x.d());
		await echouerCreation(await ouvrirPaiement(await x.d(), "saspay"), "SasPay", "refusé");
		const d = await x.d();
		expect(d.c).toMatchObject({ paiement: "failed", du: 6000, paye: 0 });
		expect(d.taches[0].etape).toBe("quote_accepted");
	});
	it("remboursé en entier arrête la commande ; en partie, non", async () => {
		const x = await payee(6000);
		let d = await x.d();
		expect(await rembourserCreation(d, d.paiements[0], 7000, STUDIO)).not.toBeNull();
		await rembourserCreation(d, d.paiements[0], 1000, STUDIO);
		d = await x.d();
		expect(d.c).toMatchObject({
			paye: 5000,
			rembourse: 1000,
			paiement: "partially_refunded",
			du: 0,
		});
		expect(d.taches[0].etape).toBe("paid");
		await rembourserCreation(d, d.paiements[0], 5000, STUDIO);
		d = await x.d();
		expect(d.c.paiement).toBe("refunded");
		expect(d.taches[0].etape).toBe("cancelled");
	});
	it("absent, rien ne se fabrique ni ne se livre", async () => {
		const x = await nouvelle();
		await proposer(await x.d(), [ligne(6000)]);
		await accepter(await x.d());
		const d = await x.d();
		expect(await avancer(d, d.taches[0], "in_production", STUDIO)).toBe(false);
		expect(
			await noterEnvoi(d, d.taches[0], { finale: false, formats: [], commentaire: "" }, STUDIO),
		).toContain("payée");
	});
	it("empêche l'annulation ; avant lui, le client annule", async () => {
		const x = await payee();
		expect(await annulerCreation(await x.d(), CLIENT)).toBe(false);
		const y = await nouvelle();
		await proposer(await y.d(), [ligne(6000)]);
		expect(await annulerCreation(await y.d(), CLIENT)).toBe(true);
		expect((await y.d()).taches[0].etape).toBe("cancelled");
		expect((await y.d()).devis[0].etat).toBe("remplace");
		expect(await proposer(await y.d(), [ligne(5000)])).toContain("annulée");
	});
});

describe("la création", () => {
	const apercu = async (d: Dossier) =>
		noterEnvoi(d, d.taches[0], { finale: false, formats: [], commentaire: "" }, STUDIO);
	it("va de l'aperçu à la livraison", async () => {
		const x = await payee();
		let d = await x.d();
		expect(await avancer(d, d.taches[0], "in_production", STUDIO)).toBe(true);
		expect(await avancer(await x.d(), d.taches[0], "in_production", STUDIO)).toBe(false);
		await apercu(await x.d());
		d = await x.d();
		expect(d.taches[0].etape).toBe("awaiting_client_approval");
		expect(await approuver(d, d.versions[0], CLIENT)).toBe(true);
		d = await x.d();
		expect(d.taches[0].etape).toBe("final_version_ready");
		const finale = { finale: true, commentaire: "" };
		expect(await noterEnvoi(d, d.taches[0], { ...finale, formats: [] }, STUDIO)).not.toBeNull();
		await noterEnvoi(d, d.taches[0], { ...finale, formats: ["MP3", "WAV"] }, STUDIO);
		d = await x.d();
		expect(d.versions[0]).toMatchObject({ numero: 2, finale: 1, formats: "MP3, WAV" });
		expect(d.taches[0].etape).toBe("delivered");
		await approuver(d, d.versions[0], CLIENT);
		expect((await x.d()).taches[0].etape).toBe("completed");
	});
	it("retient la version finale tant qu'il reste à payer", async () => {
		const x = await payee(6000);
		await proposer(await x.d(), [ligne(9000)]);
		await accepter(await x.d());
		const d = await x.d();
		expect(
			await noterEnvoi(d, d.taches[0], { finale: true, formats: ["MP3"], commentaire: "" }, STUDIO),
		).toContain("à payer");
	});
	it("compte les corrections comprises, puis laisse décider l'administration", async () => {
		const x = await payee();
		await apercu(await x.d());
		let d = await x.d();
		expect(await corriger(d, d.versions[0], "mineure", "Mon prénom", CLIENT)).toBe(true);
		// Trop tard : cette version a déjà reçu un avis.
		expect(await corriger(d, d.versions[0], "mineure", "Encore", CLIENT)).toBeNull();
		d = await x.d();
		expect(correctionsDe(d, d.taches[0])).toEqual({ prises: 1, restent: 0 });
		expect(d.taches[0].etape).toBe("revision_requested");
		await apercu(d);
		d = await x.d();
		expect(d.corrections[0].etat).toBe("faite");
		expect(await corriger(d, d.versions[0], "mineure", "La voix", CLIENT)).toBe(false);
		d = await x.d();
		expect(d.corrections[0].etat).toBe("demandee");
		expect(await trancher(d, d.corrections[0], "refusee", "Hors devis", STUDIO)).toBe(true);
		d = await x.d();
		expect(d.versions[0].avis).toBe("attente");
		expect(d.taches[0].etape).toBe("awaiting_client_approval");
	});
	it("une correction sur devis attend l'accord du client, et retombe s'il refuse", async () => {
		const x = await payee();
		await apercu(await x.d());
		let d = await x.d();
		// Changer la demande n'est jamais compris.
		expect(await corriger(d, d.versions[0], "brief", "Du gospel", CLIENT)).toBe(false);
		d = await x.d();
		await trancher(d, d.corrections[0], "devis", "", STUDIO);
		await proposer(await x.d(), [ligne(9000)]);
		d = await x.d();
		await refuserDevis(d, d.devis[0].id, "", CLIENT);
		d = await x.d();
		expect(d.corrections[0].etat).toBe("refusee");
		expect(d.taches[0].etape).toBe("awaiting_client_approval");
		expect(await corriger(d, d.versions[0], "nouvelle", "Tout refaire", CLIENT)).toBe(false);
		d = await x.d();
		await trancher(d, d.corrections[0], "devis", "", STUDIO);
		await proposer(await x.d(), [ligne(9000)]);
		await accepter(await x.d());
		expect((await x.d()).corrections[0].etat).toBe("acceptee");
	});
	it("suit les fichiers, et le client ne peut que dire qu'il les a envoyés", async () => {
		const x = await nouvelle("video");
		let d = await x.d();
		expect(await noterFichiers(d, d.taches[0], "recus", CLIENT)).toBe(false);
		expect(await noterFichiers(d, d.taches[0], "annonces", CLIENT)).toBe(true);
		await proposer(await x.d(), [ligne(8000, "video")]);
		await accepter(await x.d());
		await recevoir(await x.d(), STUDIO);
		d = await x.d();
		expect(d.taches[0].etape).toBe("awaiting_assets");
		await noterFichiers(d, d.taches[0], "recus", STUDIO);
		expect((await x.d()).taches[0]).toMatchObject({ etape: "assets_received", fichiers: "recus" });
	});
	it("d'un pack avance chacune de son côté", async () => {
		const x = await nouvelle("pack");
		await proposer(await x.d(), [ligne(4000), ligne(8000, "video")]);
		await accepter(await x.d());
		await recevoir(await x.d(), STUDIO);
		let d = await x.d();
		await noterEnvoi(d, d.taches[0], { finale: true, formats: ["MP3"], commentaire: "" }, STUDIO);
		d = await x.d();
		expect(d.taches.map((t) => t.etape)).toEqual(["delivered", "awaiting_assets"]);
	});
});
