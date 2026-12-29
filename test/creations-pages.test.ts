/** Les pages publiques des créations exclusives : présentation, demande en étapes et contrôles du serveur. */
import { env } from "cloudflare:workers";
import { afterEach, describe, expect, it } from "vite-plus/test";
import { ecrireVente, lireVente } from "../src/creations/offres.ts";
import { commander, demande, lu } from "./creations.ts";
import { creer, Navigateur, organisateur } from "./outils.ts";

const visiteur = () => new Navigateur();
afterEach(async () => {
	await env.DB.batch(
		["DELETE FROM reglages WHERE cle = 'creations'", "DELETE FROM creation_exemples"].map((x) =>
			env.DB.prepare(x),
		),
	);
});

describe("la présentation", () => {
	it("montre les deux prestations et leurs prix, sur l'accueil et sur la page", async () => {
		for (const page of ["/", "/creations"]) {
			const html = await visiteur().lire(page);
			expect(html).toContain("Musique personnalisée");
			expect(html).toContain("Invitation vidéo personnalisée");
			expect(html).toMatch(/2\s000\sFCFA/);
			expect(html).toMatch(/4\s000\sFCFA/);
			expect(html).toMatch(/5\s000\sFCFA/);
		}
	});
	it("a une page par prestation", async () => {
		const n = visiteur(),
			musique = await n.lire("/creations/musique"),
			video = await n.lire("/creations/video");
		expect(musique).toContain("Votre histoire mérite sa propre mélodie.");
		expect(musique).toContain("Composition musicale originale");
		expect(video).toContain("Votre événement mérite une entrée en scène exceptionnelle.");
		expect(video).toContain('class="couverture-film"');
		expect(video).toMatch(/src="\/films\/save-the-date\.mp4\?v=\d+"/);
		expect(video).not.toMatch(/huit styles|styles-video/i);
		expect((await n.aller("/creations/pack")).status).toBe(404);
	});
	it("ne montre une réalisation qu'une fois ajoutée, et masque celles qui sont inactives", async () => {
		const n = visiteur();
		expect(await n.lire("/creations/video")).not.toContain('class="lecteur');
		await env.DB.prepare(
			`INSERT INTO creation_exemples (genre, titre, lien, actif) VALUES
			('video', 'Mariage à Kribi', 'https://youtu.be/dQw4w9WgXcQ', 1), ('video', 'Cachée', 'https://youtu.be/aaaaaaaaaaa', 0)`,
		).run();
		const html = await n.lire("/creations/video");
		expect(html).toContain("Mariage à Kribi");
		expect(html).not.toContain("Cachée");
		expect(await n.lire("/creations/musique")).not.toContain("Mariage à Kribi");
	});
	it("suit les prix et les offres que règle l'administration", async () => {
		const v = await lireVente();
		await ecrireVente({
			...v,
			musique: { prix: 3500, actif: true },
			pack: { prix: 5000, actif: false },
		});
		const n = await organisateur(),
			html = await n.lire("/creations");
		expect(html).toMatch(/3\s500\sFCFA/);
		expect(html).not.toContain("/creations/pack/commander");
		expect((await n.aller("/creations/pack/commander")).headers.get("Location")).toBe("/creations");
		expect(
			(await n.envoyer("/creations/pack/commander", demande("pack"))).headers.get("Location"),
		).toBe("/creations");
		expect((await lu(await commander(n))).c.prix_depart).toBe(3500);
	});
	it("ne sert pas les images de la bibliothèque qui n'illustrent rien", async () => {
		expect((await visiteur().aller("/creations/image/aaaaaaaaaaaaaaaa")).status).toBe(404);
	});
});

describe("la demande", () => {
	it("se remplit sans compte, et demande de se connecter pour l'envoi", async () => {
		const n = visiteur();
		expect((await n.aller("/creations/musique/commander")).status).toBe(200);
		const r = await n.envoyer(
			"/creations/musique/commander",
			demande("musique", { noms: "Refusés & Gardés" }),
		);
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("Refusés &amp; Gardés");
		expect(
			await env.DB.prepare(
				"SELECT COUNT(*) n FROM creations WHERE noms = 'Refusés & Gardés'",
			).first("n"),
		).toBe(0);
	});
	it("de musique arrive entière, sans carton", async () => {
		const n = await organisateur(),
			d = await lu(await commander(n, "musique", { musique_histoire: "Rencontrés à Kribi" }));
		expect(d.c).toMatchObject({
			offre: "musique",
			whatsapp: "+237655443322",
			ville: "Douala",
			evenement_id: null,
			prix_depart: 2000,
			prix: null,
		});
		expect(d.taches).toHaveLength(1);
		expect(d.taches[0].brief).toMatchObject({ univers: "makossa", histoire: "Rencontrés à Kribi" });
	});
	it("de vidéo garde plusieurs formats et attend les fichiers", async () => {
		const n = await organisateur(),
			d = await lu(
				await commander(n, "video", {
					"video_formats[]": ["vertical", "horizontal", "carre"],
					video_motion: "elabore",
				}),
			);
		expect(d.taches[0].brief["formats"]).toHaveLength(3);
		expect(d.taches[0].fichiers).toBe("attendus");
	});
	it("d'un pack crée deux demandes distinctes", async () => {
		const d = await lu(await commander(await organisateur(), "pack"));
		expect(d.c.prix_depart).toBe(5000);
		expect(d.taches.map((t) => t.genre)).toEqual(["musique", "video"]);
	});
	it("incomplète, est refusée avec ses réponses remises en place", async () => {
		const n = await organisateur(),
			r = await n.envoyer(
				"/creations/video/commander",
				demande("video", { noms: "", telephone: "12", conditions: "", video_style: "inconnu" }),
			),
			html = await r.text();
		expect(r.status).toBe(422);
		expect(html).toContain("Dites-nous pour qui est cette création.");
		expect(html).toContain("Ce numéro n&#39;est pas valable.");
		expect(html).toContain("Acceptez les conditions");
		expect(html).toContain("Choisissez une réponse.");
		expect(html).toContain("La mer au coucher du soleil");
	});
	it("ignore un prix glissé dans le formulaire", async () => {
		const d = await lu(
			await commander(await organisateur(), "musique", { prix: "1", prix_depart: "1" }),
		);
		expect(d.c).toMatchObject({ prix_depart: 2000, prix: null, du: 0 });
	});
	it("envoyée deux fois, ne crée qu'une commande", async () => {
		const n = await organisateur(),
			envoi = "abcdefgh12345678";
		expect(await commander(n, "musique", { envoi })).toBe(await commander(n, "musique", { envoi }));
	});
	it("part d'un carton de la personne, jamais de celui d'une autre", async () => {
		const n = await organisateur(),
			code = await creer(n, { titre: "Prisca & Loïc" });
		expect(await n.lire(`/creations/musique/commander?carton=${code}`)).toContain(
			"Prisca &amp; Loïc",
		);
		expect((await lu(await commander(n, "musique", { carton: code }))).carton?.code).toBe(code);
		const autre = await organisateur();
		expect(await autre.lire(`/creations/musique/commander?carton=${code}`)).not.toContain("Prisca");
		expect((await lu(await commander(autre, "musique", { carton: code }))).carton).toBeNull();
	});
});
