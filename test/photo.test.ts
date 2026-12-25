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

const OCRE: Champs = { modele: "affiche-ocre", titre: "Jean & Pauline" };
const octets = (debut: string) => Uint8Array.from(debut, (x) => x.codePointAt(0)!);
const WEBP = octets("RIFF\u0010\u0000\u0000\u0000WEBPVP8 image"),
	PNG = octets("\u0089PNG\r\n\u001A\n image"),
	JPEG = octets("\u00FF\u00D8\u00FF\u00E0 image");

/** Le calque terminé, envoyé par la page « Poser la photo ». */
const poser = (n: Navigateur, code: string, image = WEBP, modele = "affiche-ocre") =>
	n.aller(`/admin/evenements/${code}/photo?modele=${modele}`, {
		method: "POST",
		body: image,
		headers: { "Content-Type": "image/webp", Origin: ORIGINE },
	});
const suivre = (n: Navigateur, code: string, photo: string) =>
	n.envoyer(`/admin/evenements/${code}/suivi`, { photo });
const photos = async (code: string) =>
	(await env.DB.prepare(
		"SELECT COUNT(*) n FROM photos JOIN evenements e ON e.id = evenement_id WHERE code = ?",
	)
		.bind(code)
		.first<number>("n"))!;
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
		expect(commande.production).toBe("attente");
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
				photo_posee_le: "1",
				photo_modele: "affiche-ocre",
			},
			code = await creer(n, { ...OCRE, ...triche }, true, "decouverte");
		await n.envoyer(`/evenements/${code}/modifier`, carton({ ...OCRE, ...triche }));
		expect(await evenement(code)).toMatchObject({
			droits: "[]",
			capacite: 25,
			photo_posee_le: null,
			photo_modele: "",
		});
		expect((await poser(n, code)).status).toBe(404);
		expect(await photos(code)).toBe(0);
	});
});

