/** Connexion avec Google : un faux Google répond, avec l'identité que chaque essai choisit. */
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { cle, Navigateur, organisateur, ORIGINE } from "./outils.ts";

const secrets = env as unknown as Record<string, string | undefined>;
const CLIENT = "essai.apps.googleusercontent.com";
let identite: Record<string, unknown> = {},
	statut = 200,
	demandes: Array<URLSearchParams> = [],
	n = 0;
const b64 = (s: string) =>
	new TextEncoder().encode(s).toBase64({ alphabet: "base64url", omitPadding: true });

beforeEach(() => {
	secrets["GOOGLE_CLIENT_ID"] = CLIENT;
	secrets["GOOGLE_CLIENT_SECRET"] = "secret-google";
	statut = 200;
	demandes = [];
	vi.spyOn(console, "error").mockImplementation(() => {});
	vi.spyOn(globalThis, "fetch").mockImplementation((url, init) => {
		expect(String(url)).toBe("https://oauth2.googleapis.com/token");
		demandes.push(init?.body as URLSearchParams);
		return Promise.resolve(
			Response.json(
				statut === 200
					? { id_token: `${b64("{}")}.${b64(JSON.stringify(identite))}.x` }
					: { error: "invalid_grant" },
				{ status: statut },
			),
		);
	});
});
afterEach(() => {
	vi.restoreAllMocks();
	delete secrets["GOOGLE_CLIENT_ID"];
	delete secrets["GOOGLE_CLIENT_SECRET"];
});

const moi = (champs: Record<string, unknown> = {}) => {
	n++;
	return { sub: `sub-${n}`, email: `Google${n}@gmail.com`, given_name: "Awa", ...champs };
};
const vers = (r: Response) => r.headers.get("Location") ?? "";
async function partir(nav: Navigateur, suite = "") {
	return new URL(vers(await nav.aller(`/compte/google${suite}`))).searchParams;
}
/** Tout l'aller-retour chez Google. */
async function passer(nav: Navigateur, qui: Record<string, unknown>, suite = "") {
	const p = await partir(nav, suite);
	identite = {
		iss: "https://accounts.google.com",
		aud: CLIENT,
		exp: Date.now() / 1000 + 3600,
		nonce: p.get("nonce"),
		email_verified: true,
		...qui,
	};
	return nav.aller(`/compte/google/retour?code=abc&state=${p.get("state")}`);
}
const compte = (email: string) =>
	env.DB.prepare("SELECT * FROM utilisateurs WHERE email = ?")
		.bind(email.toLowerCase())
		.first<Record<string, unknown>>();
const connecte = async (nav: Navigateur) => (await nav.aller("/evenements")).status === 200;
const inscrire = (nav: Navigateur, champs = {}) =>
	nav.envoyer("/compte/google/suite", { prenom: "Awa", telephone: "677 00 11 22", ...champs });

describe("bouton Google", () => {
	it("n'apparaît qu'avec les deux clés", async () => {
		const nav = new Navigateur();
		for (const p of ["/compte/connexion", "/compte/inscription"]) {
			expect(await nav.lire(`${p}?suite=/tarifs`)).toContain(
				'href="/compte/google?suite=%2Ftarifs"',
			);
		}
		delete secrets["GOOGLE_CLIENT_SECRET"];
		expect(await nav.lire("/compte/connexion")).not.toContain("Google");
		for (const p of ["", "/retour", "/suite"]) {
			expect((await nav.aller(`/compte/google${p}`)).status).toBe(404);
		}
	});
	it("part avec une demande unique et protégée", async () => {
		const a = await partir(new Navigateur()),
			b = await partir(new Navigateur());
		expect(a.get("redirect_uri")).toBe(`${ORIGINE}/compte/google/retour`);
		expect(a.get("scope")).toBe("openid email profile");
		expect(a.get("code_challenge_method")).toBe("S256");
		for (const x of ["state", "nonce", "code_challenge"]) {
			expect(a.get(x)).not.toBe(b.get(x));
		}
	});
});

