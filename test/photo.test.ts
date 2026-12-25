import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { numero } from "../src/forfaits.ts";
import {
	carton,
	creer,
	dossier,
	evenement,
	inviter,
	Navigateur,
	organisateur,
	ORIGINE,
	proprietaire,
} from "./outils.ts";
import type { Champs } from "./outils.ts";
import { fichier, jpeg, webp } from "./images.ts";

const OCRE: Champs = { modele: "affiche-ocre", titre: "Jean & Pauline" };
/** Le calque terminé, envoyé par la page « Poser la photo » du Studio. */
const poser = (n: Navigateur, code: string, image = webp(1080, 1920), modele = "affiche-ocre") =>
	n.envoyer(`/admin/studio/${code}/photo`, { image: fichier(image), nom: "photo", modele });
/** Le brouillon part chez le client, qui l'accepte et le publie. */
async function valider(p: Navigateur, n: Navigateur, code: string) {
	await p.envoyer(`/admin/studio/${code}/envoyer`);
	await n.envoyer(`/evenements/${code}/validation`, { choix: "accepter" });
	await n.envoyer(`/evenements/${code}/validation`, { choix: "publier" });
}
const calque = (page: string) =>
	/<image class="personne" href="([^"]+)"/.exec(page)?.[1].replaceAll("&amp;", "&");
/** Le message que WhatsApp propose d'envoyer. */
const messageDe = (r: Response) => new URL(r.headers.get("Location")!).searchParams.get("text")!;

describe("fenêtre des forfaits", () => {
	it("s'ouvre sur un modèle avec photo tant que le forfait ne la comprend pas", async () => {
		const n = await organisateur();
		const affiche = await creer(n, OCRE, true, "decouverte"),
			libre = await creer(n, {}, true, "decouverte"),
			payant = await creer(n, OCRE, true, "essentiel");
		for (const page of [
			await n.lire("/evenements/nouveau?comme=coeurs"),
			await n.lire(`/evenements/${affiche}`),
		]) {
			expect(page).toContain('<dialog id="offre"');
			expect(page).toContain("Réservé aux forfaits payants");
			expect(page).toContain("7\u00A0000\u00A0FCFA");
			expect(page).toContain("data-offre=");
		}
		for (const code of [libre, payant]) {
			const page = await n.lire(`/evenements/${code}`);
			expect(page).not.toContain('id="offre"');
			expect(page).not.toContain("data-offre=");
		}
	});
	it("reste facultative : sans elle, le carton se publie avec une silhouette", async () => {
		const n = await organisateur(),
			code = await creer(n, OCRE, true, "decouverte"),
			page = await new Navigateur().lire(`/i/${code}`);
		expect(page).toContain('class="carte affiche"');
		expect(calque(page)).toBeUndefined();
		expect(await evenement(code)).toMatchObject({ publie: 1, photo_demandee_le: null });
	});
	it("mène au premier forfait avec photo, même après une erreur de saisie", async () => {
		const n = await organisateur();
		const refus = await n.envoyer(
			"/evenements/nouveau",
			carton({ ...OCRE, titre: "", photo: "1" }),
		);
		expect(refus.status).toBe(422);
		expect(await refus.text()).toContain('<input type="hidden" name="photo" value="1"');
		const r = await n.envoyer("/evenements/nouveau", carton({ ...OCRE, photo: "1" }));
		const suite = r.headers.get("Location")!,
			code = suite.split("/")[2];
		expect(suite).toBe(`/evenements/${code}/forfait`);
		// Vingt invités suffiraient au forfait gratuit : le nombre monte à celui du premier avec photo.
		expect((await dossier(code)).commande.nombre_invites).toBe(26);
		expect(await n.lire(suite)).toContain("Forfait Essentiel");
	});
	it("refuse la photo au forfait gratuit, et mène aux forfaits", async () => {
		const n = await organisateur(),
			code = await creer(n, OCRE, true, "decouverte");
		for (const r of [
			await n.aller(`/evenements/${code}/fichiers`),
			await n.envoyer(`/evenements/${code}/photo`),
		]) {
			expect(r.headers.get("Location")).toBe(`/evenements/${code}/forfait`);
		}
		expect((await evenement(code)).photo_demandee_le).toBeNull();
	});
	it("note la demande une seule fois et ouvre WhatsApp avec le numéro de commande", async () => {
		const n = await organisateur(),
			code = await creer(n, OCRE);
		const r = await n.envoyer(`/evenements/${code}/photo`);
		expect(r.status).toBe(303);
		expect(r.headers.get("Location")).toContain(`https://wa.me/${env.WHATSAPP}?text=`);
		const message = messageDe(r),
			{ commande } = await dossier(code);
		for (const x of [numero(commande), "Jean & Pauline", `Référence : ${code}`, "Ocre et crème"]) {
			expect(message).toContain(x);
		}
		expect(commande.production).toBe("awaiting_assets");
		const { photo_demandee_le: demande } = await evenement(code);
		expect(demande).toBeGreaterThan(0);
		await n.envoyer(`/evenements/${code}/photo`);
		expect((await evenement(code)).photo_demandee_le).toBe(demande);
		expect(await n.lire(`/evenements/${code}`)).toContain("Suivre ma photo");
	});
	it("n'existe pas pour le carton d'un autre", async () => {
		const n = await organisateur(),
			autre = await creer(await organisateur(), OCRE);
		for (const code of [autre, "aaaaaaaaaa"]) {
			expect((await n.envoyer(`/evenements/${code}/photo`)).status).toBe(404);
		}
		expect((await evenement(autre)).photo_demandee_le).toBeNull();
	});
	it("ne laisse pas le client s'accorder des droits, ni poser sa photo lui-même", async () => {
		const n = await organisateur(),
			triche = {
				droits: '["photo","sans_filigrane"]',
				capacite: "1000",
				calque_id: "aaaaaaaaaaaaaaaa",
				couverture_id: "aaaaaaaaaaaaaaaa",
				photo_modele: "affiche-ocre",
			},
			code = await creer(n, { ...OCRE, ...triche }, true, "decouverte");
		await n.envoyer(`/evenements/${code}/modifier`, carton({ ...OCRE, ...triche }));
		expect(await evenement(code)).toMatchObject({
			droits: "[]",
			capacite: 25,
			calque_id: null,
			couverture_id: null,
			photo_modele: "",
		});
		expect((await poser(n, code)).status).toBe(404);
	});
});

