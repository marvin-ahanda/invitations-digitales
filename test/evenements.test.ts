import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { jour } from "../src/modele.ts";
import {
	carton,
	creer,
	evenement,
	inviter,
	invites,
	Navigateur,
	organisateur,
	ORIGINE,
} from "./outils.ts";

const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4]);
/** L'image du carton, envoyée par le navigateur de l'organisateur. */
const poserApercu = async (n: Navigateur, code: string, version: number, image = JPEG) =>
	(
		await n.aller(`/evenements/${code}/apercu-lien?version=${version}`, {
			method: "POST",
			body: image,
			headers: { Origin: ORIGINE, "Content-Type": "image/jpeg" },
		})
	).status;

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
			`${base}/galerie`,
			`${base}/style`,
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
			`${base}/supprimer`,
			`${base}/apercu-lien`,
			`${base}/portrait`,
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

describe("limite des événements sans forfait payé", () => {
	it("en accepte dix à venir, sans compter les passés ni ceux qui sont payés", async () => {
		const n = await organisateur();
		const ancien = await creer(n, { date: jour(-3) }, false, "decouverte");
		const codes = [];
		for (let k = 0; k < 10; k++) {
			codes.push(await creer(n, {}, false, "decouverte"));
		}
		const refus = await n.envoyer("/evenements/nouveau", carton({ date: jour(31) }));
		expect(refus.headers.get("Location")).toBe("/evenements");
		expect(await n.lire("/evenements")).toContain("10 événements à venir sans forfait payé");
		expect((await n.aller(`/evenements/nouveau?copie=${codes[0]}`)).headers.get("Location")).toBe(
			"/evenements",
		);
		// Repousser un événement passé le ferait compter de nouveau.
		const r = await n.envoyer(`/evenements/${ancien}/modifier`, carton({ date: jour(5) }));
		expect(r.status).toBe(422);
		expect((await evenement(ancien)).date).toBe(jour(-3));
		// Ceux déjà comptés restent modifiables.
		expect(
			(await n.envoyer(`/evenements/${codes[0]}/modifier`, carton({ date: jour(6) }))).status,
		).toBe(303);
		await env.DB.prepare("UPDATE commandes SET paye = 3500 WHERE evenement_id = ?")
			.bind((await evenement(codes[1])).id)
			.run();
		expect(await creer(n, {}, false, "decouverte")).toMatch(/^[a-z0-9]{10}$/);
	});
	it("ouvre plus d'événements avec la formule Pro", async () => {
		const n = await organisateur("pro");
		await creer(n);
		await creer(n);
		expect((await n.lire("/evenements")).match(/<article class="carte /g)).toHaveLength(2);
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
		[{ modele: "../../secret" }, "Cette première page ne se propose plus."],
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
	it("se réutilise pour un autre événement, avec son style et ses textes seulement", async () => {
		const n = await organisateur("pro"),
			code = await creer(n, { phrase: "Venez danser", ouverture: "livre" });
		const page = await n.lire(`/evenements/nouveau?copie=${code}`);
		expect(page).toContain("Venez danser");
		expect(page).toMatch(/<input[^>]*name="ouverture"[^>]*value="livre"[^>]*checked/);
		expect(page).toMatch(/<input[^>]*name="titre"[^>]*value=""/);
		expect(page).not.toContain('value="Domaine des Manguiers"');
		expect(page).not.toContain('name="code"');
		expect((await (await organisateur()).aller(`/evenements/nouveau?copie=${code}`)).status).toBe(
			404,
		);
	});
	it("disparaît entièrement quand on le supprime", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await inviter(n, code, "Awa\nPaul");
		const { id, modifie_le } = await evenement(code);
		expect(await poserApercu(n, code, modifie_le)).toBe(204);
		await n.envoyer(`/evenements/${code}/supprimer`);
		const reste = await env.DB.prepare(
			"SELECT (SELECT COUNT(*) FROM evenements WHERE id = ?1) + (SELECT COUNT(*) FROM invites WHERE evenement_id = ?1) + (SELECT COUNT(*) FROM apercus WHERE evenement_id = ?1) n",
		)
			.bind(id)
			.first<number>("n");
		expect(reste).toBe(0);
	});
});

describe("événement nommé par le client", () => {
	const autre = { type: "autre", nom_type: "Départ à la retraite", titre: "Rose Mballa" };
	it("reprend le nom sur le carton, l'aperçu du lien, l'agenda et les messages", async () => {
		const n = await organisateur("pro"),
			code = await creer(n, autre);
		const page = await n.lire(`/i/${code}`);
		expect(page).toMatch(/<text[^>]*>DÉPART À LA RETRAITE<\/text>/);
		expect(page).toContain('property="og:title" content="Départ à la retraite, Rose Mballa"');
		expect((await n.lire(`/i/${code}/agenda.ics`)).replaceAll("\r\n ", "")).toContain(
			String.raw`SUMMARY:Départ à la retraite\, Rose Mballa`,
		);
		const [i] = await inviter(n, code, "Awa;677000000;1");
		const envoi = await n.envoyer(`/evenements/${code}/invites/${i.id}/envoyer`);
		expect(decodeURIComponent(envoi.headers.get("Location")!)).toContain(
			"Départ à la retraite, Rose Mballa",
		);
		expect(await n.lire(`/evenements/nouveau?copie=${code}`)).toContain(autre.nom_type);
		// Le titre le dit déjà : pas de répétition.
		const titre = "Le départ à la retraite de Rose";
		expect(await n.lire(`/i/${await creer(n, { ...autre, titre })}`)).not.toContain("RETRAITE<");
	});
	it("reste lisible sur les cartons déjà créés avec un ancien décor", async () => {
		const n = await organisateur(),
			code = await creer(n, { ...autre, modele: "wax-cobalt" });
		expect(await n.lire(`/i/${code}`)).toContain('<p class="occasion">Départ à la retraite</p>');
	});
	it("exige le nom pour « Autre » et l'oublie pour les autres types", async () => {
		const n = await organisateur("pro");
		const r = await n.envoyer("/evenements/nouveau", carton({ ...autre, nom_type: " " }));
		expect(await r.text()).toContain("Donnez un nom à votre événement.");
		const long = "x".repeat(60);
		const code = await creer(n, { ...autre, type: "mariage", nom_type: long });
		expect((await evenement(code)).nom_type).toBe("");
	});
	it("garde un ton sobre pour un deuil nommé par le client", async () => {
		const n = await organisateur("pro");
		const lire = async (nom_type: string) => n.lire(`/i/${await creer(n, { ...autre, nom_type })}`);
		const deuil = await lire("Funérailles de Papa Mballa");
		expect(deuil).toMatch(/class="ouverture [^"]*sobre/);
		expect(deuil).not.toContain('id="compte"');
		expect(await lire("Fiançailles")).toMatch(/class="ouverture [^"]*union/);
		expect(await lire("Kermesse")).not.toMatch(/class="ouverture [^"]*(sobre|union)/);
	});
});

