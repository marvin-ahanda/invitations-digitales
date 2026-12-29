import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import {
	accorder,
	carton,
	creer,
	dossier,
	evenement,
	Navigateur,
	organisateur,
	proprietaire,
} from "./outils.ts";
import type { Champs } from "./outils.ts";
import { fichier, jpeg, png } from "./images.ts";

const fiche = (code: string) => `/admin/studio/${code}`,
	avis = (code: string) => `/evenements/${code}/validation`;
const couvrir = (p: Navigateur, code: string, image = jpeg(1080, 1920)) =>
	p.envoyer(`${fiche(code)}/couverture`, {
		image: fichier(image),
		mini: fichier(jpeg(90, 160)),
		nom: "canva.jpg",
	});
interface LigneVersion {
	numero: number;
	statut: string;
	contenu: { couverture_id: string | null; titre: string; galerie: Array<string | null> };
	auteur: string;
	motif: string;
	reponse: string;
	etapes: Array<{ quoi: string; avant?: string | null; apres?: string | null }>;
}
const versions = async (code: string): Promise<Array<LigneVersion>> => {
	const { results } = await env.DB.prepare(
		"SELECT * FROM versions WHERE evenement_id = (SELECT id FROM evenements WHERE code = ?) ORDER BY numero",
	)
		.bind(code)
		.all<Record<string, string>>();
	return results.map(
		(v) => ({ ...v, contenu: JSON.parse(v["contenu"]), etapes: JSON.parse(v["etapes"]) }) as never,
	);
};
const etats = async (code: string) => (await versions(code)).map((v) => v.statut);
const etape = async (code: string) => (await dossier(code)).commande.production;
/** L'image de la première page, telle qu'un invité la reçoit. */
const publique = async (code: string) =>
	/<article class="carte couverture"[\s\S]*?<img src="([^"]+)"/.exec(
		await new Navigateur().lire(`/i/${code}`),
	)?.[1];
async function preparer(champs: Champs = {}, forfait = "ultra") {
	const p = await proprietaire(),
		n = await organisateur(),
		code = await creer(n, champs, true, forfait);
	return { p, n, code };
}
const accepter = (n: Navigateur, code: string) => n.envoyer(avis(code), { choix: "accepter" });
const publier = (n: Navigateur, code: string) => n.envoyer(avis(code), { choix: "publier" });

describe("tableau du Studio", () => {
	it("retrouve une commande par numéro, référence, nom, e-mail ou téléphone", async () => {
		const { p, n, code } = await preparer({ titre: "Zénobie & Ulrich" }),
			{ commande } = await dossier(code),
			{ utilisateur_id: client } = await evenement(code);
		await p.envoyer(`/admin/clients/${client}`, { telephone: "+237 6 99 88 77 66" });
		for (const q of [
			`CT-${String(commande.id).padStart(5, "0")}`,
			code,
			`Bonjour ! Référence : ${code}`,
			"zenobie",
			n.email,
			"699 88 77 66",
		]) {
			expect(await p.lire(`/admin/studio?q=${encodeURIComponent(q)}`), q).toContain(fiche(code));
		}
		expect(await p.lire("/admin/studio?q=introuvable")).toContain("Aucun carton ne correspond");
	});
	it("filtre par événement, forfait et statut", async () => {
		const { p, code } = await preparer({ type: "bapteme" }, "essentiel");
		for (const [filtre, oui] of [
			["type=bapteme", true],
			["type=hommage", false],
			["forfait=essentiel", true],
			["forfait=premium", false],
			["statut=received", true],
			["statut=published", false],
			["raccourci=client", false],
		] as const) {
			const page = await p.lire(`/admin/studio?q=${code}&${filtre}`);
			expect(page.includes(fiche(code)), filtre).toBe(oui);
		}
	});
	it("n'existe pour personne d'autre", async () => {
		const { n, p, code } = await preparer();
		await couvrir(p, code);
		const [, brouillon] = await versions(code),
			image = `${fiche(code)}/image/${brouillon.contenu.couverture_id}`;
		for (const chemin of ["/admin/studio", fiche(code), `${fiche(code)}/apercu`, image]) {
			expect((await n.aller(chemin)).status, chemin).toBe(404);
			expect((await new Navigateur().aller(chemin)).status, chemin).toBe(302);
			expect((await p.aller(chemin)).status, chemin).toBe(200);
		}
		expect((await couvrir(n, code)).status).toBe(404);
		expect((await n.envoyer(`${fiche(code)}/publier`, { accord: "1" })).status).toBe(404);
		expect(await etats(code)).toEqual(["publiee", "brouillon"]);
	});
});

