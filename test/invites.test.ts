import { env } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { jour } from "../src/modele.ts";
import { creer, evenement, inviter, invites, Navigateur, organisateur } from "./outils.ts";
import type { Champs } from "./outils.ts";

/** Un carton en ligne avec un invité de 3 places. */
async function preparer(champs: Champs = {}) {
	const n = await organisateur(),
		code = await creer(n, champs);
	const [i] = await inviter(n, code, "Famille Onana;677 00 00 00;3;Table 4");
	return { n, code, lien: `/i/${code}/${i.jeton}`, invite: i, guest: new Navigateur() };
}

describe("carton reçu", () => {
	it("reste invisible tant qu'il n'est pas publié", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, false),
			[i] = await inviter(n, code, "Awa"),
			inconnu = new Navigateur();
		for (const chemin of [`/i/${code}`, `/i/${code}/${i.jeton}`, `/i/${code}/agenda.ics`]) {
			expect((await inconnu.aller(chemin)).status).toBe(404);
		}
		expect((await inconnu.envoyer(`/i/${code}/${i.jeton}`, { reponse: "oui" })).status).toBe(404);
		expect(await n.lire(`/i/${code}`)).toContain("les invités ne voient pas encore cette page");
	});
	it("porte le nom de l'invité et reste hors des moteurs de recherche", async () => {
		const { lien, guest } = await preparer();
		const r = await guest.aller(lien);
		expect(r.headers.get("X-Robots-Tag")).toBe("noindex");
		const page = await r.text();
		expect(page).toContain("Pour Famille Onana");
		expect(page).toContain('property="og:image"');
	});
	it("ne montre rien avec un jeton inventé", async () => {
		const { code, guest } = await preparer();
		expect((await guest.aller(`/i/${code}/abcdefghjkmnpqrs`)).status).toBe(404);
	});
	it("est compté comme ouvert une seule fois, et pas par l'organisateur", async () => {
		const { n, code, lien, guest } = await preparer();
		await n.envoyer(`${lien}/vu`);
		expect((await invites(code))[0].vu_le).toBeNull();
		await guest.envoyer(`${lien}/vu`);
		const premier = (await invites(code))[0].vu_le;
		expect(premier).toBeGreaterThan(0);
		await guest.envoyer(`${lien}/vu`);
		expect((await invites(code))[0].vu_le).toBe(premier);
	});
	it("prend un ton sobre pour un hommage", async () => {
		const { lien, guest } = await preparer({ type: "hommage" });
		const page = await guest.lire(lien);
		expect(page).toContain("Oui, je viendrai");
		expect(page).not.toContain("avec joie");
		expect(page).not.toContain('id="compte"');
		const mariage = await preparer();
		expect(await mariage.guest.lire(mariage.lien)).toContain('id="compte"');
	});
	it("s'ajoute à l'agenda à la bonne heure", async () => {
		const { code, guest } = await preparer({ date: "2031-03-05", titre: "Awa, Paul; amis" });
		const ics = await guest.lire(`/i/${code}/agenda.ics`);
		expect(ics).toContain("DTSTART:20310305T140000Z");
		expect(ics).toContain(String.raw`SUMMARY:Awa\, Paul\; amis`);
		expect(ics.split("\r\n").every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
	});
});

