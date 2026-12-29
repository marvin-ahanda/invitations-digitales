import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { numero } from "../src/forfaits.ts";
import { jour } from "../src/modele.ts";
import {
	carton,
	cle,
	creer,
	dossier,
	evenement,
	inviter,
	invites,
	Navigateur,
	organisateur,
	proprietaire,
} from "./outils.ts";

const compte = async (n: Navigateur) =>
	(await env.DB.prepare("SELECT id, formule, admin FROM utilisateurs WHERE email = ?")
		.bind(n.email)
		.first<{ id: number; formule: string; admin: number }>())!;

const chercher = (n: Navigateur, q: string, liste = "/admin") =>
	n.lire(`${liste}?q=${encodeURIComponent(q)}`);
const introuvables = async (statuts: Array<Promise<Response>>) =>
	(await Promise.all(statuts)).filter((r) => r.status !== 404).map((r) => r.url || r.status);

describe("accès à l'administration", () => {
	it("n'existe pas pour un client, ni en lecture ni en écriture", async () => {
		const client = await organisateur(),
			autre = await organisateur();
		const code = await creer(autre, {}, false),
			{ id } = await compte(autre),
			moi = await compte(client);
		expect(
			await introuvables([
				...[
					"/admin",
					"/admin/clients",
					`/admin/clients/${id}`,
					`/admin/evenements/${code}`,
					`/admin/evenements/${code}/photo`,
					"/admin/photos",
					"/admin/reglages",
					"/admin/x",
				].map((p) => client.aller(p)),
				...["suivi", "photo", "apercu-lien"].map((p) =>
					client.envoyer(`/admin/evenements/${code}/${p}`, { photo: "payee" }),
				),
				client.envoyer("/admin/reglages", { prix_photo: "1 F" }),
				client.envoyer(`/admin/clients/${id}`, { formule: "pro" }),
				client.envoyer(`/admin/clients/${moi.id}`, { formule: "pro" }),
			]),
		).toEqual([]);
		expect((await compte(autre)).formule).toBe("decouverte");
		expect((await compte(client)).formule).toBe("decouverte");
		expect(await client.lire("/evenements")).not.toContain("/admin");
	});
	it("demande d'abord de se connecter", async () => {
		const { id } = await compte(await organisateur()),
			passant = new Navigateur();
		for (const r of [
			await passant.aller(`/admin/clients/${id}`),
			await passant.envoyer(`/admin/clients/${id}`, { formule: "pro" }),
		]) {
			expect(r.status).toBe(302);
			expect(r.headers.get("Location")).toBe(
				`/compte/connexion?suite=${encodeURIComponent(`/admin/clients/${id}`)}`,
			);
		}
	});
	it("ne s'obtient pas en trafiquant l'inscription", async () => {
		const n = new Navigateur();
		n.email = "malin@exemple.fr";
		await n.envoyer("/compte/inscription", {
			prenom: "Malin",
			email: n.email,
			telephone: "655443322",
			cle: await cle("motdepasse-1"),
			admin: "1",
			formule: "pro",
		});
		expect(await compte(n)).toMatchObject({ admin: 0, formule: "decouverte" });
		expect((await n.aller("/admin")).status).toBe(404);
	});
	it("refuse une demande qui vient d'un autre site", async () => {
		const p = await proprietaire(),
			client = await organisateur(),
			{ id } = await compte(client);
		const r = await p.envoyer(`/admin/clients/${id}`, { formule: "pro" }, "https://ailleurs.test");
		expect(r.status).toBe(403);
		expect((await compte(client)).formule).toBe("decouverte");
	});
	it("s'ouvre au propriétaire, sans rester en mémoire dans le navigateur", async () => {
		const p = await proprietaire(),
			r = await p.aller("/admin");
		expect(r.status).toBe(200);
		expect(r.headers.get("Cache-Control")).toBe("private, no-store");
		expect(await p.lire("/evenements")).toContain('href="/admin"');
	});
});