describe("couverture importée", () => {
	it("reste un brouillon : ni le client, ni les invités ne la voient", async () => {
		const { p, n, code } = await preparer(),
			avant = await evenement(code);
		expect((await couvrir(p, code)).status).toBe(204);
		expect(await etats(code)).toEqual(["publiee", "brouillon"]);
		expect(await etape(code)).toBe("draft_ready");
		expect(await evenement(code)).toEqual(avant);
		expect(await publique(code)).toBeUndefined();
		const id = (await versions(code))[1].contenu.couverture_id!;
		expect(await p.lire(fiche(code))).toContain(`${fiche(code)}/image/${id}`);
		expect(await p.lire(`${fiche(code)}/apercu`)).toContain(`${fiche(code)}/image/${id}`);
		expect((await n.aller(avis(code))).status).toBe(303);
		for (const x of [`/i/${code}/image/${id}`, `${avis(code)}/image/${id}`]) {
			expect((await n.aller(x)).status).toBe(404);
		}
	});
	it("se regarde sans rien enregistrer : la réponse d'un aperçu n'est pas envoyée", async () => {
		const { p, n, code } = await preparer();
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/envoyer`);
		const pages = {
			studio: await p.lire(`${fiche(code)}/apercu`),
			validation: await n.lire(`${avis(code)}/apercu`),
			style: await (await n.envoyer(`/evenements/${code}/style/apercu`, {})).text(),
		};
		for (const [ou, page] of Object.entries(pages)) {
			const formulaire = /<form[^>]*data-essai[^>]*>/.exec(page)?.[0] ?? "";
			expect(formulaire, ou).toContain('method="get"');
			expect(formulaire, ou).not.toContain(`/i/${code}`);
		}
	});
	it("suit le parcours complet : envoi, accord du client, publication", async () => {
		const { p, n, code } = await preparer();
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/envoyer`, { motif: "Votre photo est posée." });
		expect(await etape(code)).toBe("awaiting_client_approval");
		expect(await publique(code)).toBeUndefined();
		// Prévenu dans son espace, il la découvre et répond.
		for (const page of [`/evenements/${code}`, "/evenements"]) {
			expect(await n.lire(page), page).toMatch(/est prête !|carton à valider/);
		}
		const page = await n.lire(avis(code)),
			id = (await evenement(code)).couverture_id;
		expect(page).toContain("Votre photo est posée.");
		expect(page).toContain("accepte ce carton");
		expect(id).toBeNull();
		const nouvelle = (await versions(code))[1].contenu.couverture_id!;
		expect((await n.aller(`${avis(code)}/image/${nouvelle}`)).status).toBe(200);
		expect(await n.lire(`${avis(code)}/apercu`)).toContain(nouvelle);
		// Pas de publication avant l'accord.
		await publier(n, code);
		await p.envoyer(`${fiche(code)}/publier`);
		expect(await publique(code)).toBeUndefined();
		await accepter(n, code);
		expect(await etape(code)).toBe("approved");
		expect(await publique(code)).toBeUndefined();
		await publier(n, code);
		expect(await etape(code)).toBe("published");
		expect(await publique(code)).toBe(`/i/${code}/image/${nouvelle}`);
		expect(await etats(code)).toEqual(["remplacee", "publiee"]);
		const r = await new Navigateur().aller(`/i/${code}/image/${nouvelle}`);
		expect(r.headers.get("Content-Type")).toBe("image/jpeg");
	});
	it("ne se publie sans réponse du client que si l'administration confirme son accord", async () => {
		const { p, code } = await preparer();
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/publier`, { accord: "1" });
		expect(await publique(code)).toBeUndefined(); // un brouillon ne se publie jamais directement
		await p.envoyer(`${fiche(code)}/envoyer`);
		await p.envoyer(`${fiche(code)}/publier`);
		expect(await publique(code)).toBeUndefined();
		await p.envoyer(`${fiche(code)}/publier`, { accord: "1" });
		expect(await publique(code)).toBeTruthy();
		expect((await dossier(code)).historique.map((h) => h.action)).toContain(
			"Accord du client reçu hors du site",
		);
	});
	it("garde l'ancienne, note quelle image en remplace une autre, et la remet", async () => {
		const { p, n, code } = await preparer();
		await couvrir(p, code, jpeg(1080, 1920, 1));
		await couvrir(p, code, png(1080, 1350, 2));
		const [, brouillon] = await versions(code),
			[a, b] = brouillon.etapes;
		expect(a).toMatchObject({ avant: null, apres: b.avant });
		expect(b.apres).toBe(brouillon.contenu.couverture_id);
		expect(await p.lire(fiche(code))).toContain("Couvertures précédentes (1)");
		await p.envoyer(`${fiche(code)}/poser`, { couverture: b.avant! });
		expect((await versions(code))[1].contenu.couverture_id).toBe(b.avant);
		await p.envoyer(`${fiche(code)}/poser`, { retirer: "1" });
		expect((await versions(code))[1].contenu.couverture_id).toBeNull();
		// Le client ne peut pas non plus s'en servir par un autre chemin.
		await n.envoyer(
			`/evenements/${code}/modifier`,
			carton({ couverture_id: b.avant!, couverture_taille: "1x1" }),
		);
		expect((await evenement(code)).couverture_id).toBeNull();
	});
	it("refuse un faux fichier, une image couchée et le forfait Découverte", async () => {
		const { p, code } = await preparer(),
			gratuit = await creer(await organisateur(), {}, true, "decouverte");
		const texte = new TextEncoder().encode("<html>".padEnd(80));
		for (const [cible, image, mot] of [
			[code, texte, "JPEG"],
			[code, jpeg(1920, 1080), "en hauteur"],
			[gratuit, jpeg(1080, 1920), "Découverte"],
		] as const) {
			const r = await couvrir(p, cible, image);
			expect(r.status).toBe(422);
			expect(await r.text()).toContain(mot);
			expect(await versions(cible)).toEqual([]);
		}
	});
	it("montre le nom de l'invité sous l'image, et le filigrane tant que rien n'est soldé", async () => {
		const { p, n, code } = await preparer({}, "essentiel");
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/envoyer`);
		await accepter(n, code);
		await publier(n, code);
		expect(await new Navigateur().lire(`/i/${code}`)).toContain(
			'"filigrane":""'.replaceAll('"', "&quot;"),
		);
		await env.DB.prepare(
			"UPDATE evenements SET droits = replace(droits, '\"sans_filigrane\",', '') WHERE code = ?",
		)
			.bind(code)
			.run();
		expect(await new Navigateur().lire(`/i/${code}`)).toContain('class="filigrane"');
	});
});

