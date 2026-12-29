import { env } from "cloudflare:workers";
import { beforeEach, describe, expect, it } from "vitest";
import { etatLivre, motsPermis, parler } from "../src/livre.tsx";
import { exemple, jour } from "../src/modele.ts";
import { creer, evenement, inviter, invites, Navigateur, organisateur } from "./outils.ts";
import type { Champs } from "./outils.ts";

const H = 3_600_000;
beforeEach(() => env.DB.prepare("DELETE FROM livre_or").run());
const reculer = (code: string, jours: number) =>
	env.DB.prepare("UPDATE evenements SET date = ?, limite_reponse = '' WHERE code = ?")
		.bind(jour(-jours), code)
		.run();
const mots = async () =>
	(await env.DB.prepare("SELECT * FROM livre_or ORDER BY id").all<Record<string, unknown>>())
		.results;

/** Un carton Prestige avec trois invités : venue confirmée à deux, absent, et sans réponse. */
async function fete(jours = 2, champs: Champs = {}) {
	const n = await organisateur(),
		code = await creer(n, champs);
	const [awa, bih, cle] = await inviter(
		n,
		code,
		"Awa Ndiaye;655000001;2\nBih Tabe;655000002;1\nCléa Mbarga;655000003;1",
	);
	const v = new Navigateur();
	await v.envoyer(`/i/${code}/${awa.jeton}`, { reponse: "oui", presents: "2" });
	await v.envoyer(`/i/${code}/${bih.jeton}`, { reponse: "non" });
	await reculer(code, jours);
	return { n, v, code, awa, bih, cle, base: `/evenements/${code}/livre-d-or` };
}
const signer = (v: Navigateur, code: string, jeton: string, texte: string, signature = "Awa") =>
	v.envoyer(`/i/${code}/${jeton}/livre-d-or`, { texte, signature });

describe("l'ouverture du livre d'or", () => {
	const e = exemple({ date: "2027-02-13", heure: "15:00" }),
		a = (t: string) => Date.parse(`${t}+01:00`);
	it("s'ouvre le lendemain à 8 h, et se ferme soixante jours après", () => {
		expect(etatLivre(e, a("2027-02-13T23:00:00"))).toBe("avant");
		expect(etatLivre(e, a("2027-02-14T07:59:59"))).toBe("avant");
		expect(etatLivre(e, a("2027-02-14T08:00:00"))).toBe("ouvert");
		expect(etatLivre(e, a("2027-04-15T07:59:59"))).toBe("ouvert");
		expect(etatLivre(e, a("2027-04-15T08:00:00"))).toBe("clos");
	});
	it("s'ouvre plus tôt si l'organisateur le décide, jamais avant la fête", () => {
		const debut = a("2027-02-13T15:00:00");
		const tot = { ...e, livre_ouvert_le: debut + 5 * H };
		expect(etatLivre(tot, debut + 4 * H)).toBe("avant");
		expect(etatLivre(tot, debut + 5 * H)).toBe("ouvert");
		// La date a été repoussée après coup : l'ouverture ne vaut plus.
		expect(etatLivre({ ...tot, date: "2027-03-13" }, debut + 6 * H)).toBe("avant");
	});
	it("parle selon l'événement et compte un mot par personne", () => {
		expect(parler(e).nom).toBe("Livre d'or");
		expect(parler(exemple({ type: "hommage" })).nom).toBe("Livre de condoléances");
		expect(parler(exemple({ type: "autre", nom_type: "Funérailles" })).nom).toContain(
			"condoléances",
		);
		expect(motsPermis({ presents: 0, arrives: 0 })).toBe(1);
		expect(motsPermis({ presents: 2, arrives: 4 })).toBe(4);
	});
});

