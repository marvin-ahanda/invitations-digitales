/** Inscription, connexion, sessions et mot de passe oublié. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { Utilisateur } from "./modele.ts";
import { texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { PageCompte } from "./vues/compte.tsx";

const JOUR = 86_400_000;
const COOKIE = "session";
const ITERATIONS = 100_000; // maximum accepté par Workers

const hex = (b: ArrayBuffer | Uint8Array) =>
	[...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const octets = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => Number.parseInt(x, 16)));
const empreinte = async (s: string) =>
	hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

async function deriver(mdp: string, sel: Uint8Array<ArrayBuffer>, iterations: number) {
	const cle = await crypto.subtle.importKey("raw", new TextEncoder().encode(mdp), "PBKDF2", false, [
		"deriveBits",
	]);
	return new Uint8Array(
		await crypto.subtle.deriveBits(
			{ name: "PBKDF2", hash: "SHA-256", salt: sel, iterations },
			cle,
			256,
		),
	);
}
export async function hacher(mdp: string): Promise<string> {
	const sel = crypto.getRandomValues(new Uint8Array(16));
	return `${ITERATIONS}$${hex(sel)}$${hex(await deriver(mdp, sel, ITERATIONS))}`;
}
async function verifier(mdp: string, stocke: string): Promise<boolean> {
	const [n, sel, h] = stocke.split("$") as [string, string, string];
	return crypto.subtle.timingSafeEqual(await deriver(mdp, octets(sel), Number(n)), octets(h));
}
// Comparé quand le compte n'existe pas : la durée de réponse ne trahit pas les adresses inscrites.
const LEURRE = `${ITERATIONS}$${"00".repeat(16)}$${"00".repeat(32)}`;

const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));

async function ouvrirSession(c: Context<Env>, id: number) {
	const s = secret();
	await env.DB.batch([
		env.DB.prepare("DELETE FROM sessions WHERE expire_le < ?").bind(Date.now()),
		env.DB.prepare("INSERT INTO sessions VALUES (?, ?, ?)").bind(
			await empreinte(s),
			id,
			Date.now() + 30 * JOUR,
		),
	]);
	setCookie(c, COOKIE, s, {
		httpOnly: true,
		sameSite: "Lax",
		path: "/",
		maxAge: 30 * 86_400,
		secure: new URL(c.req.url).protocol === "https:",
	});
}

export const chargerUtilisateur: MiddlewareHandler<Env> = async (c, next) => {
	const s = getCookie(c, COOKIE);
	c.set(
		"utilisateur",
		s
			? await env.DB.prepare(
					"SELECT u.id, email, prenom, formule FROM sessions s JOIN utilisateurs u ON u.id = utilisateur_id WHERE empreinte = ? AND expire_le > ?",
				)
					.bind(await empreinte(s), Date.now())
					.first<Utilisateur>()
			: null,
	);
	await next();
};

export const exigerCompte: MiddlewareHandler<Env> = async (c, next) => {
	if (!c.var.utilisateur) {
		return c.redirect(`/compte/connexion?suite=${encodeURIComponent(new URL(c.req.url).pathname)}`);
	}
	await next();
	c.header("Cache-Control", "private, no-store");
};

const adresseIp = (c: Context<Env>) => c.req.header("CF-Connecting-IP") ?? "local";
/** 20 envois par minute, pour la connexion et l'inscription, depuis une même adresse IP. */
const tropDEssais = async (c: Context<Env>) =>
	!(await env.LIMITE.limit({ key: `compte:${adresseIp(c)}` })).success;
/** Un invité a sa propre limite : beaucoup partagent l'adresse IP de leur opérateur mobile. */
export const tropDeReponses = async (c: Context<Env>, code: string, jeton: string | undefined) =>
	!(
		await env.LIMITE.limit({
			key: jeton ? `invite:${jeton}` : `inscription:${code}:${adresseIp(c)}`,
		})
	).success;

const TROP = "Trop d'essais. Patientez une minute.";
const suiteSure = (s: string | undefined) => (s && /^\/[a-z0-9]/i.test(s) ? s : "/evenements");
const cleResend = () => (env as unknown as { RESEND_CLE?: string }).RESEND_CLE;
const envoiActif = () => import.meta.env.DEV || !!(cleResend() && env.EXPEDITEUR);

export const comptes = new Hono<Env>();

comptes.get("/inscription", (c) =>
	c.var.utilisateur ? c.redirect("/evenements") : afficher(c, <PageCompte page="inscription" />),
);
comptes.post("/inscription", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire;
	const prenom = texte(f, "prenom"),
		email = texte(f, "email").toLowerCase(),
		mdp = String(f["mdp"] ?? "");
	const erreurs: Erreurs = {};
	if (!prenom || prenom.length > 60) {
		erreurs["prenom"] = "Indiquez votre prénom.";
	}
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
		erreurs["email"] = "Cette adresse n'est pas valide.";
	}
	if (mdp.length < 8 || mdp.length > 200) {
		erreurs["mdp"] = "8 caractères au moins.";
	} else if (/^\d+$/.test(mdp)) {
		erreurs["mdp"] = "Ajoutez des lettres : uniquement des chiffres, c'est trop facile à deviner.";
	}
	if (await tropDEssais(c)) {
		erreurs["mdp"] = TROP;
	}
	if (!Object.keys(erreurs).length) {
		const r = await env.DB.prepare(
			"INSERT INTO utilisateurs (email, prenom, mot_de_passe, cree_le) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING RETURNING id",
		)
			.bind(email, prenom, await hacher(mdp), Date.now())
			.first<{ id: number }>();
		if (r) {
			await ouvrirSession(c, r.id);
			return c.redirect("/evenements/nouveau", 303);
		}
		erreurs["email"] = "Un compte existe déjà avec cette adresse. Connectez-vous.";
	}
	return afficher(
		c,
		<PageCompte page="inscription" valeurs={{ prenom, email }} erreurs={erreurs} />,
		422,
	);
});