describe("réponse", () => {
	it("enregistre une présence, affiche le QR code, puis accepte un changement", async () => {
		const { code, lien, guest } = await preparer();
		const r = await guest.envoyer(lien, { reponse: "oui", presents: "2", message: "À bientôt" });
		expect(r.headers.get("Location")).toBe(`${lien}?vu#reponse`);
		expect((await invites(code))[0]).toMatchObject({
			reponse: "oui",
			presents: 2,
			message: "À bientôt",
		});
		const page = await guest.lire(`${lien}?vu`);
		expect(page).toContain("Montrez ce code");
		expect(page).toContain("Table 4");
		await guest.envoyer(lien, { reponse: "non", presents: "2" });
		expect((await invites(code))[0]).toMatchObject({ reponse: "non", presents: 0 });
		expect(await guest.lire(`${lien}?vu`)).not.toContain("Montrez ce code");
	});
	it("figure dans l'export avec sa date", async () => {
		const { n, code, lien, guest } = await preparer();
		await guest.envoyer(lien, { reponse: "oui", presents: "2", message: "=1+1" });
		const csv = await n.lire(`/evenements/${code}/invites/export.csv`);
		expect(csv.split("\r\n")[1]).toMatch(
			/^Famille Onana;677 00 00 00;3;Table 4;Présent;\d{4}-\d\d-\d\d \d\d:\d\d;2;0;'=1\+1;https:/,
		);
	});
	it.each([
		[{ reponse: "oui", presents: "4" }, "valable pour 3 personnes"],
		[{ reponse: "oui", presents: "0" }, "valable pour 3 personnes"],
		[{ reponse: "oui", presents: "1.5" }, "valable pour 3 personnes"],
		[{ reponse: "peut-être" }, "Choisissez une réponse."],
		[{ reponse: "oui", message: "x".repeat(501) }, "500 caractères"],
	])("refuse %o", async (champs, attendu) => {
		const { code, lien, guest } = await preparer();
		const r = await guest.envoyer(lien, champs);
		expect(r.status).toBe(422);
		expect(await r.text()).toContain(attendu);
		expect((await invites(code))[0].reponse).toBe("attente");
	});
	it.each([
		["après la date limite", { limite_reponse: jour(-1) }],
		["après l'événement", { date: jour(-1) }],
	])("est close %s", async (_, champs) => {
		const { code, lien, guest } = await preparer(champs);
		await guest.envoyer(lien, { reponse: "oui", presents: "1" });
		expect((await invites(code))[0].reponse).toBe("attente");
		expect(await guest.lire(`${lien}?vu`)).toContain("Les réponses sont closes");
	});
	it("ne bloque pas des invités qui partagent la même adresse IP", async () => {
		const n = await organisateur(),
			code = await creer(n);
		const l = await inviter(n, code, Array.from({ length: 30 }, (_, x) => `I${x}`).join("\n"));
		const statuts = await Promise.all(
			l.map(
				async (i) =>
					(await new Navigateur("41.202.0.1").envoyer(`/i/${code}/${i.jeton}`, { reponse: "oui" }))
						.status,
			),
		);
		expect(statuts).toEqual(statuts.map(() => 303));
	});
});

describe("inscription libre", () => {
	it("n'est ouverte que si l'organisateur l'a choisie", async () => {
		const { code, guest } = await preparer();
		await guest.envoyer(`/i/${code}`, { nom: "Intrus", reponse: "oui" });
		expect(await invites(code)).toHaveLength(1);
		expect(await guest.lire(`/i/${code}`)).not.toContain('id="reponse"');
	});
	it("ajoute la personne et lui donne son propre lien", async () => {
		const { n, code, guest } = await preparer({ inscription_libre: "1" });
		const r = await guest.envoyer(`/i/${code}`, { nom: "Paul", telephone: "699", reponse: "oui" });
		expect(r.status).toBe(422);
		const s = await guest.envoyer(`/i/${code}`, { nom: "Paul", reponse: "oui", presents: "1" });
		const [, paul] = await invites(code);
		expect(s.headers.get("Location")).toBe(`/i/${code}/${paul.jeton}?vu#reponse`);
		expect(paul).toMatchObject({ nom: "Paul", reponse: "oui", presents: 1, places: 1 });
		// Son carton est déjà ouvert : il n'y a rien à lui envoyer.
		const page = await n.lire(`/evenements/${code}`);
		expect(page).toContain("À envoyer 1");
		expect(page).toContain("Présents 1");
	});
	it("s'arrête à la capacité du forfait", async () => {
		const n = await organisateur(),
			code = await creer(n, { inscription_libre: "1" });
		await env.DB.prepare("UPDATE evenements SET capacite = 50 WHERE code = ?").bind(code).run();
		await inviter(n, code, Array.from({ length: 50 }, (_, x) => `I${x}`).join("\n"));
		const r = await new Navigateur().envoyer(`/i/${code}`, { nom: "Paul", reponse: "oui" });
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("La liste est complète");
		expect(await invites(code)).toHaveLength(50);
	});
});

