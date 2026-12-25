import { env } from "cloudflare:workers";
import { describe, expect, it } from "vitest";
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

const TEL = "+237 677 00 11 22";

/** Ajoute un auxiliaire et rend l'adresse de son lien, sans l'origine. */
async function confier(n: Navigateur, code: string, nom = "Paul", telephone = ""): Promise<string> {
	const r = await n.envoyer(`/evenements/${code}/auxiliaires`, { nom, telephone });
	expect(r.status).toBe(303);
	const jeton = await env.DB.prepare("SELECT jeton FROM auxiliaires WHERE nom = ? ORDER BY id DESC")
		.bind(nom)
		.first<string>("jeton");
	return `/auxiliaire/${jeton}`;
}
/** Une personne sans compte, qui a ouvert son lien. */
async function auxiliaire(n: Navigateur, code: string, nom = "Paul"): Promise<Navigateur> {
	const lien = await confier(n, code, nom),
		a = new Navigateur();
	const r = await a.envoyer(lien);
	expect(r.headers.get("Location")).toBe(`/evenements/${code}`);
	return a;
}
/** Lignes d'une table pour ce carton : tous les tests d'un fichier partagent la même base. */
const compter = async (table: "auxiliaires" | "appareils" | "journal" | "invites", id: number) =>
	(await env.DB.prepare(
		`SELECT COUNT(*) n FROM ${table} WHERE ${table === "appareils" ? "auxiliaire_id IN (SELECT id FROM auxiliaires WHERE evenement_id = ?)" : "evenement_id = ?"}`,
	)
		.bind(id)
		.first<number>("n"))!;
const lignes = async (table: Parameters<typeof compter>[0], code: string) =>
	compter(table, (await evenement(code)).id);
const idDe = async (nom: string) =>
	(await env.DB.prepare("SELECT id FROM auxiliaires WHERE nom = ? ORDER BY id DESC")
		.bind(nom)
		.first<number>("id"))!;

describe("ajouter un auxiliaire", () => {
	it("se propose sur la page du carton, puis donne un lien à envoyer", async () => {
		const n = await organisateur(),
			code = await creer(n);
		expect(await n.lire(`/evenements/${code}`)).toContain(
			`href="/evenements/${code}/auxiliaires">Ajouter un auxiliaire`,
		);
		const lien = await confier(n, code, "Paul", TEL),
			page = await n.lire(`/evenements/${code}/auxiliaires`);
		expect(page).toContain(`${ORIGINE}${lien}`);
		expect(page).toContain("https://wa.me/237677001122?text=Bonjour%20Paul");
		expect(page).toContain(encodeURIComponent(`${ORIGINE}${lien}`));
		expect(page).toContain("N&#39;a pas encore ouvert son lien");
		expect(await n.lire(`/evenements/${code}`)).toContain("Vous gérez ce carton avec Paul.");
	});

	it("demande un nom, et refuse deux fois le même", async () => {
		const n = await organisateur(),
			code = await creer(n),
			adresse = `/evenements/${code}/auxiliaires`;
		const vide = await n.envoyer(adresse, { nom: " " });
		expect(vide.status).toBe(422);
		expect(await vide.text()).toContain("Indiquez le nom.");
		const numero = await n.envoyer(adresse, { nom: "Paul", telephone: "abc" });
		expect(await numero.text()).toContain("Ce numéro n&#39;est pas valide.");
		await confier(n, code, "Hélène");
		const double = await n.envoyer(adresse, { nom: "helene" });
		expect(double.status).toBe(422);
		expect(await double.text()).toContain("Vous avez déjà un auxiliaire de ce nom.");
	});

	it("s'arrête à dix par carton", async () => {
		const n = await organisateur(),
			code = await creer(n);
		for (let k = 0; k < 10; k++) {
			await confier(n, code, `Ami ${k}`);
		}
		const r = await n.envoyer(`/evenements/${code}/auxiliaires`, { nom: "Un de trop" });
		expect(r.status).toBe(422);
		expect(await n.lire(`/evenements/${code}/auxiliaires`)).toContain("10 auxiliaires au maximum");
		expect(await n.lire(`/evenements/${code}`)).toContain("Ami 0, Ami 1, Ami 2 et 7 autres");
	});
});

