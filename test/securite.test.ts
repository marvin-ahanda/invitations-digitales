/** Les protections, vérifiées sur toutes les routes du site : une route ajoutée demain est contrôlée d'office. */
import { env } from "cloudflare:workers";
import { beforeAll, describe, expect, it } from "vitest";
import app from "../src/index.tsx";
import { commander, envoyerVersion, lu, payee, proposer } from "./creations.ts";
import { jpeg } from "./images.ts";
import {
	creer,
	dossier,
	evenement,
	invites,
	Navigateur,
	organisateur,
	ORIGINE,
	proprietaire,
} from "./outils.ts";

let admin: Navigateur, awa: Navigateur, autre: Navigateur, code: string;
/** De vrais identifiants, ceux d'Awa : un refus ne doit rien à une adresse fausse. */
let valeurs: Record<string, string>;

const photo = (
	n: Navigateur,
	chemin: string,
	image: Uint8Array<ArrayBuffer>,
	champs: Record<string, string> = {},
) => {
	const f = new FormData();
	f.append("image", new File([image], "photo.jpg"));
	for (const [k, v] of Object.entries(champs)) {
		f.append(k, v);
	}
	return n.aller(chemin, { method: "POST", body: f, headers: { Origin: ORIGINE } });
};
/** Tout ce qui appartient à Awa ou au site. Une seule valeur changée se voit. */
async function empreinte(): Promise<string> {
	const tables = [
		"evenements",
		"invites",
		"commandes",
		"transactions",
		"historique",
		"versions",
		"fichiers",
		"galerie_photos",
		"auxiliaires",
		"forfaits",
		"reglages",
		"utilisateurs",
		"mcp_connexions",
		"mcp_demandes",
		"creations",
		"creation_taches",
		"creation_devis",
		"creation_paiements",
		"creation_versions",
		"creation_corrections",
		"creation_journal",
		"creation_exemples",
		"creation_styles",
	];
	const r = await env.DB.batch(tables.map((t) => env.DB.prepare(`SELECT * FROM ${t}`)));
	return JSON.stringify(r.map((x) => x.results));
}
const routes = (debut: string) => [
	...new Map(
		app.routes
			.filter(
				(r) =>
					["GET", "POST"].includes(r.method) && r.path.startsWith(debut) && !r.path.endsWith("*"),
			)
			.map((r) => [`${r.method} ${r.path}`, r]),
	).values(),
];
const adresse = (path: string) => {
	const quoi =
		["galerie", "bibliotheque", "commandes", "clients", "image/", "recu/"].find((x) =>
			path.includes(x),
		) ?? "id";
	return path.replaceAll(
		/:(\w+)(?:\{(?:[^{}]|\{[^}]*\})*\})?/g,
		(_, nom: string) =>
			valeurs[nom === "id" || quoi === "recu/" ? (nom === "reference" ? nom : quoi) : nom] ?? "1",
	);
};
const appeler = (n: Navigateur, r: { method: string; path: string }, origine = ORIGINE) =>
	r.method === "GET"
		? n.aller(adresse(r.path))
		: n.envoyer(adresse(r.path), { choix: "accepter", accord: "oui", statut: "paid" }, origine);