describe("photo posée par le propriétaire du site", () => {
	it("avance d'étape en étape, avec une note interne, et le client voit chacune", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE),
			suivi = `/evenements/${code}/fichiers`,
			{ commande } = await dossier(code),
			fiche = `/admin/commandes/${commande.id}`;
		const passer = async (production: string, note = "") =>
			p.envoyer(`${fiche}/production`, { production, note });
		expect(await p.lire("/admin/photos")).not.toContain(code);
		await n.envoyer(`/evenements/${code}/photo`);
		expect(await p.lire("/admin/photos")).toMatch(new RegExp(`${code}[\\s\\S]*Photo en attente`));
		await passer("recue", "Photo un peu sombre");
		expect(await n.lire(suivi)).toContain("Votre photo est bien reçue");
		await passer("en_cours");
		expect(await n.lire(suivi)).toContain("Le montage est en cours");
		expect((await poser(p, code)).status).toBe(200);
		expect((await dossier(code)).commande.production).toBe("termine");
		await passer("envoye");
		expect(await p.lire("/admin/photos")).not.toContain(code);
		expect(await n.lire(suivi)).toContain("Votre montage est prêt");
		expect(await p.lire(fiche)).toContain("Photo un peu sombre");
		for (const page of [suivi, `/evenements/${code}/forfait`]) {
			expect(await n.lire(page), page).not.toContain("Photo un peu sombre");
		}
		const adresse = calque(await new Navigateur().lire(`/i/${code}`))!;
		expect(adresse).toMatch(new RegExp(`^/i/${code}/photo\\.webp\\?v=\\d+$`));
		const r = await new Navigateur().aller(adresse);
		expect(r.headers.get("Content-Type")).toBe("image/webp");
		expect(r.headers.get("Cache-Control")).toContain("immutable");
		expect(new Uint8Array(await r.arrayBuffer())).toEqual(WEBP);
	});
	it("se valide ou se corrige, dans la limite du forfait", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE, true, "essentiel"),
			{ commande } = await dossier(code),
			montage = `/evenements/${code}/forfait/montage`;
		const presenter = () =>
			p.envoyer(`/admin/commandes/${commande.id}/production`, { production: "envoye" });
		await n.envoyer(montage, { avis: "valide" });
		expect((await dossier(code)).commande.production).toBe("");
		await presenter();
		await n.envoyer(montage, { correction: "Éclaircir le visage" });
		expect((await dossier(code)).commande).toMatchObject({
			production: "en_cours",
			corrections: 1,
		});
		expect(await p.lire(`/admin/commandes/${commande.id}`)).toContain("Éclaircir le visage");
		await presenter();
		await n.envoyer(montage, { correction: "Encore" });
		expect((await dossier(code)).commande).toMatchObject({ production: "envoye", corrections: 1 });
		await n.envoyer(montage, { avis: "valide" });
		expect((await dossier(code)).commande.production).toBe("valide");
	});
	it("met les forfaits prioritaires en tête de liste", async () => {
		const p = await proprietaire(),
			simple = await creer(await organisateur(), OCRE, true, "essentiel"),
			prioritaire = await creer(await organisateur(), OCRE);
		const [a, b] = [await evenement(simple), await evenement(prioritaire)];
		expect(a.id).toBeLessThan(b.id);
		await env.DB.prepare("UPDATE commandes SET production = 'attente' WHERE evenement_id IN (?, ?)")
			.bind(a.id, b.id)
			.run();
		const page = await p.lire("/admin/photos");
		expect(page.indexOf(prioritaire)).toBeGreaterThan(0);
		expect(page.indexOf(prioritaire)).toBeLessThan(page.indexOf(simple));
	});
	it("n'accepte qu'une image WebP ou PNG, cadrée pour le modèle du moment", async () => {
		const p = await proprietaire(),
			code = await creer(await organisateur(), OCRE);
		for (const image of [JPEG, octets("<svg onload=alert(1)>"), new Uint8Array()]) {
			expect((await poser(p, code, image)).status).toBe(422);
		}
		expect((await poser(p, code, WEBP, "affiche-coeurs")).status).toBe(409);
		expect(await photos(code)).toBe(0);
		expect((await poser(p, code, PNG)).status).toBe(200);
		const r = await new Navigateur().aller(`/i/${code}/photo.webp`);
		expect(r.headers.get("Content-Type")).toBe("image/png");
	});
	it("ne montre la photo d'un brouillon qu'à son client et au propriétaire", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE, false),
			adresse = `/i/${code}/photo.webp`;
		expect((await n.aller(adresse)).status).toBe(404);
		await poser(p, code);
		for (const x of [n, p]) {
			const r = await x.aller(adresse);
			expect(r.status).toBe(200);
			expect(r.headers.get("Cache-Control")).toBe("private, no-store");
		}
		for (const x of [new Navigateur(), await organisateur()]) {
			expect((await x.aller(adresse)).status).toBe(404);
		}
	});
	it("est à replacer quand le client change de modèle, et revient avec l'ancien", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE);
		await poser(p, code);
		const choisir = (modele: string) =>
			n.envoyer(`/evenements/${code}/modifier`, carton({ ...OCRE, modele }));
		await choisir("affiche-coeurs");
		expect(calque(await n.lire(`/i/${code}`))).toBeUndefined();
		expect(await n.lire(`/evenements/${code}`)).toContain("Votre photo est à replacer");
		expect(await p.lire("/admin/photos")).toMatch(
			new RegExp(`${code}[\\s\\S]*Modèle changé, photo à recadrer`),
		);
		// Un décor libre n'a pas de place pour elle : montage validé, il n'y a rien à faire.
		await env.DB.prepare("UPDATE commandes SET production = 'valide' WHERE evenement_id = ?")
			.bind((await evenement(code)).id)
			.run();
		await choisir("wax-cobalt");
		expect(await p.lire("/admin/photos")).not.toContain(code);
		expect((await p.aller(`/admin/evenements/${code}/photo`)).status).toBe(404);
		await choisir("affiche-ocre");
		expect(calque(await n.lire(`/i/${code}`))).toBeTruthy();
	});
	it("se voit dans l'aperçu du formulaire et sur le carton de chaque invité", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE),
			[i] = await inviter(n, code, "Awa");
		await poser(p, code);
		const { photo_posee_le: pose } = await evenement(code);
		const apercu = await n.envoyer("/evenements/apercu", {
			...OCRE,
			code,
			photo_posee_le: String(pose),
			photo_modele: "affiche-ocre",
		});
		expect(calque(await apercu.text())).toBe(`/i/${code}/photo.webp?v=${pose}`);
		expect(calque(await n.lire(`/evenements/${code}/modifier`))).toBeTruthy();
		expect(calque(await new Navigateur().lire(`/i/${code}/${i.jeton}`))).toBeTruthy();
	});
	it("se retire du carton", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE);
		await poser(p, code);
		await suivre(p, code, "retirer");
		expect(await photos(code)).toBe(0);
		expect(calque(await n.lire(`/i/${code}`))).toBeUndefined();
		expect((await suivre(p, code, "autre chose")).status).toBe(404);
	});
	it("ne suit pas une copie, et disparaît avec l'événement", async () => {
		const p = await proprietaire(),
			n = await organisateur("pro"),
			code = await creer(n, OCRE);
		await poser(p, code);
		const r = await n.envoyer(`/evenements/${code}/dupliquer`),
			copie = r.headers.get("Location")!.split("/")[2];
		expect(await evenement(copie)).toMatchObject({
			modele: "affiche-ocre",
			photo_demandee_le: null,
			photo_posee_le: null,
			photo_modele: "",
		});
		expect(await photos(copie)).toBe(0);
		await n.envoyer(`/evenements/${code}/supprimer`);
		expect(await env.DB.prepare("SELECT COUNT(*) n FROM photos").first<number>("n")).toBe(
			await env.DB.prepare(
				"SELECT COUNT(*) n FROM photos JOIN evenements e ON e.id = evenement_id",
			).first<number>("n"),
		);
	});
	it("refait l'aperçu WhatsApp avec la photo", async () => {
		const p = await proprietaire(),
			code = await creer(await organisateur(), OCRE);
		await poser(p, code);
		const { modifie_le: version } = await evenement(code);
		const envoyer = (v: number) =>
			p.aller(`/admin/evenements/${code}/apercu-lien?version=${v}`, {
				method: "POST",
				body: JPEG,
				headers: { "Content-Type": "image/jpeg", Origin: ORIGINE },
			});
		expect((await envoyer(version - 1)).status).toBe(422);
		expect((await envoyer(version)).status).toBe(204);
		const r = await new Navigateur().aller(`/i/${code}/apercu.jpg?v=${version}`);
		expect(r.headers.get("Content-Type")).toBe("image/jpeg");
	});
});