describe("le livre d'or de l'invité", () => {
	it("reste fermé avant la fête", async () => {
		const { v, code, awa } = await fete(-5);
		expect(await v.lire(`/i/${code}/${awa.jeton}?vu`)).not.toContain('id="livre"');
		await signer(v, code, awa.jeton, "Trop tôt");
		expect(await mots()).toHaveLength(0);
	});
	it("reçoit un mot par personne venue, une seule fois chacun", async () => {
		const { v, code, awa } = await fete();
		const r = await v.aller(`/i/${code}/${awa.jeton}/livre-d-or`);
		expect(r.headers.get("Location")).toBe(`/i/${code}/${awa.jeton}?vu#livre`);
		expect(await v.lire(`/i/${code}/${awa.jeton}?vu`)).toContain("Signer le livre d&#39;or");
		expect((await signer(v, code, awa.jeton, "Quelle fête <b>!</b>")).status).toBe(303);
		await signer(v, code, awa.jeton, "Quelle fête <b>!</b>");
		expect(await mots()).toHaveLength(1);
		const page = await v.lire(`/i/${code}/${awa.jeton}?vu`);
		expect(page).toContain("Quelle fête &lt;b&gt;!&lt;/b&gt;");
		expect(page).toContain("Une autre personne peut signer");
		await signer(v, code, awa.jeton, "Merci pour tout", "Moussa");
		const trop = await signer(v, code, awa.jeton, "Un troisième");
		expect(trop.status).toBe(422);
		expect(await mots()).toHaveLength(2);
	});
	it("se reprend par son auteur seulement", async () => {
		const { v, code, awa, cle } = await fete();
		await signer(v, code, awa.jeton, "Avec une fote");
		const [{ id }] = await mots();
		await env.DB.prepare("UPDATE invites SET arrives = 1 WHERE id = ?").bind(cle.id).run();
		await v.envoyer(`/i/${code}/${cle.jeton}/livre-d-or`, { retirer: String(id) });
		expect(await mots()).toHaveLength(1);
		await v.envoyer(`/i/${code}/${awa.jeton}/livre-d-or`, { retirer: String(id) });
		expect(await mots()).toHaveLength(0);
	});
	it("refuse les absents, sauf s'ils sont passés à l'entrée", async () => {
		const { v, code, bih, cle } = await fete();
		for (const i of [bih, cle]) {
			expect(await v.lire(`/i/${code}/${i.jeton}?vu`)).not.toContain('id="livre"');
			await signer(v, code, i.jeton, "Bonjour");
		}
		expect(await mots()).toHaveLength(0);
		await env.DB.prepare("UPDATE invites SET arrives = 1 WHERE id = ?").bind(cle.id).run();
		await signer(v, code, cle.jeton, "J'y étais");
		expect(await mots()).toHaveLength(1);
	});
	it("refuse un mot vide, trop long ou sans signature, et garde ce qui est écrit", async () => {
		const { v, code, awa } = await fete();
		expect((await signer(v, code, awa.jeton, "")).status).toBe(422);
		expect((await signer(v, code, awa.jeton, "a".repeat(1001))).status).toBe(422);
		const r = await signer(v, code, awa.jeton, "Mon mot", "");
		expect(r.status).toBe(422);
		expect(await r.text()).toContain("Mon mot</textarea>");
	});
	it("se ferme après soixante jours, et n'existe qu'en Prestige", async () => {
		const vieux = await fete(70);
		await signer(vieux.v, vieux.code, vieux.awa.jeton, "Trop tard");
		const { v, code, awa } = await fete();
		await env.DB.prepare(
			"UPDATE evenements SET droits = replace(droits, '\"livre_or\"', '\"x\"') WHERE code = ?",
		)
			.bind(code)
			.run();
		await signer(v, code, awa.jeton, "Pas compris");
		expect(await mots()).toHaveLength(0);
	});
	it("dit au lien commun de rouvrir son lien personnel", async () => {
		const { v, code } = await fete();
		const page = await v.lire(`/i/${code}?vu`);
		expect(page).toContain("Rouvrez votre lien personnel");
		expect(page).not.toContain("/livre-d-or#livre");
	});
});