describe("galerie depuis le Studio", () => {
	const ajouter = (p: Navigateur, code: string, k = 0) =>
		p.envoyer(`${fiche(code)}/galerie/photos`, {
			image: fichier(jpeg(800, 1000, k)),
			mini: fichier(jpeg(64, 80)),
			nom: "g.jpg",
			position: "",
		});
	const galerie = async (code: string) => (await versions(code)).at(-1)!.contenu.galerie;
	it("gère quatre photos, jamais cinq, puis les publie avec l'accord du client", async () => {
		const { p, n, code } = await preparer({}, "essentiel");
		for (let k = 0; k < 4; k++) {
			expect((await ajouter(p, code, k)).status).toBe(200);
		}
		expect((await ajouter(p, code)).status).toBe(422);
		const avant = (await galerie(code)) as Array<string>;
		expect(new Set(avant).size).toBe(4);
		const inverse = avant.toReversed();
		await p.envoyer(`${fiche(code)}/galerie/ordre`, { ordre: inverse.join(",") });
		expect(await galerie(code)).toEqual(inverse);
		await p.envoyer(`${fiche(code)}/galerie/retirer`, { photo: inverse[0] });
		expect((await galerie(code)).filter(Boolean)).toHaveLength(3);
		await p.envoyer(`${fiche(code)}/galerie`, { titre: "Nos fiançailles", active: "1" });
		expect(await new Navigateur().lire(`/i/${code}`)).not.toContain("Nos fiançailles");
		await p.envoyer(`${fiche(code)}/envoyer`);
		await accepter(n, code);
		await publier(n, code);
		const page = await new Navigateur().lire(`/i/${code}`);
		expect(page).toContain("Nos fiançailles");
		expect(page).toContain(inverse[1]);
		expect((await new Navigateur().aller(`/i/${code}/galerie/${inverse[1]}`)).status).toBe(200);
	});
	it("est refusée au forfait Découverte", async () => {
		const { p, code } = await preparer({}, "decouverte");
		expect((await ajouter(p, code)).status).toBe(422);
		await p.envoyer(`${fiche(code)}/galerie`, { active: "1" });
		expect(await versions(code)).toEqual([]);
	});
	it("ne prend pas le fichier d'un autre client", async () => {
		const { p, code } = await preparer(),
			voisin = await organisateur(),
			autre = await creer(voisin);
		const r = await voisin.envoyer(`/evenements/${autre}/galerie/photos`, {
				image: fichier(jpeg()),
				mini: fichier(jpeg(64, 80)),
				nom: "x.jpg",
				position: "",
			}),
			{ id } = await r.json<{ id: string }>();
		for (const champ of ["couverture", "galerie"]) {
			await p.envoyer(`${fiche(code)}/poser`, { [champ]: id });
		}
		expect(await versions(code)).toEqual([]);
		expect((await p.aller(`${fiche(code)}/image/${id}`)).status).toBe(404);
	});
});