describe("première visite", () => {
	it("demande le numéro WhatsApp, ouvre le compte, puis le retrouve", async () => {
		const nav = new Navigateur(),
			qui = moi();
		expect(vers(await passer(nav, qui, "?suite=/tarifs"))).toBe("/compte/google/suite");
		expect(await connecte(nav)).toBe(false);
		expect(await compte(qui.email)).toBeNull();
		const page = await nav.lire("/compte/google/suite");
		expect(page).toContain(qui.email.toLowerCase());
		expect(page).toContain('value="Awa"');
		expect((await inscrire(nav, { telephone: "12" })).status).toBe(422);
		expect((await inscrire(nav, { prenom: "" })).status).toBe(422);
		expect(vers(await inscrire(nav))).toBe("/tarifs");
		expect(await connecte(nav)).toBe(true);
		expect(await compte(qui.email)).toMatchObject({
			google_id: qui.sub,
			mot_de_passe: "",
			telephone: "+237677001122",
			admin: 0,
		});
		// L'attente a servi : elle ne sert pas deux fois.
		expect(vers(await new Navigateur().aller("/compte/google/suite"))).toBe("/compte/connexion");
		// Même identifiant, adresse changée chez Google : c'est toujours la même personne.
		const ailleurs = new Navigateur();
		expect(vers(await passer(ailleurs, { ...qui, email: "nouvelle@gmail.com" }))).toBe(
			"/evenements",
		);
		expect(await connecte(ailleurs)).toBe(true);
	});
	it("aucun mot de passe n'ouvre un compte Google", async () => {
		const nav = new Navigateur(),
			qui = moi();
		await passer(nav, qui);
		await inscrire(nav);
		for (const c of [await cle(""), "0".repeat(64), "x"]) {
			const r = await new Navigateur().envoyer("/compte/connexion", { email: qui.email, cle: c });
			expect(r.status).toBe(422);
		}
	});
});

describe("retours refusés", () => {
	it.each([
		["autre site", { aud: "autre" }],
		["autre émetteur", { iss: "https://exemple.com" }],
		["identité rejouée", { nonce: "ancien" }],
		["identité périmée", { exp: 1 }],
		["adresse non vérifiée", { email_verified: false }],
		["sans identifiant", { sub: "" }],
	])("%s", async (_, champs) => {
		const nav = new Navigateur();
		expect(vers(await passer(nav, moi(champs)))).toBe("/compte/connexion");
		expect(await nav.lire("/compte/connexion")).toContain("pas pu confirmer votre compte");
	});
	it("un état inconnu, une annulation ou une panne", async () => {
		const nav = new Navigateur();
		await partir(nav);
		expect(vers(await nav.aller("/compte/google/retour?code=abc&state=faux"))).toBe(
			"/compte/connexion",
		);
		// Le lien de retour d'un autre navigateur ne connecte personne.
		const p = await partir(nav);
		const autre = await new Navigateur().aller(
			`/compte/google/retour?code=abc&state=${p.get("state")}`,
		);
		expect(vers(autre)).toBe("/compte/connexion");
		expect(demandes).toEqual([]);
		await nav.aller(`/compte/google/retour?error=access_denied&state=${p.get("state")}`);
		expect(await nav.lire("/compte/connexion")).toContain("a été annulée");
		statut = 400;
		expect(vers(await passer(nav, moi()))).toBe("/compte/connexion");
		expect(await connecte(nav)).toBe(false);
	});
	it("n'ouvre jamais une page d'un autre site", async () => {
		const nav = new Navigateur();
		await passer(nav, moi(), "?suite=//exemple.com");
		expect(vers(await inscrire(nav))).toBe("/evenements/nouveau");
	});
});

