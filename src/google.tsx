/** Connexion et inscription avec un compte Google. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import {
	chercheClient,
	empreinte,
	exigerCompte,
	lireCle,
	lireSuite,
	MAUVAIS_NUMERO,
	ouvrirSession,
	poserCookie,
	prenomValable,
	SANS_CLE,
	SANS_PRENOM,
	secret,
	TROP,
	tropDEssais,
	verifier,
} from "./comptes.tsx";
import { adresseGoogle, googleActif, lireIdentite } from "./identite-google.ts";
import type { Identite } from "./identite-google.ts";
import { lireWhatsapp } from "./modele.ts";
import { FORMULE_DU_COMPTE } from "./offerts.tsx";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { PageSuiteGoogle } from "./vues/google.tsx";

const DUREE = 15 * 60_000;
/** Ce navigateur est parti chez Google : seul lui peut en revenir. */
const DEPART = "google";
/** Ce navigateur est reconnu par Google, et doit encore compléter ou confirmer. */
const ATTENTE = "google_suite";
interface Depart {
	etat: string;
	nonce: string;
	preuve: string;
	suite: string;
	/** Le compte ouvert à relier, ou 0 pour se connecter. */
	relier: number;
}
type Attente = Omit<Identite, "sure"> & { sure: number; suite: string };

const FERME = "Ce compte est désactivé. Écrivez-nous sur WhatsApp pour le retrouver.";
/** suite : la page à ouvrir une fois connecté. Elle n'est pas perdue quand on change d'avis chez Google. */
function refuser(c: Context<Env>, pourquoi: string, suite = "") {
	message(c, pourquoi, true);
	const connexion = `/compte/connexion${suite && `?suite=${encodeURIComponent(suite)}`}`;
	return c.redirect(c.var.utilisateur ? "/compte" : connexion, 303);
}

export const google = new Hono<Env>();
google.use(async (c, next) => {
	if (!googleActif()) {
		return c.notFound();
	}
	await next();
	c.res.headers.set("Cache-Control", "private, no-store");
});

google.get("/", async (c) => {
	const d: Depart = {
		etat: secret(),
		nonce: secret(),
		preuve: secret(),
		suite: lireSuite(c) ?? "",
		relier: c.var.utilisateur?.id ?? 0,
	};
	poserCookie(c, DEPART, JSON.stringify(d), DUREE);
	return c.redirect(await adresseGoogle(new URL(c.req.url).origin, d));
});

function lireDepart(c: Context<Env>): Depart | null {
	try {
		return JSON.parse(getCookie(c, DEPART) ?? "null") as Depart | null;
	} catch {
		return null;
	}
}

google.get("/retour", async (c) => {
	const d = lireDepart(c),
		{ code, state, error } = c.req.query();
	deleteCookie(c, DEPART, { path: "/" });
	if (!d?.etat || state !== d.etat) {
		return refuser(c, "La connexion avec Google a expiré. Réessayez.", d?.suite);
	}
	if (error || !code) {
		return refuser(c, "La connexion avec Google a été annulée.", d.suite);
	}
	if (await tropDEssais(c)) {
		return refuser(c, TROP, d.suite);
	}
	const x = await lireIdentite(new URL(c.req.url).origin, code, d);
	if (!x) {
		return refuser(c, "Google n'a pas pu confirmer votre compte. Réessayez.", d.suite);
	}
	if (d.relier) {
		return relier(c, d.relier, x);
	}
	const connu = await env.DB.prepare(
		"SELECT id, desactive_le FROM utilisateurs WHERE google_id = ?",
	)
		.bind(x.google_id)
		.first<{ id: number; desactive_le: number | null }>();
	if (connu) {
		if (connu.desactive_le) {
			return refuser(c, FERME, d.suite);
		}
		await ouvrirSession(c, connu.id);
		return c.redirect(d.suite || "/evenements", 303);
	}
	const s = secret();
	await env.DB.batch([
		env.DB.prepare("DELETE FROM google_attentes WHERE expire_le < ?").bind(Date.now()),
		env.DB.prepare("INSERT INTO google_attentes VALUES (?, ?, ?, ?, ?, ?, ?)").bind(
			await empreinte(s),
			x.google_id,
			x.email,
			x.prenom,
			x.sure ? 1 : 0,
			d.suite,
			Date.now() + DUREE,
		),
	]);
	poserCookie(c, ATTENTE, s, DUREE);
	return c.redirect("/compte/google/suite", 303);
});

