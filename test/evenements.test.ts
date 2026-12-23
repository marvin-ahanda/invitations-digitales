import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { jour } from "../src/modele.ts";
import { carton, creer, evenement, inviter, invites, Navigateur, organisateur } from "./outils.ts";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
const photo = (octets: Uint8Array<ArrayBuffer> = JPEG) =>
	new File([octets], "photo.jpg", { type: "image/jpeg" });

describe("cloisonnement entre comptes", () => {
	it("cache à un autre compte toutes les pages et toutes les actions", async () => {
		const a = await organisateur(),
			b = await organisateur();
		const code = await creer(a),
			[i] = await inviter(a, code, "Awa;677000000;2");
		const avant = JSON.stringify([await evenement(code), await invites(code)]);
		const base = `/evenements/${code}`;
		const pages = [
			base,
			`${base}/modifier`,
			`${base}/supprimer`,
			`${base}/entree`,
			`${base}/invites/ajouter`,
			`${base}/invites/importer`,
			`${base}/invites/export.csv`,
			`${base}/invites/${i.id}`,
			`/entree/${code}/${i.jeton}`,
		];
		const actions = [
			`${base}/modifier`,
			`${base}/publier`,
			`${base}/dupliquer`,
			`${base}/supprimer`,
			`${base}/apercu-lien`,
			`${base}/invites/ajouter`,
			`${base}/invites/importer`,
			`${base}/invites/${i.id}`,
			`${base}/invites/${i.id}/supprimer`,
			`${base}/invites/${i.id}/envoyer`,
			`/entree/${code}/${i.jeton}`,
		];
		const envoi = {
			...carton({ titre: "Piraté" }),
			nom: "X",
			places: "1",
			liste: "X",
			arrives: "1",
		};
		const statuts = await Promise.all([
			...pages.map(async (p) => (await b.aller(p)).status),
			...actions.map(async (p) => (await b.envoyer(p, envoi)).status),
		]);
		expect(statuts).toEqual(statuts.map(() => 404));
		expect(JSON.stringify([await evenement(code), await invites(code)])).toBe(avant);
		expect(await b.lire("/evenements")).not.toContain(code);
	});
	it("n'atteint pas l'invité d'un autre événement en passant par le sien", async () => {
		const a = await organisateur(),
			b = await organisateur();
		const chezA = await creer(a),
			chezB = await creer(b),
			[i] = await inviter(a, chezA, "Awa");
		expect((await b.aller(`/evenements/${chezB}/invites/${i.id}`)).status).toBe(404);
		expect((await b.envoyer(`/evenements/${chezB}/invites/${i.id}/supprimer`)).status).toBe(404);
		expect((await b.aller(`/entree/${chezB}/${i.jeton}`)).status).toBe(404);
		expect((await b.aller(`/i/${chezB}/${i.jeton}`)).status).toBe(404);
		expect(await invites(chezA)).toHaveLength(1);
	});
});

describe("limites de la formule gratuite", () => {
	it("accepte un seul événement à venir", async () => {
		const n = await organisateur();
		const code = await creer(n);
		const r = await n.envoyer("/evenements/nouveau", carton());
		expect(r.headers.get("Location")).toBe("/evenements");
		expect(await n.lire("/evenements")).toContain("Votre formule permet 1 événement à venir");
		expect((await n.envoyer(`/evenements/${code}/dupliquer`)).headers.get("Location")).toBe(
			"/evenements",
		);
	});
	it("ne compte pas les événements passés, mais refuse de les repousser", async () => {
		const n = await organisateur();
		const ancien = await creer(n, { date: jour(-3) }),
			actuel = await creer(n);
		const r = await n.envoyer(`/evenements/${ancien}/modifier`, carton({ date: jour(5) }));
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("la limite est atteinte");
		expect((await evenement(ancien)).date).toBe(jour(-3));
		// L'événement déjà compté, lui, reste modifiable.
		const s = await n.envoyer(`/evenements/${actuel}/modifier`, carton({ date: jour(6) }));
		expect(s.status).toBe(303);
		expect((await evenement(actuel)).date).toBe(jour(6));
		// Et l'ancien aussi, tant qu'il reste dans le passé.
		const t = await n.envoyer(
			`/evenements/${ancien}/modifier`,
			carton({ date: jour(-3), titre: "Corrigé" }),
		);
		expect(t.status).toBe(303);
	});
	it("ouvre plus d'événements avec la formule Pro", async () => {
		const n = await organisateur("pro");
		await creer(n);
		await creer(n);
		expect((await n.lire("/evenements")).match(/class="carte"/g)).toHaveLength(2);
	});
	it("accepte exactement 50 invités", async () => {
		const n = await organisateur(),
			code = await creer(n);
		const liste = (k: number) => Array.from({ length: k }, (_, x) => `Invité ${x + 1}`).join("\n");
		const trop = await n.envoyer(`/evenements/${code}/invites/importer`, { liste: liste(51) });
		expect(trop.status).toBe(422);
		expect(await trop.text()).toContain("plus que 50");
		expect(await invites(code)).toHaveLength(0);
		expect(await inviter(n, code, liste(50))).toHaveLength(50);
		const unDePlus = await n.envoyer(`/evenements/${code}/invites/ajouter`, {
			nom: "Paul",
			places: "1",
		});
		expect(unDePlus.status).toBe(422);
		expect(await invites(code)).toHaveLength(50);
	});
});

