import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { lireAbonnement } from "../src/push.ts";
import { evenement, creer, inviter, Navigateur, organisateur, proprietaire } from "./outils.ts";

const b64 = (o: ArrayBuffer | Uint8Array) =>
	new Uint8Array(o).toBase64({ alphabet: "base64url", omitPadding: true });
const lire64 = (s: string) => Uint8Array.fromBase64(s, { alphabet: "base64url" });
const octets = (s: string) => new TextEncoder().encode(s);
const ECDH = { name: "ECDH", namedCurve: "P-256" };

/** Un téléphone : il s'abonne, et sait seul déchiffrer ce qu'il reçoit. */
class Telephone {
	readonly endpoint = `https://fcm.googleapis.com/fcm/send/${crypto.randomUUID()}`;
	readonly secret = crypto.getRandomValues(new Uint8Array(16));
	private paire!: CryptoKeyPair;
	private publique!: Uint8Array;

	async activer(n: Navigateur, chemin = "activer") {
		this.paire = (await crypto.subtle.generateKey(ECDH, true, ["deriveBits"])) as CryptoKeyPair;
		this.publique = new Uint8Array(
			(await crypto.subtle.exportKey("raw", this.paire.publicKey)) as ArrayBuffer,
		);
		return n.envoyer(`/notifications/${chemin}`, {
			endpoint: this.endpoint,
			p256dh: b64(this.publique),
			auth: b64(this.secret),
		});
	}
	/** RFC 8291, côté navigateur. */
	async lire(corps: Uint8Array) {
		const hkdf = async (
			sel: Uint8Array,
			s: ArrayBuffer | Uint8Array,
			info: Uint8Array,
			n: number,
		) =>
			new Uint8Array(
				await crypto.subtle.deriveBits(
					{ name: "HKDF", hash: "SHA-256", salt: sel, info },
					await crypto.subtle.importKey("raw", s, "HKDF", false, ["deriveBits"]),
					n * 8,
				),
			);
		const sel = corps.slice(0, 16),
			eux = corps.slice(21, 86),
			commun = await crypto.subtle.deriveBits(
				{
					name: "ECDH",
					public: await crypto.subtle.importKey("raw", eux, ECDH, false, []),
				} as unknown as SubtleCryptoDeriveKeyAlgorithm,
				this.paire.privateKey,
				256,
			),
			info = new Uint8Array([...octets("WebPush: info\0"), ...this.publique, ...eux]),
			ikm = await hkdf(this.secret, commun, info, 32),
			cle = await hkdf(sel, ikm, octets("Content-Encoding: aes128gcm\0"), 16),
			iv = await hkdf(sel, ikm, octets("Content-Encoding: nonce\0"), 12),
			aes = await crypto.subtle.importKey("raw", cle, "AES-GCM", false, ["decrypt"]),
			clair = new Uint8Array(
				await crypto.subtle.decrypt({ name: "AES-GCM", iv }, aes, corps.slice(86)),
			);
		expect(clair.at(-1)).toBe(2);
		return JSON.parse(new TextDecoder().decode(clair.slice(0, -1))) as Record<string, string>;
	}
}

interface Envoi {
	url: string;
	entetes: Headers;
	corps: Uint8Array;
}
let envois: Array<Envoi> = [],
	statut = 201;
beforeEach(() => {
	envois = [];
	statut = 201;
	vi.spyOn(globalThis, "fetch").mockImplementation((url, init) => {
		envois.push({
			url: String(url),
			entetes: new Headers(init?.headers),
			corps: init?.body as Uint8Array,
		});
		return Promise.resolve(new Response(null, { status: statut }));
	});
});
afterEach(() => vi.restoreAllMocks());

const repondre = (code: string, jeton: string, champs = {}) =>
	new Navigateur().envoyer(`/i/${code}/${jeton}`, { reponse: "oui", presents: "1", ...champs });
const attendre = (n: number) => vi.waitFor(() => expect(envois).toHaveLength(n));
/** Laisse à un envoi de trop le temps de se montrer. */
const silence = async (n = 0) => {
	await new Promise((r) => setTimeout(r, 120));
	expect(envois).toHaveLength(n);
};
const connu = (t: Telephone) =>
	env.DB.prepare("SELECT 1 n FROM abonnements WHERE endpoint = ?").bind(t.endpoint).first("n");