/** Depuis « Mon compte » : la personne est déjà connectée, son adresse Google peut être différente. */
async function relier(c: Context<Env>, id: number, x: Identite) {
	if (c.var.utilisateur?.id !== id) {
		return refuser(c, "La connexion avec Google a expiré. Réessayez.");
	}
	const r = await env.DB.prepare(
		"UPDATE OR IGNORE utilisateurs SET google_id = ? WHERE id = ? RETURNING id",
	)
		.bind(x.google_id, id)
		.first();
	if (!r) {
		return refuser(c, "Ce compte Google ouvre déjà un autre compte.");
	}
	message(c, "Compte Google relié. Il ouvre maintenant votre compte.");
	return c.redirect("/compte", 303);
}

google.post("/delier", exigerCompte, async (c) => {
	const r = await env.DB.prepare(
		"UPDATE utilisateurs SET google_id = NULL WHERE id = ? AND mot_de_passe <> '' RETURNING id",
	)
		.bind(c.var.utilisateur!.id)
		.first();
	if (r) {
		message(c, "Compte Google retiré. Votre mot de passe ouvre toujours votre compte.");
	} else {
		message(c, "Google est votre seule façon de vous connecter.", true);
	}
	return c.redirect("/compte", 303);
});

const lireAttente = async (c: Context<Env>) =>
	env.DB.prepare(
		"SELECT google_id, email, prenom, sure, suite FROM google_attentes WHERE empreinte = ? AND expire_le > ?",
	)
		.bind(await empreinte(getCookie(c, ATTENTE) ?? ""), Date.now())
		.first<Attente>();
/** Le compte qui a déjà cette adresse. Il peut avoir été ouvert par quelqu'un d'autre : rien ne l'a vérifié. */
const compteDe = (email: string) =>
	env.DB.prepare("SELECT id, mot_de_passe, desactive_le FROM utilisateurs WHERE email = ?")
		.bind(email)
		.first<{ id: number; mot_de_passe: string; desactive_le: number | null }>();

async function finir(c: Context<Env>, id: number, suite: string) {
	await env.DB.prepare("DELETE FROM google_attentes WHERE empreinte = ?")
		.bind(await empreinte(getCookie(c, ATTENTE) ?? ""))
		.run();
	deleteCookie(c, ATTENTE, { path: "/" });
	await ouvrirSession(c, id);
	return c.redirect(suite, 303);
}

google.get("/suite", async (c) => {
	const a = await lireAttente(c);
	return a
		? afficher(
				c,
				<PageSuiteGoogle
					email={a.email}
					prenom={a.prenom}
					connu={!!(await compteDe(a.email))}
					sure={!!a.sure}
				/>,
			)
		: refuser(c, "La connexion avec Google a expiré. Réessayez.");
});