beforeAll(async () => {
	admin = await proprietaire();
	awa = await organisateur();
	autre = await organisateur();
	code = await creer(awa, { modele: "affiche-ocre" });
	await awa.envoyer(`/evenements/${code}/invites/ajouter`, {
		nom: "Rose",
		telephone: "677112233",
		places: "1",
	});
	await photo(awa, `/evenements/${code}/galerie/photos`, jpeg());
	await proposer(await commander(awa, "musique", { carton: code }));
	const reference = await payee(awa);
	await envoyerVersion(reference);
	await photo(admin, `/admin/studio/${code}/couverture`, jpeg(1080, 1920));
	await admin.envoyer(`/admin/studio/${code}/envoyer`);
	const [i] = await invites(code),
		f = await env.DB.prepare("SELECT id FROM fichiers WHERE origine = 'client'").first<string>(
			"id",
		),
		couverture = await env.DB.prepare(
			"SELECT id FROM fichiers WHERE origine = 'admin'",
		).first<string>("id"),
		{ commande } = await dossier(code);
	valeurs = {
		code,
		id: String(i.id),
		invite: String(i.id),
		jeton: i.jeton,
		photo: f ?? "",
		galerie: f ?? "",
		bibliotheque: couverture ?? "",
		commandes: String(commande.id),
		clients: String((await evenement(code)).utilisateur_id),
		fichier: `${code}.csv`,
		"image/": couverture ?? "",
		reference,
		"recu/": (await lu(reference)).paiements[0].reference,
		genre: "musique",
		image: `${i.id}.svg`,
		numero: "1",
		version: "1",
	};
});

describe("Accès", () => {
	it("sert ces mêmes adresses à qui y a droit, sinon les refus ne prouveraient rien", async () => {
		const refusees: Array<string> = [];
		for (const [n, debut] of [
			[admin, "/admin"],
			[awa, "/evenements/:code"],
			[awa, "/mes-creations/:reference"],
		] as const) {
			for (const r of routes(debut).filter((x) => x.method === "GET")) {
				if ((await appeler(n, r)).status >= 400) {
					refusees.push(r.path);
				}
			}
		}
		expect(refusees).toEqual([]);
	});
	it("ferme toute l'administration au visiteur et au client", async () => {
		const toutes = routes("/admin");
		expect(toutes.length).toBeGreaterThan(40);
		const avant = await empreinte();
		for (const r of toutes) {
			const nom = `${r.method} ${r.path}`,
				visiteur = await appeler(new Navigateur(), r);
			expect([302, 303], nom).toContain(visiteur.status);
			expect(visiteur.headers.get("Location"), nom).toContain("/compte/connexion");
			expect((await appeler(awa, r)).status, nom).toBe(404);
		}
		expect(await empreinte()).toBe(avant);
	});
	it("ferme le carton et les créations d'Awa à un autre client et à un visiteur", async () => {
		const toutes = [...routes("/evenements/:code"), ...routes("/mes-creations/:reference")];
		expect(toutes.length).toBeGreaterThan(28);
		const avant = await empreinte();
		for (const r of toutes) {
			const nom = `${r.method} ${r.path}`;
			for (const n of [autre, new Navigateur()]) {
				const rep = await appeler(n, r);
				expect([302, 303, 403, 404], nom).toContain(rep.status);
				if (rep.status < 400) {
					expect(rep.headers.get("Location"), nom).toContain("/compte/connexion");
				}
			}
		}
		expect(await empreinte()).toBe(avant);
	});
	it("refuse tout formulaire envoyé depuis un autre site, même à une session valable", async () => {
		const posts = routes("/").filter(
			(r) =>
				r.method === "POST" && !/^\/(oauth\/(register|token|revoke)|paiements|mcp)/.test(r.path),
		);
		expect(posts.length).toBeGreaterThan(50);
		const avant = await empreinte();
		for (const r of posts) {
			for (const n of [admin, awa]) {
				expect((await appeler(n, r, "https://pirate.exemple")).status, r.path).toBe(403);
			}
		}
		expect(await empreinte()).toBe(avant);
	});
	it("ignore un identifiant ou un rôle écrit dans le formulaire", async () => {
		await autre.envoyer("/evenements/nouveau", {
			type: "mariage",
			modele: "photo-arche",
			titre: "Vol",
			date: "2027-09-09",
			heure: "15:00",
			fuseau: "Africa/Douala",
			lieu: "Ici",
			indicatif: "237",
			nombre: "20",
			message_envoi: "Bonjour {nom} {lien}",
			utilisateur_id: "1",
			admin: "1",
			publie: "1",
			couverture_id: valeurs["photo"],
			capacite: "1000",
			droits: '["photo"]',
		});
		const e = await env.DB.prepare("SELECT * FROM evenements WHERE titre = 'Vol'").first<
			Record<string, unknown>
		>();
		const u = await env.DB.prepare("SELECT id, admin FROM utilisateurs WHERE email = ?")
			.bind(autre.email)
			.first<{ id: number; admin: number }>();
		expect(e).toMatchObject({
			utilisateur_id: u!.id,
			publie: 0,
			couverture_id: null,
			capacite: 0,
		});
		expect(u!.admin).toBe(0);
	});
});