describe("notification sur le téléphone", () => {
	it("arrive chiffrée et signée à chaque réponse", async () => {
		const n = await organisateur(),
			code = await creer(n, { titre: "Awa & Paul" }),
			t = new Telephone();
		expect((await t.activer(n)).status).toBe(204);
		const [i] = await inviter(n, code, "Rose Ndiaye;677000001;3");
		expect(
			(await repondre(code, i.jeton, { presents: "2", message: "Hâte d'y être" })).status,
		).toBe(303);
		await attendre(1);
		const [x] = envois;
		expect(x.url).toBe(t.endpoint);
		expect(await t.lire(x.corps)).toEqual({
			titre: "Rose Ndiaye viendra, 2 personnes",
			texte: "Awa & Paul\n« Hâte d'y être »",
			url: "/notifications",
			sujet: `r${i.id}`,
		});
		// La signature se vérifie avec la clé que le téléphone a reçue.
		const cle = await n.lire("/notifications/cle"),
			[, jeton, k] = /^vapid t=(\S+), k=(\S+)$/.exec(x.entetes.get("Authorization")!)!,
			[a, b, s] = jeton.split("."),
			algo = { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" };
		expect(k).toBe(cle);
		const verif = await crypto.subtle.importKey("raw", lire64(cle), algo, false, ["verify"]);
		expect(await crypto.subtle.verify(algo, verif, lire64(s), octets(`${a}.${b}`))).toBe(true);
		expect(JSON.parse(new TextDecoder().decode(lire64(b)))).toMatchObject({
			aud: "https://fcm.googleapis.com",
			sub: "https://carton.test",
		});
	});
	it("suit un changement d'avis, pas une réponse identique", async () => {
		const n = await organisateur(),
			code = await creer(n),
			t = new Telephone();
		await t.activer(n);
		const [i] = await inviter(n, code, "Rose");
		await repondre(code, i.jeton);
		await attendre(1);
		await repondre(code, i.jeton);
		await silence(1);
		await repondre(code, i.jeton, { reponse: "non" });
		await attendre(2);
		expect((await t.lire(envois[1].corps))["titre"]).toBe("Rose ne viendra pas");
		expect(await n.lire("/notifications")).toContain("réponse changée");
	});
	it("prévient aussi d'une réponse par le lien commun", async () => {
		const n = await organisateur(),
			code = await creer(n),
			t = new Telephone();
		await t.activer(n);
		await new Navigateur().envoyer(`/i/${code}`, { reponse: "oui", nom: "Joseph Eto" });
		await attendre(1);
		expect((await t.lire(envois[0].corps))["titre"]).toBe("Joseph Eto viendra");
	});
	it("va à l'auxiliaire du carton, sans compte, jusqu'à son retrait", async () => {
		const n = await organisateur(),
			code = await creer(n);
		await n.envoyer(`/evenements/${code}/auxiliaires`, { nom: "Marie", telephone: "677000009" });
		const { id, jeton } = (await env.DB.prepare(
				"SELECT id, jeton FROM auxiliaires WHERE evenement_id = ?",
			)
				.bind((await evenement(code)).id)
				.first<{ id: number; jeton: string }>())!,
			marie = new Navigateur(),
			page = await marie.lire(`/auxiliaire/${jeton}`),
			action = /<form[^>]*action="([^"]*)"/.exec(page)?.[1] ?? `/auxiliaire/${jeton}`;
		await marie.envoyer(action);
		const t = new Telephone();
		expect((await t.activer(marie)).status).toBe(204);
		const [a, b] = await inviter(n, code, "Rose\nPaul");
		await repondre(code, a.jeton);
		await attendre(1);
		expect(envois[0].url).toBe(t.endpoint);
		expect(await marie.lire("/notifications")).toContain("Rose viendra");
		await n.envoyer(`/evenements/${code}/auxiliaires/${id}/retirer`);
		await repondre(code, b.jeton);
		await silence(1);
	});
	it("ne va ni à un autre client, ni après la déconnexion", async () => {
		const n = await organisateur(),
			autre = await organisateur(),
			code = await creer(n);
		await new Telephone().activer(autre);
		await new Telephone().activer(n);
		const [a, b] = await inviter(n, code, "Rose\nPaul");
		await repondre(code, a.jeton);
		await silence(1);
		await n.envoyer("/compte/deconnexion");
		await repondre(code, b.jeton);
		await silence(1);
		expect(await autre.lire("/notifications")).not.toContain("Rose");
	});
	it("oublie un appareil qui n'en veut plus, et n'empêche jamais l'invité de répondre", async () => {
		const n = await organisateur(),
			code = await creer(n),
			t = new Telephone();
		await t.activer(n);
		expect(await connu(t)).toBe(1);
		const [a, b] = await inviter(n, code, "Rose\nPaul");
		vi.mocked(fetch).mockRejectedValueOnce(new Error("réseau coupé"));
		expect((await repondre(code, a.jeton)).status).toBe(303);
		await vi.waitFor(() => expect(fetch).toHaveBeenCalledOnce());
		statut = 410;
		expect((await repondre(code, b.jeton)).status).toBe(303);
		await vi.waitFor(async () => expect(await connu(t)).toBeNull());
	});
	it("s'essaie et se coupe", async () => {
		const n = await organisateur(),
			t = new Telephone();
		await t.activer(n);
		expect((await t.activer(await organisateur(), "essai")).status).toBe(502);
		expect((await n.envoyer("/notifications/essai", { endpoint: t.endpoint })).status).toBe(204);
		expect(envois.map((x) => x.url)).toEqual([t.endpoint]);
		await n.envoyer("/notifications/couper", { endpoint: t.endpoint });
		expect((await n.envoyer("/notifications/essai", { endpoint: t.endpoint })).status).toBe(502);
	});
	it("n'écrit qu'aux services de notification connus", () => {
		const bon = {
			endpoint: "https://web.push.apple.com/x",
			p256dh: b64(new Uint8Array(65)),
			auth: b64(new Uint8Array(16)),
		};
		expect(lireAbonnement(bon)).toBe(bon);
		for (const endpoint of [
			"https://pirate.example/x",
			"http://fcm.googleapis.com/x",
			"https://fcm.googleapis.com.pirate.example/x",
			"https://pirate.example/https://fcm.googleapis.com/",
			"",
		]) {
			expect(lireAbonnement({ ...bon, endpoint }), endpoint).toBeNull();
		}
		expect(lireAbonnement({ ...bon, auth: "é" })).toBeNull();
	});
});