describe("envoi par WhatsApp", () => {
	it("prépare le message personnel et note l'envoi", async () => {
		const { n, code, lien, invite } = await preparer();
		const r = await n.envoyer(`/evenements/${code}/invites/${invite.id}/envoyer`);
		const url = new URL(r.headers.get("Location")!);
		expect(url.origin + url.pathname).toBe("https://wa.me/237677000000");
		const texte = url.searchParams.get("text")!;
		expect(texte).toContain("Bonjour Famille Onana,");
		expect(texte).toContain("Aïcha & Samuel");
		expect(texte).toContain(`https://carton.test${lien}`);
		expect((await invites(code))[0].envoye_le).toBeGreaterThan(0);
		expect(await n.lire(`/evenements/${code}`)).toContain("À envoyer 0");
	});
	it("attend que le carton soit publié", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, false),
			[i] = await inviter(n, code, "Awa");
		const r = await n.envoyer(`/evenements/${code}/invites/${i.id}/envoyer`);
		expect(r.headers.get("Location")).toBe(`/evenements/${code}`);
		expect((await invites(code))[0].envoye_le).toBeNull();
	});
});

describe("suivi par l'organisateur", () => {
	it("note une réponse donnée de vive voix", async () => {
		const { n, code, invite } = await preparer();
		const fiche = `/evenements/${code}/invites/${invite.id}`;
		const base = { nom: "Famille Onana", telephone: "", places: "3", numero_table: "" };
		await n.envoyer(fiche, { ...base, reponse: "2" });
		expect((await invites(code))[0]).toMatchObject({ reponse: "oui", presents: 2 });
		// Moins de places : le nombre de présents suit.
		await n.envoyer(fiche, { ...base, places: "1", reponse: "2" });
		expect((await invites(code))[0]).toMatchObject({ reponse: "oui", presents: 1, places: 1 });
		await n.envoyer(fiche, { ...base, reponse: "non" });
		expect((await invites(code))[0]).toMatchObject({ reponse: "non", presents: 0 });
		await n.envoyer(fiche, { ...base, reponse: "attente" });
		expect((await invites(code))[0]).toMatchObject({ reponse: "attente", repondu_le: null });
	});
	it("garde la réponse de l'invité quand on ne change que sa table", async () => {
		const { n, code, lien, guest, invite } = await preparer();
		await guest.envoyer(lien, { reponse: "oui", presents: "3" });
		const avant = (await invites(code))[0].repondu_le;
		const fiche = `/evenements/${code}/invites/${invite.id}`;
		expect(await n.lire(fiche)).toMatch(/value="3" selected(="")?>/);
		await n.envoyer(fiche, { nom: "Onana", places: "3", numero_table: "T9", reponse: "3" });
		expect((await invites(code))[0]).toMatchObject({
			numero_table: "T9",
			reponse: "oui",
			presents: 3,
			repondu_le: avant,
		});
	});
	it("valide l'entrée par le QR code et signale un second passage", async () => {
		const { n, code, invite } = await preparer();
		const entree = `/entree/${code}/${invite.jeton}`;
		expect(await n.lire(entree)).toContain("Valider l&#39;entrée");
		await n.envoyer(entree, { arrives: "4" });
		await n.envoyer(entree, { arrives: "" });
		expect((await invites(code))[0].arrives).toBe(0);
		await n.envoyer(entree, { arrives: "2" });
		expect((await invites(code))[0].arrives).toBe(2);
		expect(await n.lire(entree)).toContain("Entrée déjà validée");
		await n.envoyer(entree, { arrives: "0" });
		expect((await invites(code))[0]).toMatchObject({ arrives: 0, arrive_le: null });
	});
	it("demande un compte à qui scanne le QR code sans être l'organisateur", async () => {
		const { code, invite, guest } = await preparer();
		const r = await guest.aller(`/entree/${code}/${invite.jeton}`);
		expect(r.headers.get("Location")).toContain("/compte/connexion?suite=");
	});
	it("additionne les personnes attendues", async () => {
		const n = await organisateur(),
			code = await creer(n);
		const l = await inviter(n, code, "A;;4\nB;;2\nC;;1");
		const { id } = await evenement(code);
		await env.DB.batch([
			env.DB.prepare("UPDATE invites SET reponse = 'oui', presents = 3 WHERE id = ?").bind(l[0].id),
			env.DB.prepare("UPDATE invites SET reponse = 'non' WHERE id = ?").bind(l[1].id),
		]);
		const page = (await n.lire(`/evenements/${code}`)).replaceAll(/<[^>]+>/g, "|");
		expect(page).toMatch(/Personnes attendues\|+3\|/);
		expect(page).toMatch(/Présents\|+1\|/);
		expect(page).toMatch(/Absents\|+1\|/);
		expect(page).toMatch(/Sans réponse\|+1\|/);
		expect(id).toBeGreaterThan(0);
	});
});