describe("textes, versions et avis du client", () => {
	it("change les textes et le modèle dans le brouillon, avec avant et après", async () => {
		const { p, n, code } = await preparer({ contact: "Tante Rose" });
		await p.envoyer(
			`${fiche(code)}/modifier`,
			carton({ contact: "Tante Rose", titre: "Aïcha & Samuel Mballa", modele: "photo-colonnade" }),
		);
		const page = await p.lire(fiche(code));
		expect(page).toMatch(/<del>Aïcha &amp; Samuel<\/del>\s*<ins>Aïcha &amp; Samuel Mballa<\/ins>/);
		expect(await etape(code)).toBe("in_production");
		expect((await evenement(code)).titre).toBe("Aïcha & Samuel");
		await p.envoyer(`${fiche(code)}/envoyer`);
		await accepter(n, code);
		await publier(n, code);
		expect(await evenement(code)).toMatchObject({
			titre: "Aïcha & Samuel Mballa",
			modele: "photo-colonnade",
			contact: "Tante Rose",
		});
		expect(await p.lire("/admin/studio?q=mballa")).toContain(fiche(code));
	});
	it("n'écrase pas ce que le client change pendant le travail", async () => {
		const { p, n, code } = await preparer();
		await couvrir(p, code);
		await n.envoyer(`/evenements/${code}/modifier`, carton({ lieu: "Salle des fêtes d'Akwa" }));
		await p.envoyer(`${fiche(code)}/envoyer`);
		await n.envoyer(`/evenements/${code}/modifier`, carton({ lieu: "Bonanjo" }));
		await accepter(n, code);
		await publier(n, code);
		expect(await publique(code)).toBeTruthy();
		expect((await evenement(code)).lieu).toBe("Bonanjo");
		// L'état du client juste avant la publication est gardé lui aussi.
		expect((await versions(code)).some((v) => v.motif.startsWith("Carton du client avant"))).toBe(
			true,
		);
	});
	it("compte une correction, mais pas une erreur signalée", async () => {
		const { p, n, code } = await preparer({}, "essentiel");
		const presenter = async (k: number) => {
			await couvrir(p, code, jpeg(1080, 1920, k));
			await p.envoyer(`${fiche(code)}/envoyer`);
		};
		await presenter(1);
		await n.envoyer(avis(code), { choix: "signaler", mot: "Samuel s'écrit avec un S" });
		expect((await dossier(code)).commande).toMatchObject({
			production: "revision_requested",
			corrections: 0,
		});
		expect(await p.lire(fiche(code))).toContain("Samuel s&#39;écrit avec un S");
		expect(await p.lire("/admin/studio?raccourci=corrections")).toContain(code);
		await presenter(2);
		await n.envoyer(avis(code), { choix: "corriger", mot: "Éclaircir le visage" });
		expect((await dossier(code)).commande.corrections).toBe(1);
		await presenter(3);
		await n.envoyer(avis(code), { choix: "corriger", mot: "Encore" });
		expect((await dossier(code)).commande).toMatchObject({
			production: "awaiting_client_approval",
			corrections: 1,
		});
		await n.envoyer(avis(code), { choix: "signaler", mot: "" });
		expect(await etape(code)).toBe("awaiting_client_approval");
		expect(await publique(code)).toBeUndefined();
	});
	it("garde toutes les versions et sait repartir de n'importe laquelle", async () => {
		const { p, n, code } = await preparer();
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/envoyer`);
		await accepter(n, code);
		await publier(n, code);
		await p.envoyer(`${fiche(code)}/restaurer`, { version: "1" });
		expect(await etats(code)).toEqual(["remplacee", "publiee", "brouillon"]);
		expect(await publique(code)).toBeTruthy(); // rien ne bouge en ligne
		await p.envoyer(`${fiche(code)}/envoyer`);
		await accepter(n, code);
		await publier(n, code);
		expect(await publique(code)).toBeUndefined();
		expect(await etats(code)).toEqual(["remplacee", "remplacee", "publiee"]);
		expect(await p.lire(`${fiche(code)}/apercu?version=2`)).toContain("carte couverture");
		await p.envoyer(`${fiche(code)}/restaurer`, { version: "99" });
		expect(await versions(code)).toHaveLength(3);
	});
	it("abandonne un brouillon sans le perdre, et n'envoie pas un brouillon vide", async () => {
		const { p, code } = await preparer();
		await p.envoyer(`${fiche(code)}/envoyer`);
		expect(await versions(code)).toEqual([]);
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/abandonner`);
		expect(await etats(code)).toEqual(["publiee", "abandonnee"]);
		await p.envoyer(`${fiche(code)}/restaurer`, { version: "2" });
		expect((await etats(code)).at(-1)).toBe("brouillon");
		await p.envoyer(`${fiche(code)}/poser`, { retirer: "1" });
		await p.envoyer(`${fiche(code)}/envoyer`);
		expect((await etats(code)).at(-1)).toBe("brouillon");
	});
	it("ne montre rien à un autre client", async () => {
		const { p, code } = await preparer(),
			autre = await organisateur();
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/envoyer`);
		const id = (await versions(code))[1].contenu.couverture_id;
		for (const chemin of [avis(code), `${avis(code)}/apercu`, `${avis(code)}/image/${id}`]) {
			expect((await autre.aller(chemin)).status, chemin).toBe(404);
		}
		expect((await accepter(autre, code)).status).toBe(404);
		expect(await etape(code)).toBe("awaiting_client_approval");
	});
	it("n'enregistre qu'une publication quand deux personnes touchent le bouton", async () => {
		const { p, n, code } = await preparer();
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/envoyer`);
		await accepter(n, code);
		await Promise.all([publier(n, code), p.envoyer(`${fiche(code)}/publier`)]);
		expect(await etats(code)).toEqual(["remplacee", "publiee"]);
		expect((await dossier(code)).historique.filter((h) => h.action === "Publié")).toHaveLength(1);
	});
});