describe("carton", () => {
	it("enregistre le texte et le programme", async () => {
		const n = await organisateur();
		const code = await creer(n, {
			"etape_heure[]": ["14:00", "", "16:30"],
			"etape_titre[]": ["Accueil", "", "Cérémonie"],
			"etape_lieu[]": ["", "", "Grande salle"],
			mot: "Ligne 1\r\nLigne 2",
		});
		const e = await evenement(code);
		expect(JSON.parse(e.programme)).toEqual([
			{ heure: "14:00", titre: "Accueil", lieu: "" },
			{ heure: "16:30", titre: "Cérémonie", lieu: "Grande salle" },
		]);
		expect(e.mot).toBe("Ligne 1\nLigne 2");
		const page = await n.lire(`/i/${code}`);
		expect(page).toContain("16 h 30");
		expect(page).toContain("Grande salle");
	});
	it.each([
		[{ titre: "" }, "Indiquez les noms ou le titre."],
		[{ lieu: "" }, "Indiquez le lieu."],
		[{ date: "2027-02-30" }, "Indiquez une date valide."],
		[{ heure: "25:00" }, "Indiquez une heure valide."],
		[{ modele: "../../secret" }, "Choisissez une option de la liste."],
		[{ limite_reponse: jour(90) }, "après l&#39;événement"],
		[{ lien_carte: "javascript:alert(1)" }, "doit commencer par https://"],
		[{ message_envoi: "Bonjour" }, "Gardez {lien}"],
		[{ titre: "x".repeat(61) }, "60 caractères au maximum."],
		[{ "etape_titre[]": ["Accueil"] }, "a besoin d&#39;une heure"],
	])("refuse %o", async (champs, attendu) => {
		const n = await organisateur();
		const r = await n.envoyer("/evenements/nouveau", carton(champs));
		expect(r.status).toBe(422);
		expect(await r.text()).toContain(attendu);
	});
	it("n'exécute pas le texte saisi", async () => {
		const n = await organisateur();
		const code = await creer(n, {
			titre: "<script>alert(1)</script>",
			mot: '"><img src=x onerror=alert(1)>',
		});
		const page = await n.lire(`/i/${code}`);
		expect(page).not.toContain("<script>alert(1)");
		expect(page).not.toContain("<img src=x");
	});
	it("affiche l'aperçu pendant la saisie, même incomplète", async () => {
		const n = await organisateur();
		const r = await n.envoyer("/evenements/apercu", { titre: "Awa", modele: "nuit-minuit" });
		const html = await r.text();
		expect(html).toContain("Awa");
		expect(html).toContain("/decors/nuit-minuit.webp");
	});
	it("se duplique sans les invités et revient en brouillon", async () => {
		const n = await organisateur("pro"),
			code = await creer(n);
		await inviter(n, code, "Awa\nPaul");
		const r = await n.envoyer(`/evenements/${code}/dupliquer`);
		const copie = r.headers.get("Location")!.split("/")[2];
		expect((await evenement(copie)).titre).toBe("Aïcha & Samuel (copie)");
		expect((await evenement(copie)).publie).toBe(0);
		expect(await invites(copie)).toHaveLength(0);
	});
	it("disparaît entièrement quand on le supprime", async () => {
		const n = await organisateur(),
			code = await creer(n, { photo: photo() });
		await inviter(n, code, "Awa\nPaul");
		const { id } = await evenement(code);
		await n.envoyer(`/evenements/${code}/supprimer`);
		const reste = await env.DB.prepare(
			"SELECT (SELECT COUNT(*) FROM evenements WHERE id = ?1) + (SELECT COUNT(*) FROM invites WHERE evenement_id = ?1) + (SELECT COUNT(*) FROM images WHERE evenement_id = ?1) n",
		)
			.bind(id)
			.first<number>("n");
		expect(reste).toBe(0);
	});
});

