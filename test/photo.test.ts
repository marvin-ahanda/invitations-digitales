import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import {
	carton,
	creer,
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

describe("fenêtre de paiement", () => {
	it("s'ouvre sur un modèle avec photo, jamais sur un décor libre", async () => {
		const n = await organisateur("pro");
		const [affiche, libre] = [await creer(n, OCRE), await creer(n)];
		for (const page of [
			await n.lire("/evenements/nouveau?comme=coeurs"),
			await n.lire(`/evenements/${affiche}`),
		]) {
			expect(page).toContain('<dialog id="offre"');
			expect(page).toContain("Option payante");
			expect(page).toContain("Continuer sans photo");
			expect(page).toContain("data-offre=");
		}
		const page = await n.lire(`/evenements/${libre}`);
		expect(page).not.toContain('id="offre"');
		expect(page).not.toContain("data-offre=");
	});
	it("reste facultative : sans elle, le carton se publie avec une silhouette", async () => {
		const n = await organisateur(),
			code = await creer(n, OCRE),
			page = await new Navigateur().lire(`/i/${code}`);
		expect(page).toContain('class="carte affiche"');
		expect(calque(page)).toBeUndefined();
		expect(await evenement(code)).toMatchObject({ publie: 1, photo_demandee_le: null });
	});
	it("mène du formulaire à la page de la photo, même après une erreur de saisie", async () => {
		const n = await organisateur();
		const refus = await n.envoyer(
			"/evenements/nouveau",
			carton({ ...OCRE, titre: "", photo: "1" }),
		);
		expect(refus.status).toBe(422);
		expect(await refus.text()).toContain('<input type="hidden" name="photo" value="1"');
		const code = await creer(n, OCRE);
		const suite = async (champs: Champs) =>
			(await n.envoyer(`/evenements/${code}/modifier`, carton({ ...OCRE, ...champs }))).headers.get(
				"Location",
			);
		expect(await suite({ photo: "1" })).toBe(`/evenements/${code}/fichiers`);
		expect(await suite({})).toBe(`/evenements/${code}`);
		expect(await n.lire(`/evenements/${code}/fichiers`)).toContain("Payer et envoyer sur WhatsApp");
	});
	it("note la demande une seule fois et ouvre WhatsApp, message prêt", async () => {
		const n = await organisateur(),
			code = await creer(n, OCRE);
		const r = await n.envoyer(`/evenements/${code}/photo`);
		expect(r.status).toBe(303);
		expect(r.headers.get("Location")).toContain(`https://wa.me/${env.WHATSAPP}?text=`);
		const message = messageDe(r);
		for (const x of [
			"je veux ma photo sur mon carton",
			"Jean & Pauline",
			`Référence : ${code}`,
			"Modèle : Ocre et crème",
			"Quel est le prix, et comment payer ?",
		]) {
			expect(message).toContain(x);
		}
		const { photo_demandee_le: demande } = await evenement(code);
		expect(demande).toBeGreaterThan(0);
		await n.envoyer(`/evenements/${code}/photo`);
		expect((await evenement(code)).photo_demandee_le).toBe(demande);
		expect(await n.lire(`/evenements/${code}`)).toContain("Votre photo est demandée");
	});
	it("n'existe ni pour le carton d'un autre, ni sur un décor libre", async () => {
		const n = await organisateur(),
			autre = await creer(await organisateur(), OCRE),
			libre = await creer(n);
		for (const code of [autre, libre, "aaaaaaaaaa"]) {
			expect((await n.envoyer(`/evenements/${code}/photo`)).status).toBe(404);
		}
		expect((await evenement(autre)).photo_demandee_le).toBeNull();
	});
	it("ne laisse pas le client se déclarer payé, ni poser sa photo lui-même", async () => {
		const n = await organisateur(),
			triche = { photo_payee_le: "1", photo_posee_le: "1", photo_modele: "affiche-ocre" },
			code = await creer(n, { ...OCRE, ...triche });
		await n.envoyer(`/evenements/${code}/modifier`, carton({ ...OCRE, ...triche }));
		expect(await evenement(code)).toMatchObject({
			photo_payee_le: null,
			photo_posee_le: null,
			photo_modele: "",
		});
		expect((await poser(n, code)).status).toBe(404);
		expect(await photos(code)).toBe(0);
	});
});

describe("prix et moyen de paiement", () => {
	it("se règlent dans l'administration, et le client les lit avant d'écrire", async () => {
		const p = await proprietaire(),
			n = await organisateur("pro"),
			code = await creer(n, OCRE);
		expect(await n.lire("/evenements/nouveau")).toContain("Communiqué sur WhatsApp");
		const r = await p.envoyer("/admin/reglages", {
			prix_photo: "5 000 F CFA",
			paiement: "Orange Money : <Awa>\nMTN MoMo",
		});
		expect(r.status).toBe(303);
		for (const page of [
			"/evenements/nouveau",
			`/evenements/${code}`,
			`/evenements/${code}/fichiers`,
		]) {
			const lue = await n.lire(page);
			expect(lue, page).toContain("5 000 F CFA");
			expect(lue, page).toContain("Orange Money : &lt;Awa&gt;\nMTN MoMo");
		}
		expect(messageDe(await n.envoyer(`/evenements/${code}/photo`))).toContain(
			"la preuve de mon paiement (5 000 F CFA)",
		);
		const long = await p.envoyer("/admin/reglages", { prix_photo: "x".repeat(41), paiement: "" });
		expect(long.status).toBe(422);
		expect(await p.lire("/admin/reglages")).toContain("5 000 F CFA");
		await p.envoyer("/admin/reglages", { prix_photo: "", paiement: "" });
		expect(await n.lire("/evenements/nouveau")).toContain("Communiqué sur WhatsApp");
	});
});

describe("photo posée par le propriétaire du site", () => {
	it("avance d'étape en étape, et le client voit chacune", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE),
			suivi = `/evenements/${code}/fichiers`;
		expect(await p.lire("/admin/photos")).not.toContain(code);
		await n.envoyer(`/evenements/${code}/photo`);
		expect(await p.lire("/admin/photos")).toMatch(
			new RegExp(`${code}[\\s\\S]*Photo demandée, paiement à vérifier`),
		);
		await suivre(p, code, "payee");
		expect(await p.lire("/admin/photos")).toMatch(
			new RegExp(`${code}[\\s\\S]*Photo payée, à poser`),
		);
		expect(await n.lire(suivi)).toContain("Paiement reçu, merci");
		expect((await poser(p, code)).status).toBe(200);
		expect(await p.lire("/admin/photos")).not.toContain(code);
		expect(await n.lire(suivi)).toContain("Votre photo est sur le carton");
		const adresse = calque(await new Navigateur().lire(`/i/${code}`))!;
		expect(adresse).toMatch(new RegExp(`^/i/${code}/photo\\.webp\\?v=\\d+$`));
		const r = await new Navigateur().aller(adresse);
		expect(r.headers.get("Content-Type")).toBe("image/webp");
		expect(r.headers.get("Cache-Control")).toContain("immutable");
		expect(new Uint8Array(await r.arrayBuffer())).toEqual(WEBP);
	});
	it("met les photos payées en tête de liste", async () => {
		const p = await proprietaire(),
			[premier, second] = [
				await creer(await organisateur(), OCRE),
				await creer(await organisateur(), OCRE),
			];
		await suivre(p, premier, "payee");
		await suivre(p, premier, "impayee");
		await suivre(p, second, "payee");
		const page = await p.lire("/admin/photos");
		expect(page.indexOf(second)).toBeLessThan(page.indexOf(premier));
		await suivre(p, premier, "classer");
		expect(await p.lire("/admin/photos")).not.toContain(premier);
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
		// Un décor libre n'a pas de place pour elle : il n'y a rien à faire.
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
	it("se retire, sans perdre la trace du paiement", async () => {
		const p = await proprietaire(),
			n = await organisateur(),
			code = await creer(n, OCRE);
		await suivre(p, code, "payee");
		await poser(p, code);
		await suivre(p, code, "retirer");
		expect(await photos(code)).toBe(0);
		expect(calque(await n.lire(`/i/${code}`))).toBeUndefined();
		expect((await evenement(code)).photo_payee_le).toBeGreaterThan(0);
		expect((await suivre(p, code, "autre chose")).status).toBe(404);
	});
	it("ne suit pas une copie, et disparaît avec l'événement", async () => {
		const p = await proprietaire(),
			n = await organisateur("pro"),
			code = await creer(n, OCRE);
		await suivre(p, code, "payee");
		await poser(p, code);
		const r = await n.envoyer(`/evenements/${code}/dupliquer`),
			copie = r.headers.get("Location")!.split("/")[2];
		expect(await evenement(copie)).toMatchObject({
			modele: "affiche-ocre",
			photo_demandee_le: null,
			photo_payee_le: null,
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