describe("commande de musique ou de vidéo", () => {
	it("prévient le propriétaire du site, et lui seul", async () => {
		const n = await organisateur(),
			code = await creer(n, { titre: "Awa & Paul" }),
			p = await proprietaire(),
			sien = new Telephone(),
			client = new Telephone();
		await sien.activer(p);
		await client.activer(n);
		await n.envoyer(`/evenements/${code}/musique-video`, {
			"genre[]": ["musique", "video"],
			musique_souhaits: "Leur rencontre",
			telephone: "677001122",
		});
		await attendre(1);
		await silence(1);
		expect(envois[0].url).toBe(sien.endpoint);
		expect(await sien.lire(envois[0].corps)).toMatchObject({
			titre: "Commande : musique personnalisée et invitation en vidéo",
			texte: "Awa & Paul. Prix à fixer.",
			url: "/admin/musique-video",
		});
		// La cloche du propriétaire compte les réponses d'invités, pas les commandes.
		expect(await p.lire("/admin/musique-video")).toContain('data-pour="commandes"');
	});
});

describe("cloche", () => {
	it("compte les réponses à lire, puis les marque lues", async () => {
		const n = await organisateur(),
			code = await creer(n),
			[a, b] = await inviter(n, code, "Rose\nPaul");
		await repondre(code, a.jeton);
		await repondre(code, b.jeton, { reponse: "non", message: "En voyage <b>" });
		await vi.waitFor(async () =>
			expect(await n.lire(`/evenements/${code}`)).toContain("2 nouvelles réponses"),
		);
		expect(await n.lire("/evenements")).toContain("Notifications, 2 à lire");
		const page = await n.lire("/notifications");
		expect(page.match(/class="nouvelle"/g)).toHaveLength(2);
		expect(page).toContain("En voyage &lt;b&gt;");
		expect(await n.lire("/notifications")).not.toContain('class="nouvelle"');
		expect(await n.lire("/evenements")).not.toContain("à lire");
	});
	it("ne bouge pas quand l'organisateur note lui-même une réponse", async () => {
		const n = await organisateur(),
			code = await creer(n),
			[i] = await inviter(n, code, "Rose");
		await n.envoyer(`/evenements/${code}/invites/${i.id}`, {
			nom: "Rose",
			places: "1",
			reponse: "1",
		});
		await silence();
		expect(await n.lire("/evenements")).not.toContain("à lire");
	});
	it("demande d'être connecté", async () => {
		const r = await new Navigateur().aller("/notifications");
		expect(r.status).toBe(302);
	});
});