describe("prévenir le client", () => {
	it("prépare le message WhatsApp avec le numéro laissé à l'inscription", async () => {
		const { p, code } = await preparer(),
			{ utilisateur_id: client } = await evenement(code);
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/envoyer`);
		const page = await p.lire(fiche(code));
		expect(page).toContain("https://wa.me/237655443322?text=");
		expect(page).toContain("Votre invitation personnalisée est prête !");
		const numero = async (telephone: string) => {
			await p.envoyer(`${fiche(code)}/telephone`, { telephone });
			return env.DB.prepare("SELECT telephone FROM utilisateurs WHERE id = ?")
				.bind(client)
				.first<string>("telephone");
		};
		expect(await numero("+33 6 12 34 56 78")).toBe("+33612345678");
		expect(await numero("abc")).toBe("+33612345678");
		expect(await numero("")).toBe("");
		expect(await p.lire(fiche(code))).not.toContain("Prévenir sur WhatsApp");
	});
	it("garde un fichier utilisé, et refuse de le détacher", async () => {
		const { p, code } = await preparer();
		await couvrir(p, code);
		const id = (await versions(code))[1].contenu.couverture_id!,
			chemin = `/admin/bibliotheque/${id}`;
		await p.envoyer(chemin, { suite: "effacer" });
		await p.envoyer(chemin, { nom: "Couverture", dossier: "", commande: "" });
		expect(
			await env.DB.prepare("SELECT evenement_id FROM fichiers WHERE id = ?")
				.bind(id)
				.first<number>("evenement_id"),
		).toBe((await evenement(code)).id);
	});
	it("ne propose plus la couverture si le forfait ne la comprend plus", async () => {
		const { p, n, code } = await preparer();
		await couvrir(p, code);
		await p.envoyer(`${fiche(code)}/envoyer`);
		await accepter(n, code);
		await publier(n, code);
		await env.DB.prepare("UPDATE evenements SET droits = '[]' WHERE code = ?").bind(code).run();
		expect(await publique(code)).toBeUndefined();
		await accorder(code, "ultra");
		expect(await publique(code)).toBeTruthy();
	});
});