describe("événements des clients", () => {
	it("montre ceux de tous les clients, brouillons compris, les plus récents d'abord", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			b = await organisateur();
		const ancien = await creer(a, { titre: "Mariage ancien" }),
			recent = await creer(b, { titre: "Baptême récent" }, false);
		await inviter(a, ancien, "Awa;677000000;2\nPaul;699000000");
		const page = await p.lire("/admin");
		expect(page.indexOf(recent)).toBeGreaterThan(0);
		expect(page.indexOf(recent)).toBeLessThan(page.indexOf(ancien));
		expect(page).toContain(b.email);
		expect(page).toMatch(/En ligne[\s\S]*Brouillon|Brouillon[\s\S]*En ligne/);
		expect(await chercher(p, ancien)).toContain("2 invités");
	});
	it("retrouve un événement par sa référence, son titre, son lieu ou son client, sans les accents", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			autre = await creer(await organisateur(), { titre: "Autre fête", lieu: "Ailleurs" });
		const code = await creer(a, { titre: "Zoé & Désiré", lieu: "Forêt d'Ébène" });
		for (const q of [code, "zoe & DESIRE", "foret d'eben", a.email.toUpperCase()]) {
			const page = await chercher(p, q);
			expect(page, q).toContain(`/admin/evenements/${code}`);
			expect(page, q).not.toContain(autre);
		}
		expect(await chercher(p, "zoé introuvable")).toContain("Aucun événement ne correspond.");
	});
	it("comprend le message WhatsApp du client, collé en entier", async () => {
		const p = await proprietaire(),
			code = await creer(await organisateur(), { titre: "Aïcha & Samuel, notre grand jour" });
		// Un champ de recherche retire les retours à la ligne du texte collé.
		const colle = `Bonjour, voici ma photo pour le carton « Aïcha & Samuel, notre grand jour ».Commande : ${numero((await dossier(code)).commande)}Référence : ${code}`;
		const page = await chercher(p, colle);
		expect(page).toContain(`/admin/evenements/${code}`);
		expect(page).toContain("1 événement<");
	});
	it("suit le titre et le lieu quand le client les modifie", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			code = await creer(a, { titre: "Premier titre" });
		await a.envoyer(`/evenements/${code}/modifier`, carton({ titre: "Été à Kribi" }));
		expect(await chercher(p, "ete a kribi")).toContain(code);
		expect(await chercher(p, "premier titre")).not.toContain(code);
	});
	it("montre tout ce que le client a saisi, sans nommer ses invités", async () => {
		const p = await proprietaire(),
			a = await organisateur();
		const code = await creer(
			a,
			{
				surtitre: "Les familles Mballa et Diop",
				phrase: "vous attendent",
				adresse: "Rue des Palmiers 12",
				lien_carte: "https://maps.app.goo.gl/abc",
				tenue: "Blanc et or",
				"couleurs[]": ["or", "blanc"],
				contact: "Rose 677 11 22 33",
				mot: "Venez <tous> !",
				limite_reponse: jour(10),
				"etape_heure[]": ["15:00", "19:30"],
				"etape_titre[]": ["Cérémonie", "Dîner"],
				"etape_lieu[]": ["", "Salle Azur"],
			},
			false,
		);
		const [i] = await inviter(a, code, "Fatou Secrète;677445566;3;Table 9");
		await a.envoyer(`/evenements/${code}/invites/${i.id}`, {
			nom: i.nom,
			telephone: i.telephone,
			places: "3",
			reponse: "2",
		});
		const page = await p.lire(`/admin/evenements/${code}`);
		for (const x of [
			code,
			a.email,
			"Mariage",
			"Arche fleurie",
			"Les familles Mballa et Diop",
			"vous attendent",
			"Rue des Palmiers 12",
			'href="https://maps.app.goo.gl/abc"',
			"Blanc et or",
			"Blanc, Doré",
			"Rose 677 11 22 33",
			"Venez &lt;tous&gt; !",
			"15 h : Cérémonie",
			"19 h 30 : Dîner, Salle Azur",
			"Brouillon",
		]) {
			expect(page, x).toContain(x);
		}
		expect(page).toMatch(/Personnes attendues<\/dt><dd>2</);
		for (const secret of ["Fatou", "677445566", i.jeton]) {
			expect(page).not.toContain(secret);
			expect(await p.lire("/admin")).not.toContain(secret);
		}
		expect((await p.aller("/admin/evenements/aaaaaaaaaa")).status).toBe(404);
	});
	it("affiche tel quel le code glissé dans un nom ou un titre, sans l'exécuter", async () => {
		const p = await proprietaire(),
			n = new Navigateur();
		n.email = '"><script>a@exemple.fr';
		await n.envoyer("/compte/inscription", {
			prenom: "<script>p",
			email: n.email,
			telephone: "655443322",
			cle: await cle("motdepasse-1"),
		});
		const code = await creer(n, { titre: "<script>t", lieu: "<script>l" }),
			{ id } = await compte(n);
		for (const page of [
			"/admin",
			"/admin/clients",
			`/admin/clients/${id}`,
			`/admin/evenements/${code}`,
		]) {
			const contenu = await p.lire(page);
			expect(contenu, page).toContain("&lt;script&gt;");
			expect(contenu, page).not.toMatch(/<script>|"><script/);
		}
	});
	it("ouvre au propriétaire le carton d'un brouillon, avec le retour vers l'administration", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			code = await creer(a, {}, false);
		const chezP = await p.aller(`/i/${code}`);
		expect(chezP.status).toBe(200);
		expect(await chezP.text()).toContain(`href="/admin/evenements/${code}"`);
		expect(await a.lire(`/i/${code}`)).toContain(`href="/evenements/${code}"`);
		expect(
			await introuvables([
				(await organisateur()).aller(`/i/${code}`),
				new Navigateur().aller(`/i/${code}`),
			]),
		).toEqual([]);
	});
	it("ne lui donne pas la main sur le carton d'un client", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			code = await creer(a),
			[i] = await inviter(a, code, "Awa");
		const base = `/evenements/${code}`;
		expect(
			await introuvables([
				p.aller(base),
				p.envoyer(`${base}/modifier`, carton({ titre: "Changé" })),
				p.envoyer(`${base}/supprimer`),
				p.envoyer(`${base}/invites/${i.id}/supprimer`),
			]),
		).toEqual([]);
		expect((await evenement(code)).titre).toBe("Aïcha & Samuel");
		expect(await invites(code)).toHaveLength(1);
	});
	it("découpe une longue liste en pages de 50", async () => {
		const p = await proprietaire(),
			a = await organisateur("pro"),
			code = await creer(a, { titre: "Modèle" }),
			{ id } = await compte(a);
		await env.DB.prepare(
			`INSERT INTO evenements (utilisateur_id, code, type, modele, titre, date, heure, fuseau, lieu, indicatif, message_envoi, modifie_le, cherche)
			SELECT utilisateur_id, 'serie' || value, e.type, modele, 'Série ' || value, date, heure, fuseau, lieu, indicatif, message_envoi, 1, 'serie ' || value
			FROM evenements e, json_each(?) WHERE code = ?`,
		)
			.bind(JSON.stringify(Array.from({ length: 51 }, (_, n) => n + 1)), code)
			.run();
		const premiere = await chercher(p, "serie "),
			seconde = await p.lire("/admin?q=serie+&page=2"),
			client = await p.lire(`/admin/clients/${id}?page=2`);
		expect(premiere).toContain("51 événements");
		expect(premiere).toContain("Page 1 sur 2");
		expect(premiere).toContain('/admin/evenements/serie51"');
		expect(premiere).not.toContain('/admin/evenements/serie1"');
		expect(seconde).toContain('/admin/evenements/serie1"');
		expect(seconde).not.toContain('/admin/evenements/serie2"');
		expect(client).toContain(`/admin/evenements/${code}"`);
		expect(client).toContain("Page 2 sur 2");
		expect(await p.lire("/admin?q=serie+&page=9")).toContain("Page 1 sur 2");
	});
});