describe("le lien d'un auxiliaire", () => {
	it("montre d'abord une page de bienvenue, qui ne donne aucun accès", async () => {
		const n = await organisateur(),
			code = await creer(n),
			lien = await confier(n, code),
			robot = new Navigateur();
		const r = await robot.aller(lien);
		expect(r.status).toBe(200);
		expect(r.headers.get("X-Robots-Tag")).toBe("noindex");
		expect(r.headers.get("Cache-Control")).toBe("private, no-store");
		const page = await r.text();
		expect(page).toContain("Bonjour Paul,");
		expect(page).toContain("Test vous confie son carton");
		expect(page).toContain(`content="${ORIGINE}/i/${code}/apercu.jpg?v=`);
		expect(robot.cookies.size).toBe(0);
		expect(await lignes("appareils", code)).toBe(0);
		expect((await robot.aller(`/evenements/${code}`)).headers.get("Location")).toMatch(
			/^\/compte\/connexion/,
		);
	});

	it("ouvre le carton sans compte, puis y mène directement", async () => {
		const n = await organisateur(),
			code = await creer(n),
			lien = await confier(n, code),
			a = new Navigateur();
		await a.envoyer(lien);
		const page = await a.lire(`/evenements/${code}`);
		expect(page).toContain("Bienvenue Paul. Vous gérez maintenant ce carton avec Test.");
		expect(page).toContain("Test vous a confié ce carton.");
		expect(page).toContain("Se déconnecter");
		expect((await a.aller(lien)).headers.get("Location")).toBe(`/evenements/${code}`);
		expect(await n.lire(`/evenements/${code}/auxiliaires`)).toContain("En ligne");
	});

	it("rappelle au créateur que ce lien n'est pas pour lui", async () => {
		const n = await organisateur(),
			code = await creer(n),
			lien = await confier(n, code);
		for (const r of [await n.aller(lien), await n.envoyer(lien)]) {
			expect(r.headers.get("Location")).toBe(`/evenements/${code}/auxiliaires`);
		}
		expect(await n.lire(`/evenements/${code}/auxiliaires`)).toContain("Ce lien est pour Paul");
		expect(await lignes("appareils", code)).toBe(0);
	});

	it("s'arrête à cinq appareils", async () => {
		const n = await organisateur(),
			code = await creer(n),
			lien = await confier(n, code);
		for (let k = 0; k < 5; k++) {
			expect((await new Navigateur().envoyer(lien)).status).toBe(303);
		}
		const sixieme = new Navigateur(),
			r = await sixieme.envoyer(lien);
		expect(r.status).toBe(403);
		expect(await r.text()).toContain("Ce lien est déjà ouvert sur 5 appareils.");
		expect(sixieme.cookies.size).toBe(0);
		expect(await n.lire(`/evenements/${code}/auxiliaires`)).toContain("sur 5 appareils");
	});

	it("inconnu ou remplacé, dit quoi faire", async () => {
		const n = await organisateur(),
			code = await creer(n),
			ancien = await confier(n, code),
			a = new Navigateur();
		await a.envoyer(ancien);
		const id = await idDe("Paul");
		await n.envoyer(`/evenements/${code}/auxiliaires/${id}/lien`);
		expect((await a.aller(ancien)).status).toBe(410);
		expect(await a.lire(ancien)).toContain("Ce lien ne marche plus");
		expect((await a.envoyer(ancien)).status).toBe(410);
		// L'accès donné par l'ancien lien a pris fin aussi.
		const r = await a.aller(`/evenements/${code}`);
		expect(r.headers.get("Location")).toBe("/compte/connexion");
		expect(a.cookies.has("auxiliaire")).toBe(false);
		expect(await a.lire("/compte/connexion")).toContain("Rouvrez votre lien d&#39;auxiliaire");
		const nouveau = await env.DB.prepare("SELECT jeton FROM auxiliaires WHERE id = ?")
			.bind(id)
			.first<string>("jeton");
		expect((await a.envoyer(`/auxiliaire/${nouveau}`)).headers.get("Location")).toBe(
			`/evenements/${code}`,
		);
	});
});