comptes.get("/connexion", (c) =>
	c.var.utilisateur
		? c.redirect(suiteSure(c.req.query("suite")))
		: afficher(c, <PageCompte page="connexion" />),
);
comptes.post("/connexion", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire;
	const email = texte(f, "email").toLowerCase();
	const refus = (m: string) =>
		afficher(c, <PageCompte page="connexion" valeurs={{ email }} erreurs={{ mdp: m }} />, 422);
	if (await tropDEssais(c)) {
		return refus(TROP);
	}
	const u = await env.DB.prepare("SELECT id, mot_de_passe FROM utilisateurs WHERE email = ?")
		.bind(email)
		.first<{ id: number; mot_de_passe: string }>();
	const bon = await verifier(String(f["mdp"] ?? "").slice(0, 200), u?.mot_de_passe ?? LEURRE);
	if (!u || !bon) {
		return refus("Adresse ou mot de passe incorrect.");
	}
	await ouvrirSession(c, u.id);
	return c.redirect(suiteSure(c.req.query("suite")), 303);
});

comptes.post("/deconnexion", async (c) => {
	const s = getCookie(c, COOKIE);
	if (s) {
		await env.DB.prepare("DELETE FROM sessions WHERE empreinte = ?")
			.bind(await empreinte(s))
			.run();
	}
	deleteCookie(c, COOKIE, { path: "/" });
	return c.redirect("/", 303);
});

comptes.get("/oubli", (c) => afficher(c, <PageCompte page="oubli" actif={envoiActif()} />));
comptes.post("/oubli", async (c) => {
	const email = texte((await c.req.parseBody()) as Formulaire, "email").toLowerCase();
	if (!envoiActif()) {
		return c.redirect("/compte/oubli", 303);
	}
	if (await tropDEssais(c)) {
		return afficher(c, <PageCompte page="oubli" actif erreurs={{ email: TROP }} />, 429);
	}
	const u = await env.DB.prepare("SELECT id FROM utilisateurs WHERE email = ?")
		.bind(email)
		.first<{ id: number }>();
	if (u) {
		const s = secret();
		await env.DB.batch([
			env.DB.prepare(
				"DELETE FROM reinitialisations WHERE utilisateur_id = ? OR expire_le < ?",
			).bind(u.id, Date.now()),
			env.DB.prepare("INSERT INTO reinitialisations VALUES (?, ?, ?)").bind(
				await empreinte(s),
				u.id,
				Date.now() + JOUR / 24,
			),
		]);
		const lien = new URL(`/compte/oubli/${s}`, c.req.url).href;
		if (import.meta.env.DEV) {
			console.log("Lien de réinitialisation :", lien);
		}
		// Après la réponse : sa durée ne dit pas si le compte existe.
		else {
			c.executionCtx.waitUntil(envoyerLien(email, lien));
		}
	}
	return afficher(c, <PageCompte page="envoye" />);
});

async function envoyerLien(email: string, lien: string) {
	const r = await fetch("https://api.resend.com/emails", {
		method: "POST",
		headers: { Authorization: `Bearer ${cleResend()}`, "Content-Type": "application/json" },
		body: JSON.stringify({
			from: env.EXPEDITEUR,
			to: [email],
			subject: "Votre nouveau mot de passe",
			text: `Bonjour,\n\nPour choisir un nouveau mot de passe ${env.NOM_SITE}, ouvrez ce lien (valable une heure) :\n\n${lien}\n\nSi vous n'avez rien demandé, ignorez ce message : votre mot de passe reste inchangé.`,
		}),
	});
	if (!r.ok) {
		console.error("Envoi de l'e-mail refusé par Resend :", r.status, await r.text());
	}
}

comptes.get("/oubli/:jeton", async (c) => {
	const ok = await env.DB.prepare(
		"SELECT 1 FROM reinitialisations WHERE empreinte = ? AND expire_le > ?",
	)
		.bind(await empreinte(c.req.param("jeton")), Date.now())
		.first();
	return afficher(c, <PageCompte page={ok ? "nouveau" : "perime"} />, ok ? 200 : 410);
});
comptes.post("/oubli/:jeton", async (c) => {
	const mdp = String((await c.req.parseBody())["mdp"] ?? "");
	if (mdp.length < 8 || mdp.length > 200 || /^\d+$/.test(mdp)) {
		return afficher(
			c,
			<PageCompte
				page="nouveau"
				erreurs={{ mdp: "8 caractères au moins, pas uniquement des chiffres." }}
			/>,
			422,
		);
	}
	const r = await env.DB.prepare(
		"DELETE FROM reinitialisations WHERE empreinte = ? AND expire_le > ? RETURNING utilisateur_id",
	)
		.bind(await empreinte(c.req.param("jeton")), Date.now())
		.first<{ utilisateur_id: number }>();
	if (!r) {
		return afficher(c, <PageCompte page="perime" />, 410);
	}
	await env.DB.batch([
		env.DB.prepare("UPDATE utilisateurs SET mot_de_passe = ? WHERE id = ?").bind(
			await hacher(mdp),
			r.utilisateur_id,
		),
		env.DB.prepare("DELETE FROM sessions WHERE utilisateur_id = ?").bind(r.utilisateur_id),
	]);
	await ouvrirSession(c, r.utilisateur_id);
	message(c, "Mot de passe modifié.");
	return c.redirect("/evenements", 303);
});