describe("le livre d'or de l'organisateur", () => {
	it("montre, masque, remet et efface un mot", async () => {
		const { n, v, code, awa, base } = await fete();
		await signer(v, code, awa.jeton, "Un mot magnifique");
		const [{ id }] = await mots();
		expect(await n.lire(base)).toContain("Un mot magnifique");
		expect(await n.lire(`/evenements/${code}`)).toContain("1 mot dans votre livre d&#39;or");
		const inconnu = new Navigateur();
		expect(await inconnu.lire(`/i/${code}?vu`)).not.toContain("Un mot magnifique");
		await n.envoyer(`${base}/${id}/montrer`);
		expect(await inconnu.lire(`/i/${code}?vu`)).toContain("Un mot magnifique");
		// Pas d'effacement direct : il faut d'abord masquer.
		await n.envoyer(`${base}/${id}/effacer`);
		expect(await mots()).toHaveLength(1);
		await n.envoyer(`${base}/${id}/masquer`);
		expect(await inconnu.lire(`/i/${code}?vu`)).not.toContain("Un mot magnifique");
		expect(await n.lire(base)).not.toContain("Un mot magnifique");
		expect(await n.lire(`${base}?vue=masques`)).toContain("Un mot magnifique");
		expect((await n.aller(`${base}/imprimer`)).status).toBe(303);
		await n.envoyer(`${base}/${id}/remettre`);
		expect(await n.lire(`${base}/imprimer`)).toContain("Un mot magnifique");
		await n.envoyer(`${base}/${id}/masquer`);
		await n.envoyer(`${base}/${id}/effacer`);
		expect(await mots()).toHaveLength(0);
	});
	it("reste privé : ni un autre compte, ni un visiteur", async () => {
		const { v, code, awa, base } = await fete();
		await signer(v, code, awa.jeton, "Secret");
		const [{ id }] = await mots(),
			autre = await organisateur();
		expect((await autre.aller(base)).status).toBe(404);
		expect((await autre.aller(`${base}/imprimer`)).status).toBe(404);
		expect((await autre.envoyer(`${base}/${id}/masquer`)).status).toBe(404);
		expect((await autre.envoyer(`${base}/merci/${awa.id}`)).status).toBe(404);
		expect(await new Navigateur().lire(base)).not.toContain("Secret");
		// Et le mot d'un autre carton ne se touche pas depuis le sien.
		const sien = await creer(autre);
		await autre.envoyer(`/evenements/${sien}/livre-d-or/${id}/masquer`);
		expect((await mots())[0]["masque"]).toBe(0);
	});
	it("prépare le remerciement sur WhatsApp, pour les invités venus", async () => {
		const { n, code, awa, bih, base } = await fete();
		const r = await n.envoyer(`${base}/merci/${awa.id}`),
			lien = new URL(r.headers.get("Location")!);
		expect(lien.pathname).toBe("/237655000001");
		expect(lien.searchParams.get("text")).toContain(`/i/${code}/${awa.jeton}/livre-d-or`);
		expect((await n.envoyer(`${base}/merci/${bih.id}`)).status).toBe(404);
		const page = await n.lire(base);
		expect(page).toContain("1 sur 1 remercié");
		expect(page).not.toContain("Bih Tabe");
	});
	it("s'ouvre d'un geste une fois la fête commencée", async () => {
		const { n, code, base } = await fete(-3);
		await n.envoyer(`${base}/ouvrir`);
		expect((await evenement(code)).livre_ouvert_le).toBeNull();
		await env.DB.prepare("UPDATE evenements SET date = ?, heure = '00:00' WHERE code = ?")
			.bind(jour(), code)
			.run();
		expect(await n.lire(base)).toContain("Ouvrir maintenant");
		await n.envoyer(`${base}/ouvrir`);
		expect(await n.lire(base)).toContain("Ouvert : vos invités peuvent écrire");
	});
	it("garde le mot d'un invité retiré de la liste, et ne montre que douze mots", async () => {
		const { n, v, code, awa, base } = await fete();
		await signer(v, code, awa.jeton, "Je reste");
		const { id: evt } = await evenement(code);
		await env.DB.prepare(
			"INSERT INTO livre_or (evenement_id, signature, texte, montre, cree_le) SELECT ?, 'S', 'mot ' || value, 1, 1 FROM json_each('[1,2,3,4,5,6,7,8,9,10,11,12]')",
		)
			.bind(evt)
			.run();
		const [{ id }] = await mots();
		await n.envoyer(`${base}/${id}/montrer`);
		expect((await mots())[0]["montre"]).toBe(0);
		await n.envoyer(`/evenements/${code}/invites/${awa.id}/supprimer`);
		expect(await invites(code)).toHaveLength(2);
		expect(await n.lire(base)).toContain("Je reste");
	});
	it("n'est compris que dans Prestige", async () => {
		const n = await organisateur(),
			code = await creer(n, {}, true, "premium");
		const r = await n.aller(`/evenements/${code}/livre-d-or`);
		expect(r.headers.get("Location")).toBe(`/evenements/${code}/forfait`);
		expect(await n.lire(`/evenements/${code}`)).not.toContain("livre-d-or");
		expect(await n.lire("/tarifs")).toContain("les mots de vos invités après la fête");
	});
});