/** Première visite : il ne manque que le numéro WhatsApp. */
google.post("/suite", async (c) => {
	const a = await lireAttente(c);
	if (!a) {
		return refuser(c, "La connexion avec Google a expiré. Réessayez.");
	}
	const f = (await c.req.parseBody()) as Formulaire,
		prenom = texte(f, "prenom"),
		telephone = texte(f, "telephone"),
		whatsapp = lireWhatsapp(telephone),
		erreurs: Erreurs = {};
	if (!prenomValable(prenom)) {
		erreurs["prenom"] = SANS_PRENOM;
	}
	if (!whatsapp) {
		erreurs["telephone"] = telephone ? MAUVAIS_NUMERO : "Indiquez votre numéro WhatsApp.";
	}
	if (await tropDEssais(c)) {
		erreurs["telephone"] = TROP;
	}
	if (!whatsapp || Object.keys(erreurs).length) {
		return afficher(
			c,
			<PageSuiteGoogle email={a.email} prenom={prenom} telephone={telephone} erreurs={erreurs} />,
			422,
		);
	}
	const r = await env.DB.prepare(
		`INSERT INTO utilisateurs (email, prenom, mot_de_passe, cree_le, telephone, cherche, google_id, formule) VALUES (?, ?, '', ?, ?, ?, ?, ${FORMULE_DU_COMPTE}) ON CONFLICT DO NOTHING RETURNING id`,
	)
		.bind(
			a.email,
			prenom,
			Date.now(),
			whatsapp,
			chercheClient(prenom, a.email, whatsapp),
			a.google_id,
		)
		.first<{ id: number }>();
	// Entre-temps, l'adresse a pu servir à ouvrir un compte : la page demande alors son mot de passe.
	return r
		? finir(c, r.id, a.suite || "/evenements/nouveau")
		: c.redirect("/compte/google/suite", 303);
});

/** L'adresse a déjà un compte : son mot de passe, une seule fois, prouve que c'est bien la même personne. */
google.post("/confirmer", async (c) => {
	const a = await lireAttente(c),
		u = a && (await compteDe(a.email));
	if (!a || !u) {
		return refuser(c, "La connexion avec Google a expiré. Réessayez.");
	}
	const cle = lireCle((await c.req.parseBody()) as Formulaire),
		erreur = (await tropDEssais(c))
			? TROP
			: !cle
				? SANS_CLE
				: !u.mot_de_passe || !(await verifier(cle, u.mot_de_passe))
					? "Mot de passe incorrect."
					: "";
	if (erreur) {
		return afficher(
			c,
			<PageSuiteGoogle email={a.email} connu sure={!!a.sure} erreurs={{ mdp: erreur }} />,
			422,
		);
	}
	if (u.desactive_le) {
		return refuser(c, FERME);
	}
	const r = await env.DB.prepare(
		"UPDATE OR IGNORE utilisateurs SET google_id = ? WHERE id = ? RETURNING id",
	)
		.bind(a.google_id, u.id)
		.first();
	return r
		? finir(c, u.id, a.suite || "/evenements")
		: refuser(c, "Ce compte Google ouvre déjà un autre compte.");
});

/**
 * Mot de passe oublié : Google prouve que l'adresse est à cette personne, comme le ferait un lien par e-mail.
 * L'ancien mot de passe et les sessions ouvertes ne valent plus rien : ils pouvaient être à quelqu'un d'autre.
 */
google.post("/sans-mot-de-passe", async (c) => {
	const a = await lireAttente(c),
		u = a?.sure ? await compteDe(a.email) : null;
	if (!a || !u) {
		return refuser(c, "La connexion avec Google a expiré. Réessayez.");
	}
	if (await tropDEssais(c)) {
		return refuser(c, TROP);
	}
	if (u.desactive_le) {
		return refuser(c, FERME);
	}
	const [r] = await env.DB.batch([
		env.DB.prepare(
			"UPDATE OR IGNORE utilisateurs SET google_id = ?, mot_de_passe = '' WHERE id = ? RETURNING id",
		).bind(a.google_id, u.id),
		env.DB.prepare(
			"DELETE FROM sessions WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE id = ? AND google_id = ?)",
		).bind(u.id, a.google_id),
	]);
	if (!r.results.length) {
		return refuser(c, "Ce compte Google ouvre déjà un autre compte.");
	}
	message(c, "Votre compte s'ouvre maintenant avec Google. L'ancien mot de passe ne sert plus.");
	return finir(c, u.id, a.suite || "/evenements");
});
