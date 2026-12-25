import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { numero } from "../src/forfaits.ts";
import { fichier, jpeg, webp } from "./images.ts";
import { creer, dossier, evenement, Navigateur, organisateur, proprietaire } from "./outils.ts";
import type { Champs } from "./outils.ts";

const B = "/admin/bibliotheque";
const importer = async (p: Navigateur, champs: Champs = {}) => {
	const r = await p.envoyer(B, {
		image: fichier(webp(1080, 1920)),
		mini: fichier(jpeg(360, 640)),
		nom: "Couverture.webp",
		...champs,
	});
	return { r, id: r.ok ? (await r.json<{ id: string }>()).id : "" };
};
const lire = (id: string) =>
	env.DB.prepare("SELECT * FROM fichiers WHERE id = ?").bind(id).first<Record<string, unknown>>();

describe("bibliothèque de l'administration", () => {
	it("importe, classe, retrouve et montre une image", async () => {
		const p = await proprietaire(),
			code = await creer(await organisateur()),
			{ commande } = await dossier(code);
		const { id } = await importer(p, {
			nom: "Élégance dorée.webp",
			dossier: "Mariages",
			commande: numero(commande),
		});
		expect(id).toMatch(/^[a-z0-9]{16}$/);
		expect(await lire(id)).toMatchObject({
			origine: "admin",
			evenement_id: (await evenement(code)).id,
			largeur: 1080,
			hauteur: 1920,
			type: "image/webp",
		});
		for (const q of ["elegance", id, "?dossier=Mariages"]) {
			const page = await p.lire(q.startsWith("?") ? B + q : `${B}?q=${q}`);
			expect(page, q).toContain(id);
		}
		expect(await p.lire(`${B}?q=absente`)).not.toContain(id);
		const r = await p.aller(`${B}/${id}/image`);
		expect(r.headers.get("Content-Type")).toBe("image/webp");
		expect(r.headers.get("Cache-Control")).toContain("private");
		expect((await p.aller(`${B}/${id}/image?mini`)).headers.get("Content-Type")).toBe("image/jpeg");
	});
	it("renomme, déplace, détache, archive et supprime", async () => {
		const p = await proprietaire(),
			code = await creer(await organisateur()),
			{ id } = await importer(p, { commande: code });
		await p.envoyer(`${B}/${id}`, { nom: "Neuve", dossier: "Finis", commande: "" });
		expect(await lire(id)).toMatchObject({ nom: "Neuve", dossier: "Finis", evenement_id: null });
		await p.envoyer(`${B}/${id}`, { suite: "archiver" });
		expect(await p.lire(B)).not.toContain(id);
		expect(await p.lire(`${B}?archives`)).toContain(id);
		await p.envoyer(`${B}/${id}`, { suite: "ressortir" });
		expect(await p.lire(B)).toContain(id);
		await p.envoyer(`${B}/${id}`, { suite: "effacer" });
		expect(await lire(id)).toBeNull();
	});
	it("refuse un faux fichier et une commande inconnue", async () => {
		const p = await proprietaire();
		const faux = await importer(p, { image: new File(["<svg>".padEnd(99)], "x.png") });
		expect(faux.r.status).toBe(422);
		const perdue = await importer(p, { commande: "CT-99999" });
		expect(perdue.r.status).toBe(422);
		expect(await perdue.r.text()).toContain("Aucun carton");
	});
	it("n'existe pas pour un client, même avec l'identifiant d'un fichier", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			{ id } = await importer(p);
		for (const adresse of [B, `${B}/${id}`, `${B}/${id}/image`]) {
			expect((await n.aller(adresse)).status).toBe(404);
			expect((await new Navigateur().aller(adresse)).status).toBe(302);
		}
		expect((await importer(n)).r.status).toBe(404);
		await n.envoyer(`${B}/${id}`, { suite: "effacer" });
		expect(await lire(id)).not.toBeNull();
	});
	it("ne montre pas les photos des clients, et ne les efface pas", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n);
		const r = await n.envoyer(`/evenements/${code}/galerie/photos`, {
			image: fichier(jpeg()),
			mini: fichier(jpeg(64, 80)),
			nom: "Privée",
		});
		const { id } = await r.json<{ id: string }>();
		expect(await p.lire(`${B}?q=${id}`)).not.toContain(`${B}/${id}`);
		expect((await p.envoyer(`${B}/${id}`, { suite: "effacer" })).status).toBe(404);
		expect(await lire(id)).not.toBeNull();
	});
});