describe("clients et formules", () => {
	it("retrouve un client par son adresse et montre ses événements, pas ceux des autres", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			code = await creer(a),
			autre = await creer(await organisateur());
		const { id } = await compte(a);
		const liste = await chercher(p, a.email, "/admin/clients");
		expect(liste).toContain("1 client<");
		expect(liste).toContain(`/admin/clients/${id}"`);
		expect(liste).toContain("1 événement<");
		const fiche = await p.lire(`/admin/clients/${id}`);
		expect(fiche).toContain(code);
		expect(fiche).not.toContain(autre);
		expect(await chercher(p, "personne@nulle.part", "/admin/clients")).toContain(
			"Aucun client ne correspond.",
		);
	});
	it("passe un compte en Pro, avec effet immédiat, puis le ramène sans rien effacer", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			{ id } = await compte(a);
		const un = await creer(a, { titre: "Un" }, true, "apercu");

		const r = await p.envoyer(`/admin/clients/${id}`, { formule: "pro" });
		expect(r.status).toBe(303);
		expect(r.headers.get("Location")).toBe(`/admin/clients/${id}`);
		expect(await p.lire(`/admin/clients/${id}`)).toContain("Test : formule Pro.");
		// Le forfait le plus complet est offert à tous ses événements, ceux qui attendaient compris.
		const deux = await creer(a, { titre: "Deux" }, true, "apercu");
		expect((await evenement(un)).capacite).toBe(100_000);
		expect((await evenement(deux)).capacite).toBe(100_000);
		expect((await dossier(deux)).commande).toMatchObject({
			forfait_code: "ultra",
			prix: 0,
			paiement: "paid",
		});

		await p.envoyer(`/admin/clients/${id}`, { formule: "decouverte" });
		expect((await compte(a)).formule).toBe("decouverte");
		expect((await a.aller(`/evenements/${deux}`)).status).toBe(200);
		const trois = await creer(a, { titre: "Trois" }, true, "apercu");
		expect((await evenement(trois)).capacite).toBe(0);
		expect((await evenement(deux)).capacite).toBe(100_000);
	});
	it("ne change que le compte visé", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			b = await organisateur();
		await p.envoyer(`/admin/clients/${(await compte(a)).id}`, { formule: "pro" });
		expect(await compte(a)).toMatchObject({ formule: "pro", admin: 0 });
		expect((await compte(b)).formule).toBe("decouverte");
	});
	it("refuse une formule ou un client qui n'existe pas", async () => {
		const p = await proprietaire(),
			a = await organisateur(),
			{ id } = await compte(a);
		expect(
			await introuvables([
				...["", "gratuite", "toString", "__proto__"].map((formule) =>
					p.envoyer(`/admin/clients/${id}`, { formule }),
				),
				p.envoyer("/admin/clients/999999", { formule: "pro" }),
				p.aller("/admin/clients/999999"),
				p.aller("/admin/clients/abc"),
			]),
		).toEqual([]);
		expect((await compte(a)).formule).toBe("decouverte");
	});
});