describe("images", () => {
	it("garde une photo JPEG et permet de la retirer", async () => {
		const n = await organisateur(),
			code = await creer(n, { photo: photo() });
		const r = await new Navigateur().aller(`/i/${code}/photo.jpg`);
		expect(r.headers.get("Content-Type")).toBe("image/jpeg");
		expect(new Uint8Array(await r.arrayBuffer())).toEqual(JPEG);
		await n.envoyer(`/evenements/${code}/modifier`, carton({ retirer_photo: "1" }));
		expect((await n.aller(`/i/${code}/photo.jpg`)).status).toBe(404);
		expect(await n.lire(`/i/${code}`)).not.toContain("photo.jpg");
	});
	it("refuse un fichier qui n'est pas une photo", async () => {
		const n = await organisateur();
		const faux = photo(new TextEncoder().encode("<svg onload=alert(1)>"));
		expect((await n.envoyer("/evenements/nouveau", carton({ photo: faux }))).status).toBe(422);
	});
	it("montre à WhatsApp l'image du carton à jour, sinon le décor", async () => {
		const n = await organisateur(),
			code = await creer(n),
			anonyme = new Navigateur();
		const avant = await anonyme.aller(`/i/${code}/apercu.jpg`);
		expect(avant.headers.get("Location")).toBe("/decors/wax-cobalt-mini.webp");
		const chemin = `/evenements/${code}/apercu-lien`;
		expect((await n.envoyer(chemin, { version: "1", image: photo() })).status).toBe(422);
		const version = String((await evenement(code)).modifie_le);
		expect((await n.envoyer(chemin, { version, image: photo() })).status).toBe(204);
		expect((await anonyme.aller(`/i/${code}/apercu.jpg`)).headers.get("Content-Type")).toBe(
			"image/jpeg",
		);
	});
});

describe("liste des invités", () => {
	it("n'ajoute rien si une seule ligne est fautive", async () => {
		const n = await organisateur(),
			code = await creer(n);
		const r = await n.envoyer(`/evenements/${code}/invites/importer`, { liste: "Awa\nPaul;12" });
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("Ligne 2");
		expect(await invites(code)).toHaveLength(0);
	});
	it("affiche 100 invités par page et cherche sans tenir compte des accents", async () => {
		const n = await organisateur("pro"),
			code = await creer(n);
		await inviter(
			n,
			code,
			Array.from({ length: 130 }, (_, x) => `Hélène ${String(x + 1).padStart(3, "0")}`).join("\n"),
		);
		const compter = async (suite: string) =>
			((await n.lire(`/evenements/${code}${suite}`)).match(/class="statut /g) ?? []).length;
		expect(await compter("")).toBe(100);
		expect(await compter("?page=2")).toBe(30);
		expect(await compter("?page=99")).toBe(30);
		expect(await compter("?page=-1")).toBe(100);
		expect(await compter("?q=HELENE+12")).toBe(10);
	});
	it("s'exporte pour Excel sans formule exécutable", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await inviter(
			n,
			code,
			'=HYPERLINK("x")\n+237 677 00 00 00\n@SUM(1)\nAwa "Reine";+237677000000;2',
		);
		const r = await n.aller(`/evenements/${code}/invites/export.csv`);
		// text() retirerait la marque UTF-8, dont Excel a besoin pour lire les accents.
		const csv = new TextDecoder("utf-8", { ignoreBOM: true }).decode(await r.arrayBuffer());
		expect(csv.startsWith("\uFEFFNom;Téléphone;")).toBe(true);
		expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
		expect(csv).toContain("'@SUM(1)");
		expect(csv).toContain(`"Awa ""Reine""";+237677000000;2;`);
	});
});