describe("Fichiers et sessions", () => {
	it("garde une photo privée tant que sa galerie n'est pas publiée", async () => {
		const page = await awa.lire(`/evenements/${code}/galerie`),
			image = new RegExp(`/evenements/${code}/[^"' ]*${valeurs["photo"]}[^"' ]*`)
				.exec(page)![0]
				.replaceAll("&amp;", "&");
		expect((await awa.aller(image)).status).toBe(200);
		expect((await autre.aller(image)).status).toBe(404);
		expect((await new Navigateur().aller(image)).status).toBeGreaterThanOrEqual(302);
	});
	it("refuse un faux fichier, un fichier vide et un fichier trop lourd", async () => {
		const o = (s: string) => new TextEncoder().encode(s);
		const avant = await empreinte();
		for (const faux of [
			o("<script>alert(1)</script>".padEnd(200)),
			o("%PDF-1.7".padEnd(200)),
			new Uint8Array(0),
			o("GIF89a".padEnd(200)),
		]) {
			expect(
				(await photo(awa, `/evenements/${code}/galerie/photos`, faux)).status,
			).toBeGreaterThanOrEqual(400);
			expect(
				(await photo(admin, "/admin/bibliotheque", faux, { nom: "x" })).status,
			).toBeGreaterThanOrEqual(400);
		}
		const lourd = new Uint8Array(1_100_000);
		lourd.set(jpeg());
		expect((await photo(awa, `/evenements/${code}/galerie/photos`, lourd)).status).toBe(413);
		expect(await empreinte()).toBe(avant);
	});
	it("pose une session illisible par les scripts, et la ferme à la déconnexion", async () => {
		const n = await organisateur(),
			session = n.cookies.get("session")!;
		const { results } = await env.DB.prepare("SELECT * FROM sessions").all();
		expect(JSON.stringify(results)).not.toContain(session);
		await n.envoyer("/compte/deconnexion");
		n.cookies.set("session", session);
		expect((await n.aller("/evenements")).status).toBe(302);
	});
	it("protège chaque page par ses en-têtes", async () => {
		for (const [n, chemin] of [
			[new Navigateur(), "/"],
			[awa, `/evenements/${code}`],
			[admin, "/admin/assistants"],
			[new Navigateur(), `/i/${code}`],
			[new Navigateur(), "/absente"],
		] as const) {
			const { headers: h } = await n.aller(chemin);
			expect(h.get("Content-Security-Policy"), chemin).toContain("frame-ancestors 'none'");
			expect(h.get("X-Content-Type-Options"), chemin).toBe("nosniff");
			expect(h.get("Strict-Transport-Security"), chemin).toContain("max-age=");
		}
	});
	it("ne montre jamais une erreur interne", async () => {
		await env.DB.prepare("ALTER TABLE galerie_photos RENAME TO galerie_x").run();
		const r = await awa.aller(`/evenements/${code}/galerie`),
			t = await r.text();
		await env.DB.prepare("ALTER TABLE galerie_x RENAME TO galerie_photos").run();
		expect(r.status).toBe(500);
		expect(t).not.toMatch(/SQL|galerie_photos|stack/i);
		expect((await evenement(code)).titre).toBeTruthy();
	});
});