describe("adresse qui a déjà un compte", () => {
	/** Un compte avec mot de passe, sur une adresse Gmail. */
	async function ancien() {
		const u = await organisateur(),
			qui = moi();
		await env.DB.prepare("UPDATE utilisateurs SET email = ? WHERE email = ?")
			.bind(qui.email.toLowerCase(), u.email)
			.run();
		return { u, qui };
	}
	it("se relie avec son mot de passe, une seule fois", async () => {
		const { qui } = await ancien(),
			nav = new Navigateur();
		await passer(nav, qui);
		expect(await connecte(nav)).toBe(false);
		expect(await nav.lire("/compte/google/suite")).toContain("Vous avez déjà un compte");
		// Remplir l'autre formulaire ne contourne rien.
		await inscrire(nav);
		expect(await connecte(nav)).toBe(false);
		const faux = await nav.envoyer("/compte/google/confirmer", { cle: await cle("faux") });
		expect(faux.status).toBe(422);
		expect((await compte(qui.email))!["google_id"]).toBeNull();
		const bon = await nav.envoyer("/compte/google/confirmer", { cle: await cle("motdepasse-1") });
		expect(vers(bon)).toBe("/evenements");
		expect(await connecte(nav)).toBe(true);
		// Le mot de passe marche toujours, et Google suffit désormais.
		const mdp = new Navigateur();
		await mdp.envoyer("/compte/connexion", { email: qui.email, cle: await cle("motdepasse-1") });
		expect(await connecte(mdp)).toBe(true);
		expect(vers(await passer(new Navigateur(), qui))).toBe("/evenements");
	});
	it("mot de passe oublié : Google le remplace, et ferme les autres sessions", async () => {
		const { u, qui } = await ancien(),
			nav = new Navigateur();
		await passer(nav, qui);
		expect(await connecte(u)).toBe(true);
		await nav.envoyer("/compte/google/sans-mot-de-passe");
		expect(await connecte(nav)).toBe(true);
		expect(await connecte(u)).toBe(false);
		const r = await u.envoyer("/compte/connexion", {
			email: qui.email,
			cle: await cle("motdepasse-1"),
		});
		expect(r.status).toBe(422);
	});
	it("ce raccourci est fermé aux adresses que Google ne gère pas", async () => {
		const u = await organisateur(),
			nav = new Navigateur();
		await passer(nav, moi({ email: u.email }));
		expect(await nav.lire("/compte/google/suite")).not.toContain("sans-mot-de-passe");
		await nav.envoyer("/compte/google/sans-mot-de-passe");
		expect(await connecte(nav)).toBe(false);
		expect(await connecte(u)).toBe(true);
	});
	it("un compte désactivé reste fermé", async () => {
		const { qui } = await ancien();
		await env.DB.prepare("UPDATE utilisateurs SET desactive_le = 1 WHERE email = ?")
			.bind(qui.email.toLowerCase())
			.run();
		const nav = new Navigateur();
		await passer(nav, qui);
		await nav.envoyer("/compte/google/confirmer", { cle: await cle("motdepasse-1") });
		await nav.envoyer("/compte/google/sans-mot-de-passe");
		expect(await connecte(nav)).toBe(false);
		await env.DB.prepare("UPDATE utilisateurs SET google_id = ? WHERE email = ?")
			.bind(qui.sub, qui.email.toLowerCase())
			.run();
		await passer(nav, qui);
		expect(await connecte(nav)).toBe(false);
	});
});

describe("depuis « Mon compte »", () => {
	it("relie, puis retire Google", async () => {
		const u = await organisateur(),
			qui = moi();
		expect(await u.lire("/compte")).toContain("Relier mon compte Google");
		expect(vers(await passer(u, qui))).toBe("/compte");
		expect(await compte(u.email)).toMatchObject({ google_id: qui.sub });
		expect(await u.lire("/compte")).toContain("Retirer Google");
		await u.envoyer("/compte/google/delier");
		expect(await compte(u.email)).toMatchObject({ google_id: null });
	});
	it("ne relie pas un Google déjà pris, ni le compte d'un autre", async () => {
		const a = await organisateur(),
			b = await organisateur(),
			qui = moi();
		await passer(a, qui);
		await passer(b, qui);
		expect(await b.lire("/compte")).toContain("ouvre déjà un autre compte");
		expect(await compte(b.email)).toMatchObject({ google_id: null });
	});
	it("garde Google quand c'est la seule entrée", async () => {
		const nav = new Navigateur(),
			qui = moi();
		await passer(nav, qui);
		await inscrire(nav);
		expect(await nav.lire("/compte")).not.toContain("Retirer Google");
		await nav.envoyer("/compte/google/delier");
		expect(await compte(qui.email)).toMatchObject({ google_id: qui.sub });
	});
});