describe("un auxiliaire gère le carton", () => {
	it("le modifie, le met en ligne et demande la photo", async () => {
		const n = await organisateur(),
			code = await creer(n, { modele: "affiche-coeurs" }, false),
			a = await auxiliaire(n, code);
		// Un brouillon se montre à qui le gère, pas aux autres.
		expect(await a.lire(`/i/${code}`)).toContain(`href="/evenements/${code}">Retour`);
		expect((await new Navigateur().aller(`/i/${code}`)).status).toBe(404);
		const r = await a.envoyer(
			`/evenements/${code}/modifier`,
			carton({ modele: "affiche-coeurs", titre: "Rose & Junior" }),
		);
		expect(r.headers.get("Location")).toBe(`/evenements/${code}`);
		await a.envoyer(`/evenements/${code}/publier`);
		expect(await evenement(code)).toMatchObject({ titre: "Rose & Junior", publie: 1 });
		expect((await a.envoyer(`/evenements/${code}/photo`)).headers.get("Location")).toMatch(
			/^https:\/\/wa\.me\//,
		);
		expect((await evenement(code)).photo_demandee_le).not.toBeNull();
		expect((await a.aller(`/evenements/${code}/fichiers`)).status).toBe(200);
		const image = await a.aller(
			`/evenements/${code}/apercu-lien?version=${(await evenement(code)).modifie_le}`,
			{
				method: "POST",
				headers: { Origin: ORIGINE, "Content-Type": "image/jpeg" },
				body: new Uint8Array([0xff, 0xd8, 0xff, 0]),
			},
		);
		expect(image.status).toBe(204);
	});

	it("ajoute, corrige, invite, exporte et accueille les invités", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await auxiliaire(n, code);
		const base = `/evenements/${code}/invites`;
		expect((await a.envoyer(`${base}/ajouter`, { nom: "Aïcha", places: "2" })).status).toBe(303);
		const [aicha, blaise] = await inviter(a, code, "Blaise\nChantal");
		expect(await a.lire(`/evenements/${code}`)).toContain("Chantal");
		expect(await a.lire(`${base}/export.csv`)).toContain("Blaise");
		await a.envoyer(`${base}/${blaise.id}`, { nom: "Blaise N.", places: "1", reponse: "1" });
		expect((await a.envoyer(`${base}/${aicha.id}/envoyer`)).headers.get("Location")).toContain(
			"https://wa.me/",
		);
		const porte = `/entree/${code}/${aicha.jeton}`;
		expect(await a.lire(porte)).toContain("Valider l&#39;entrée");
		await a.envoyer(porte, { arrives: "2" });
		await a.envoyer(`${base}/${blaise.id}/supprimer`);
		expect(await invites(code)).toMatchObject([
			{ nom: "Aïcha", arrives: 2, envoye_le: expect.any(Number) },
			{ nom: "Chantal" },
		]);
	});

	it("dans le forfait du carton, pas dans le sien", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "essentiel"),
			lien = await confier(n, code),
			pro = await organisateur("pro");
		await pro.envoyer(lien);
		const liste = Array.from({ length: 80 }, (_, k) => `Invité ${k}`).join("\n");
		const base = `/evenements/${code}`;
		const r = await pro.envoyer(`${base}/invites/importer`, { liste });
		expect(r.headers.get("Location")).toBe(`${base}/forfait`);
		await pro.envoyer(`${base}/invites/ajouter`, { nom: "Awa", places: "1" });
		expect(await invites(code)).toHaveLength(1);
		// Il peut aussi suivre et régler la commande.
		expect(await pro.lire(`${base}/forfait`)).toContain("Forfait Essentiel");
	});

	it("retrouve ses propres cartons et ceux qu'on lui confie", async () => {
		const n = await organisateur(),
			code = await creer(n, { titre: "Awa & Junior" }),
			lien = await confier(n, code),
			client = await organisateur();
		await creer(client, { titre: "Mon propre carton" });
		await client.envoyer(lien);
		const liste = await client.lire("/evenements");
		expect(liste).toContain("Mon propre carton");
		expect(liste).toContain("Awa &amp; Junior");
		expect(liste.match(/Confié par Test/g)).toHaveLength(1);
		expect(await n.lire("/evenements")).not.toContain("Confié par");
	});

	it("n'est pas compté comme un invité qui ouvre son carton", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await auxiliaire(n, code),
			[i] = await inviter(n, code, "Aïcha");
		await a.envoyer(`/i/${code}/${i.jeton}/vu`);
		expect((await invites(code))[0].vu_le).toBeNull();
		await new Navigateur().envoyer(`/i/${code}/${i.jeton}/vu`);
		expect((await invites(code))[0].vu_le).not.toBeNull();
	});
});