describe("thème de la fête", () => {
	it("montre le thème et ses couleurs aux invités, sans parler de tenue", async () => {
		const n = await organisateur("pro");
		const champs = { tenue: "Blanc et or", "couleurs[]": ["or", "blanc", "inconnue"] };
		const code = await creer(n, champs);
		expect((await evenement(code)).couleurs).toBe("blanc,or");
		const page = (await n.lire(`/i/${code}`)).replaceAll("&#39;", "'");
		for (const x of ["<h2>Thème</h2>", "Blanc et or", "Doré", "dans l'esprit du thème"]) {
			expect(page, x).toContain(x);
		}
		const formulaire = await n.lire(`/evenements/${code}/modifier`);
		expect(formulaire.match(/name="couleurs\[\]" value="\w+" checked/g)).toHaveLength(2);
		for (const x of [page, formulaire, await n.lire("/")]) {
			expect(x).not.toMatch(/\btenues?\b(?!")/i);
		}
		const hommage = await n.lire(`/i/${await creer(n, { ...champs, type: "hommage" })}`);
		expect(hommage).toContain("Si vous le pouvez");
		const copie = await n.lire(`/evenements/nouveau?copie=${code}`);
		expect(copie.match(/name="couleurs\[\]" value="\w+" checked/g)).toHaveLength(2);
	});
	it("n'affiche rien sans thème et refuse plus de quatre couleurs", async () => {
		const n = await organisateur();
		expect(await n.lire(`/i/${await creer(n)}`)).not.toContain("<h2>Thème</h2>");
		const r = await n.envoyer(
			"/evenements/nouveau",
			carton({ "couleurs[]": ["blanc", "or", "rose", "vert", "noir"] }),
		);
		expect(await r.text()).toContain("4 couleurs au maximum");
	});
});

describe("fichiers du client", () => {
	it("n'accepte la photo que par son propre chemin, jamais au milieu du formulaire", async () => {
		const n = await organisateur(),
			champ = /<input[^>]*type="file"[^>]*>/.exec(
				await n.lire("/evenements/nouveau?type=mariage"),
			)?.[0];
		// Sans nom, le navigateur n'envoie pas le fichier d'origine : la photo part allégée, à part.
		expect(champ).not.toContain("name=");
		const portrait_id = new File([JPEG], "photo.jpg", { type: "image/jpeg" });
		const code = await creer(n, { portrait_id });
		expect(await evenement(code)).toMatchObject({ portrait_id: null, silhouette_id: null });
		expect((await n.aller(`/i/${code}/photo.jpg`)).status).toBe(404);
	});
});

describe("image montrée par WhatsApp", () => {
	it("est celle du carton à jour, sinon le décor", async () => {
		const n = await organisateur(),
			code = await creer(n),
			anonyme = new Navigateur();
		const avant = await anonyme.aller(`/i/${code}/apercu.jpg`);
		expect(avant.headers.get("Location")).toBe("/partage.jpg");
		const { modifie_le } = await evenement(code);
		expect(await poserApercu(n, code, 1)).toBe(422);
		expect(await poserApercu(n, code, modifie_le)).toBe(204);
		const r = await anonyme.aller(`/i/${code}/apercu.jpg`);
		expect(r.headers.get("Content-Type")).toBe("image/jpeg");
		expect(new Uint8Array(await r.arrayBuffer())).toEqual(JPEG);
	});
	it("refuse ce qui n'est pas une image JPEG", async () => {
		const n = await organisateur(),
			code = await creer(n);
		const faux = new TextEncoder().encode("<svg onload=alert(1)>");
		expect(await poserApercu(n, code, (await evenement(code)).modifie_le, faux)).toBe(422);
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
		expect(await compter("?page=99")).toBe(100); // au-delà de la fin : retour au début
		expect(await compter("?page=-1")).toBe(100);
		expect(await compter("?q=HELENE+12")).toBe(10);
		expect(await compter("?filtre=attente&page=2")).toBe(30);
		expect(await compter("?filtre=oui")).toBe(0);
		expect(await compter("?filtre=constructor")).toBe(100);
	});
	it("retrouve un invité par son nom, son téléphone ou sa table, même après une correction", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await inviter(n, code, "Zoé Mbarga;677 11 22 33;2;Baobab\nPaul");
		await new Navigateur().envoyer(`/i/${code}`, { nom: "Éric Ndo", reponse: "oui" });
		const trouver = async (q: string) =>
			[
				...(await n.lire(`/evenements/${code}?q=${encodeURIComponent(q)}`)).matchAll(
					/invites\/\d+">([^<]+)</g,
				),
			].map((x) => x[1]);
		expect(await trouver("zoe")).toEqual(["Zoé Mbarga"]);
		expect(await trouver("11 22")).toEqual(["Zoé Mbarga"]);
		expect(await trouver("BAOBAB")).toEqual(["Zoé Mbarga"]);
		expect(await trouver("eric")).toEqual(["Éric Ndo"]);
		const { id } = (await invites(code)).find((i) => i.nom === "Paul")!;
		await n.envoyer(`/evenements/${code}/invites/${id}`, { nom: "Inès", places: "1" });
		expect(await trouver("paul")).toEqual([]);
		expect(await trouver("ines")).toEqual(["Inès"]);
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