describe("photo posée par le propriétaire du site", () => {
	it("avance d'étape en étape, avec une note interne, et le client voit chacune", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE),
			suivi = `/evenements/${code}/fichiers`,
			afaire = "/admin/studio?raccourci=a_faire",
			{ commande } = await dossier(code),
			fiche = `/admin/commandes/${commande.id}`;
		const passer = (production: string, note = "") =>
			p.envoyer(`${fiche}/production`, { production, note });
		expect(await p.lire(afaire)).not.toContain(code);
		await n.envoyer(`/evenements/${code}/photo`);
		expect(await p.lire(afaire)).toMatch(new RegExp(`${code}[\\s\\S]*Photo en attente`));
		await passer("assets_received", "Photo un peu sombre");
		expect(await n.lire(suivi)).toContain("Votre photo est bien reçue");
		await passer("in_production");
		expect(await n.lire(suivi)).toContain("Le montage est en cours");
		// Ces étapes suivent les versions : elles ne se choisissent pas.
		for (const x of ["awaiting_client_approval", "approved", "published", "toString"]) {
			expect((await passer(x)).status, x).toBe(404);
		}
		expect((await poser(p, code)).status).toBe(204);
		expect((await dossier(code)).commande.production).toBe("draft_ready");
		expect(calque(await new Navigateur().lire(`/i/${code}`))).toBeUndefined();
		await valider(p, n, code);
		expect((await dossier(code)).commande.production).toBe("published");
		expect(await p.lire(afaire)).not.toContain(code);
		expect(await p.lire(fiche)).toContain("Photo un peu sombre");
		for (const page of [suivi, `/evenements/${code}/forfait`]) {
			expect(await n.lire(page), page).not.toContain("Photo un peu sombre");
		}
		const { calque_id: id } = await evenement(code),
			adresse = calque(await new Navigateur().lire(`/i/${code}`))!;
		expect(adresse).toBe(`/i/${code}/image/${id}`);
		const r = await new Navigateur().aller(adresse);
		expect(r.headers.get("Content-Type")).toBe("image/webp");
		expect(r.headers.get("Cache-Control")).toContain("immutable");
		expect(new Uint8Array(await r.arrayBuffer())).toEqual(webp(1080, 1920));
	});
	it("met les forfaits prioritaires en tête de liste", async () => {
		const p = await proprietaire(),
			simple = await creer(await organisateur(), OCRE, true, "essentiel"),
			prioritaire = await creer(await organisateur(), OCRE);
		const [a, b] = [await evenement(simple), await evenement(prioritaire)];
		await env.DB.prepare(
			"UPDATE commandes SET production = 'awaiting_assets' WHERE evenement_id IN (?, ?)",
		)
			.bind(a.id, b.id)
			.run();
		const page = await p.lire("/admin/studio?raccourci=a_faire");
		expect(page.indexOf(prioritaire)).toBeGreaterThan(0);
		expect(page.indexOf(prioritaire)).toBeLessThan(page.indexOf(simple));
	});
	it("n'accepte qu'une vraie image, cadrée pour le modèle du moment", async () => {
		const p = await proprietaire(),
			code = await creer(await organisateur(), OCRE);
		const texte = new TextEncoder().encode("<svg onload=alert(1)>".padEnd(80));
		for (const image of [texte, new Uint8Array()]) {
			expect((await poser(p, code, image)).status).toBe(422);
		}
		expect((await poser(p, code, webp(), "affiche-coeurs")).status).toBe(409);
		expect(await p.lire(`/admin/studio/${code}`)).not.toContain("Brouillon, version");
	});
	it("est à replacer quand le client change de modèle, et revient avec l'ancien", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE);
		await poser(p, code);
		await valider(p, n, code);
		const choisir = (modele: string) =>
			n.envoyer(`/evenements/${code}/modifier`, carton({ ...OCRE, modele }));
		await choisir("affiche-coeurs");
		expect(calque(await n.lire(`/i/${code}`))).toBeUndefined();
		expect(await n.lire(`/evenements/${code}`)).toContain("Votre photo est à replacer");
		expect(await p.lire("/admin/studio?raccourci=a_faire")).toMatch(
			new RegExp(`${code}[\\s\\S]*Modèle changé, photo à recadrer`),
		);
		// Un décor libre n'a pas de place pour elle : il n'y a rien à faire.
		await choisir("wax-cobalt");
		expect(await p.lire("/admin/studio?raccourci=a_faire")).not.toContain(code);
		expect((await p.aller(`/admin/studio/${code}/photo`)).status).toBe(404);
		await choisir("affiche-ocre");
		expect(calque(await n.lire(`/i/${code}`))).toBeTruthy();
	});
	it("se voit dans l'aperçu du formulaire et sur le carton de chaque invité", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE),
			[i] = await inviter(n, code, "Awa");
		await poser(p, code);
		await valider(p, n, code);
		const { calque_id: id } = await evenement(code);
		const apercu = await n.envoyer("/evenements/apercu", {
			...OCRE,
			code,
			calque_id: id!,
			photo_modele: "affiche-ocre",
		});
		expect(calque(await apercu.text())).toBe(`/i/${code}/image/${id}`);
		expect(calque(await n.lire(`/evenements/${code}/modifier`))).toBeTruthy();
		expect(calque(await new Navigateur().lire(`/i/${code}/${i.jeton}`))).toBeTruthy();
	});
	it("ne suit pas une copie, et disparaît avec l'événement", async () => {
		const p = await proprietaire(),
			n = await organisateur("pro"),
			code = await creer(n, OCRE);
		await poser(p, code);
		await valider(p, n, code);
		const { id } = await evenement(code),
			r = await n.envoyer(`/evenements/${code}/dupliquer`),
			copie = r.headers.get("Location")!.split("/")[2];
		expect(await evenement(copie)).toMatchObject({
			modele: "affiche-ocre",
			photo_demandee_le: null,
			calque_id: null,
			photo_modele: "",
		});
		await n.envoyer(`/evenements/${code}/supprimer`);
		expect(await evenement(code)).toBeNull();
		expect(
			await env.DB.prepare("SELECT COUNT(*) n FROM versions WHERE evenement_id = ?")
				.bind(id)
				.first<number>("n"),
		).toBe(0);
	});
	it("refait l'aperçu WhatsApp avec la photo", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE);
		await poser(p, code);
		await valider(p, n, code);
		const { modifie_le: version } = await evenement(code);
		const envoyer = (v: number) =>
			p.aller(`/admin/evenements/${code}/apercu-lien?version=${v}`, {
				method: "POST",
				body: jpeg(),
				headers: { "Content-Type": "image/jpeg", Origin: ORIGINE },
			});
		expect((await envoyer(version - 1)).status).toBe(422);
		expect((await envoyer(version)).status).toBe(204);
		const image = await new Navigateur().aller(`/i/${code}/apercu.jpg?v=${version}`);
		expect(image.headers.get("Content-Type")).toBe("image/jpeg");
	});
});