describe("un auxiliaire supprime l'événement", () => {
	it("et son créateur peut le restaurer", async () => {
		const n = await organisateur(),
			code = await creer(n, { titre: "Awa & Junior" }),
			lien = await confier(n, code),
			a = new Navigateur(),
			[i] = await inviter(n, code, "Aïcha"),
			base = `/evenements/${code}`;
		await a.envoyer(lien);
		expect(await a.lire(`${base}/supprimer`)).toContain("Test pourra encore le restaurer.");
		expect((await a.envoyer(`${base}/supprimer`)).headers.get("Location")).toBe("/");
		expect(await a.lire("/")).toContain("« Awa &amp; Junior » est supprimé. Test peut encore");
		// Plus rien pour lui ni pour les invités.
		expect((await new Navigateur().aller(lien)).status).toBe(410);
		expect((await a.envoyer(`${base}/publier`)).status).not.toBe(200);
		expect((await evenement(code)).publie).toBe(0);
		expect((await new Navigateur().aller(`/i/${code}/${i.jeton}`)).status).toBe(404);
		// Le créateur, lui, retrouve tout.
		expect(await n.lire("/evenements")).toContain("Supprimé par Paul");
		const page = await n.lire(base);
		expect(page).toContain("Paul a supprimé cet événement.");
		expect(page).toContain("Restaurer");
		expect(await n.lire(`${base}/auxiliaires`)).toContain("Événement supprimé");
		expect((await n.envoyer(`${base}/restaurer`)).headers.get("Location")).toBe(base);
		expect(await n.lire(base)).toContain("Publiez-le pour que vos invités");
		await n.envoyer(`${base}/publier`);
		expect((await new Navigateur().aller(`/i/${code}/${i.jeton}`)).status).toBe(200);
		expect((await a.envoyer(lien)).headers.get("Location")).toBe(base);
	});

	it("le créateur peut aussi l'effacer pour de bon", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await auxiliaire(n, code);
		await a.envoyer(`/evenements/${code}/supprimer`);
		await n.envoyer(`/evenements/${code}/supprimer`);
		expect((await n.aller(`/evenements/${code}`)).status).toBe(404);
	});
});

describe("un auxiliaire ne peut pas", () => {
	it("choisir les auxiliaires, ni dupliquer ou restaurer le carton", async () => {
		const n = await organisateur("pro"),
			code = await creer(n),
			a = await auxiliaire(n, code);
		await confier(n, code, "Marie", TEL);
		const marie = await idDe("Marie"),
			base = `/evenements/${code}`;
		for (const chemin of [
			`${base}/dupliquer`,
			`${base}/restaurer`,
			`${base}/auxiliaires/${marie}/retirer`,
			`${base}/auxiliaires/${marie}/lien`,
		]) {
			expect((await a.envoyer(chemin)).status, chemin).toBe(404);
		}
		expect((await a.envoyer(`${base}/auxiliaires`, { nom: "Intrus" })).status).toBe(404);
		expect(await lignes("auxiliaires", code)).toBe(2);
		expect((await evenement(code)).code).toBe(code);
		const compte = await env.DB.prepare(
			"SELECT COUNT(*) n FROM evenements WHERE utilisateur_id = (SELECT utilisateur_id FROM evenements WHERE code = ?)",
		)
			.bind(code)
			.first<number>("n");
		expect(compte).toBe(1);
		expect(await a.lire(base)).not.toContain("/dupliquer");
	});

	it("lire le lien ou le numéro des autres", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await auxiliaire(n, code),
			lien = await confier(n, code, "Marie", TEL);
		const page = await a.lire(`/evenements/${code}/auxiliaires`);
		expect(page).toContain("Marie");
		expect(page).not.toContain(lien);
		expect(page).not.toContain("677");
		expect(page).not.toContain("wa.me");
	});

	it("toucher à un autre carton du même créateur", async () => {
		const n = await organisateur("pro"),
			code = await creer(n),
			autre = await creer(n, { titre: "Un autre carton" }, false),
			a = await auxiliaire(n, code),
			[i] = await inviter(n, autre, "Aïcha");
		for (const chemin of [
			`/evenements/${autre}`,
			`/evenements/${autre}/modifier`,
			`/evenements/${autre}/auxiliaires`,
			`/evenements/${autre}/invites/export.csv`,
			`/evenements/${autre}/invites/${i.id}`,
			// L'invité d'un autre carton, sous l'adresse du sien.
			`/evenements/${code}/invites/${i.id}`,
			`/entree/${autre}/${i.jeton}`,
			`/i/${autre}`,
		]) {
			expect((await a.aller(chemin)).status, chemin).toBe(404);
		}
		expect((await a.envoyer(`/evenements/${autre}/publier`)).status).toBe(404);
		expect((await a.envoyer(`/evenements/${code}/invites/${i.id}/supprimer`)).status).toBe(404);
		expect(await a.lire("/evenements")).not.toContain("Un autre carton");
	});

	it("créer un carton sans compte, ni entrer dans l'administration", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await auxiliaire(n, code);
		for (const chemin of ["/evenements/nouveau", "/admin"]) {
			expect((await a.aller(chemin)).headers.get("Location")).toBe(
				`/compte/inscription?suite=${encodeURIComponent(chemin)}`,
			);
		}
		const avant = await env.DB.prepare("SELECT COUNT(*) n FROM evenements").first<number>("n");
		expect((await a.envoyer("/evenements/nouveau", carton())).status).toBe(302);
		expect(await env.DB.prepare("SELECT COUNT(*) n FROM evenements").first<number>("n")).toBe(
			avant,
		);
	});

	it("garder l'accès une fois retiré, déconnecté ou après six mois", async () => {
		const n = await organisateur(),
			code = await creer(n);
		const retire = await auxiliaire(n, code, "Paul"),
			parti = await auxiliaire(n, code, "Marie"),
			vieux = await auxiliaire(n, code, "Rose");
		await n.envoyer(`/evenements/${code}/auxiliaires/${await idDe("Paul")}/retirer`);
		await parti.envoyer("/compte/deconnexion");
		await env.DB.prepare("UPDATE appareils SET expire_le = ? WHERE auxiliaire_id = ?")
			.bind(Date.now() - 1, await idDe("Rose"))
			.run();
		for (const a of [retire, parti, vieux]) {
			expect((await a.aller(`/evenements/${code}`)).headers.get("Location")).toMatch(
				/^\/compte\/connexion/,
			);
			expect((await a.envoyer(`/evenements/${code}/publier`)).status).toBe(302);
		}
		expect((await evenement(code)).publie).toBe(1);
		// Retiré de l'équipe, mais ce qu'il a fait reste écrit.
		const page = await n.lire(`/evenements/${code}/auxiliaires`);
		expect(page).toContain("Paul n&#39;a plus accès à ce carton.");
		expect(page.match(/>Paul</g)).toHaveLength(1);
		expect(page).toMatch(/<b>Paul<\/b><span>Lien ouvert/);
	});

	it("se faire passer pour un autre appareil", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await auxiliaire(n, code);
		const faux = new Navigateur();
		// L'empreinte gardée dans la base n'ouvre rien : c'est le secret du cookie qui compte.
		const empreinte = await env.DB.prepare("SELECT empreinte FROM appareils").first<string>(
			"empreinte",
		);
		faux.cookies.set("auxiliaire", empreinte!);
		expect((await faux.aller(`/evenements/${code}`)).headers.get("Location")).toBe(
			"/compte/connexion",
		);
	});
});

describe("à plusieurs", () => {
	it("on voit qui a fait quoi", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await auxiliaire(n, code),
			[aicha, blaise] = await inviter(a, code, "Aïcha\nBlaise\nChantal"),
			base = `/evenements/${code}`;
		await a.envoyer(`${base}/invites/${aicha.id}/envoyer`);
		await a.envoyer(`${base}/invites/${blaise.id}/envoyer`);
		await a.envoyer(`${base}/invites/${aicha.id}/supprimer`);
		await a.envoyer(`${base}/invites/${blaise.id}/supprimer`);
		await n.envoyer(`${base}/modifier`, carton());
		await n.envoyer(`${base}/modifier`, carton());
		const page = await n.lire(`${base}/auxiliaires`);
		expect(page).toContain("3 invités ajoutés");
		expect(page).toContain("2 invitations envoyées");
		expect(page).toContain("2 invités retirés (Aïcha, Blaise)");
		expect(page).toContain("lien ouvert");
		expect(page).toMatch(/<b>Vous<\/b><span>Carton modifié 2 fois/);
		expect(page).toMatch(/<b>Paul<\/b><span>[^<]*invités/);
		// L'auxiliaire lit la même chose, de son point de vue.
		const vue = await a.lire(`${base}/auxiliaires`);
		expect(vue).toMatch(/<b>Test<\/b><span>Carton modifié 2 fois/);
		expect(vue).toMatch(/<b>Vous<\/b><span>[^<]*invités/);
	});

	it("rien n'est noté tant que le créateur est seul", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await inviter(n, code, "Aïcha");
		await n.envoyer(`/evenements/${code}/modifier`, carton());
		expect(await lignes("journal", code)).toBe(0);
	});

	it("personne n'efface sans le savoir le travail d'un autre", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await auxiliaire(n, code),
			adresse = `/evenements/${code}/modifier`;
		const version = async (qui: Navigateur) =>
			/name="version" value="(\d+)"/.exec(await qui.lire(adresse))![1];
		const deN = await version(n),
			deA = await version(a);
		expect((await a.envoyer(adresse, carton({ titre: "De Paul", version: deA }))).status).toBe(303);
		const r = await n.envoyer(adresse, carton({ titre: "Du créateur", version: deN }));
		expect(r.status).toBe(409);
		const page = await r.text();
		expect(page).toContain("Paul a modifié ce carton pendant que vous y travailliez");
		expect(page).toContain('value="Du créateur"');
		expect((await evenement(code)).titre).toBe("De Paul");
		// Prévenu, le créateur peut garder sa version.
		const relue = /name="version" value="(\d+)"/.exec(page)![1];
		await n.envoyer(adresse, carton({ titre: "Du créateur", version: relue }));
		expect((await evenement(code)).titre).toBe("Du créateur");
		// Ses propres enregistrements ne le gênent pas, même depuis un formulaire resté ouvert.
		expect((await n.envoyer(adresse, carton({ titre: "Encore", version: relue }))).status).toBe(
			303,
		);
	});

	it("la réponse arrivée pendant une correction n'est pas perdue", async () => {
		const n = await organisateur(),
			code = await creer(n),
			[i] = await inviter(n, code, "Aïcha;;2");
		const fiche = `/evenements/${code}/invites/${i.id}`;
		expect(await n.lire(fiche)).toContain('name="reponse_vue" value="attente"');
		await new Navigateur().envoyer(`/i/${code}/${i.jeton}`, { reponse: "oui", presents: "2" });
		const saisie = { nom: "Aïcha M.", places: "2", reponse: "attente", reponse_vue: "attente" };
		await n.envoyer(fiche, saisie);
		expect((await invites(code))[0]).toMatchObject({
			nom: "Aïcha M.",
			reponse: "oui",
			presents: 2,
		});
		// Une réponse changée à la main l'emporte, y compris après une erreur de saisie.
		const erreur = await n.envoyer(fiche, { ...saisie, nom: "", reponse: "non", reponse_vue: "2" });
		expect(await erreur.text()).toContain('name="reponse_vue" value="2"');
		await n.envoyer(fiche, { ...saisie, reponse: "non", reponse_vue: "2" });
		expect((await invites(code))[0]).toMatchObject({ reponse: "non", presents: 0 });
	});

	it("la date repoussée reste dans la limite du compte du créateur", async () => {
		const n = await organisateur(),
			passe = await creer(n, { date: jour(-3) }),
			a = await auxiliaire(n, passe);
		for (let k = 0; k < 10; k++) {
			await creer(n, {}, false, "decouverte");
		}
		const r = await a.envoyer(`/evenements/${passe}/modifier`, carton({ date: jour(9) }));
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("Limite atteinte : 10 événements à venir");
	});

	it("supprimer le carton efface aussi l'équipe et son journal", async () => {
		const n = await organisateur(),
			code = await creer(n),
			a = await auxiliaire(n, code);
		await inviter(a, code, "Aïcha");
		const { id } = await evenement(code),
			paul = await idDe("Paul");
		expect(await compter("journal", id)).toBeGreaterThan(0);
		await n.envoyer(`/evenements/${code}/supprimer`);
		for (const table of ["auxiliaires", "journal", "invites"] as const) {
			expect(await compter(table, id), table).toBe(0);
		}
		const restants = await env.DB.prepare("SELECT 1 FROM appareils WHERE auxiliaire_id = ?")
			.bind(paul)
			.first();
		expect(restants).toBeNull();
	});
});
