/** Inscription, connexion, sessions et mot de passe oublié. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context, MiddlewareHandler } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { envoiActif, envoyerCourriel } from "./courriel.ts";
import { FORMULE_DU_COMPTE } from "./offerts.tsx";
import { lireWhatsapp, sansAccents } from "./modele.ts";
import type { Utilisateur } from "./modele.ts";
import { texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { PageCompte, PageMonCompte } from "./vues/compte.tsx";

const JOUR = 86_400_000;
const COOKIE = "session";
/** L'appareil où un auxiliaire a ouvert son lien. Il n'a pas de mot de passe : son accès dure plus qu'une session. */
const COOKIE_APPAREIL = "auxiliaire";
export const DUREE_APPAREIL = 180 * JOUR;

const hex = (b: ArrayBuffer | Uint8Array) =>
	[...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const octets = (h: string) => new Uint8Array(h.match(/../g)!.map((x) => Number.parseInt(x, 16)));
export const empreinte = async (s: string) =>
	hex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));

/**
 * Le navigateur transforme le mot de passe en clé (public/js/compte.js, 600 000 tours de PBKDF2) et
 * n'envoie qu'elle. Le serveur en garde une empreinte salée : une fuite de la base ne permet pas de
 * se connecter, et chaque essai pour retrouver un mot de passe coûte les 600 000 tours.
 * Ainsi le serveur ne calcule presque rien : l'offre gratuite de Workers limite à 10 ms par requête.
 */
export const lireCle = (f: Formulaire) => {
	const cle = texte(f, "cle");
	return /^[0-9a-f]{64}$/.test(cle) ? cle : null;
};
export const SANS_CLE =
	"Le mot de passe n'a pas pu être protégé. Activez JavaScript, puis réessayez.";
async function hacher(cle: string): Promise<string> {
	const sel = hex(crypto.getRandomValues(new Uint8Array(16)));
	return `${sel}$${await empreinte(sel + cle)}`;
}
export async function verifier(cle: string, stocke: string): Promise<boolean> {
	const [sel, h] = stocke.split("$") as [string, string];
	return crypto.subtle.timingSafeEqual(octets(await empreinte(sel + cle)), octets(h));
}
// Comparé quand le compte n'existe pas : la durée de réponse ne trahit pas les adresses inscrites.
const LEURRE = `${"00".repeat(16)}$${"00".repeat(32)}`;

export const secret = () => hex(crypto.getRandomValues(new Uint8Array(32)));

export async function ouvrirSession(c: Context<Env>, id: number) {
	const s = secret();
	await env.DB.batch([
		env.DB.prepare("DELETE FROM sessions WHERE expire_le < ?").bind(Date.now()),
		env.DB.prepare("INSERT INTO sessions VALUES (?, ?, ?)").bind(
			await empreinte(s),
			id,
			Date.now() + 30 * JOUR,
		),
	]);
	poserCookie(c, COOKIE, s, 30 * JOUR);
}
export const poserCookie = (c: Context<Env>, nom: string, valeur: string, duree: number) =>
	setCookie(c, nom, valeur, {
		httpOnly: true,
		sameSite: "Lax",
		path: "/",
		maxAge: duree / 1000,
		secure: new URL(c.req.url).protocol === "https:",
	});

/** Donne son cookie à l'appareil d'un auxiliaire, ou prolonge celui qu'il a déjà. Rend son empreinte. */
export async function reconnaitreAppareil(c: Context<Env>): Promise<string> {
	const connu = getCookie(c, COOKIE_APPAREIL) ?? "",
		s = /^[0-9a-f]{64}$/.test(connu) ? connu : secret();
	poserCookie(c, COOKIE_APPAREIL, s, DUREE_APPAREIL);
	return empreinte(s);
}
export const oublierAppareil = (c: Context<Env>) => deleteCookie(c, COOKIE_APPAREIL, { path: "/" });

/** La session de ce navigateur, telle que la base la garde. */
export const empreinteSession = (c: Context<Env>) => empreinte(getCookie(c, COOKIE) ?? "");

export const chargerUtilisateur: MiddlewareHandler<Env> = async (c, next) => {
	const s = getCookie(c, COOKIE),
		a = getCookie(c, COOKIE_APPAREIL);
	c.set("appareil", a ? await empreinte(a) : null);
	c.set(
		"utilisateur",
		s
			? await env.DB.prepare(
					`SELECT u.id, email, prenom, telephone, formule, admin, (SELECT COUNT(*) FROM evenements JOIN alertes ON evenement_id = evenements.id
						WHERE evenements.utilisateur_id = u.id AND le > alertes_vues) nouvelles
						FROM sessions s JOIN utilisateurs u ON u.id = utilisateur_id WHERE empreinte = ? AND expire_le > ? AND desactive_le IS NULL`,
				)
					.bind(await empreinte(s), Date.now())
					.first<Utilisateur>()
			: null,
	);
	await next();
};

const exiger =
	(admis: (c: Context<Env>) => boolean): MiddlewareHandler<Env> =>
	async (c, next) => {
		if (!admis(c)) {
			const { pathname, search } = new URL(c.req.url),
				page = c.var.appareil ? "inscription" : "connexion"; // un auxiliaire n'a souvent pas de compte
			return c.redirect(`/compte/${page}?suite=${encodeURIComponent(pathname + search)}`);
		}
		await next();
		c.res.headers.set("Cache-Control", "private, no-store");
	};
export const exigerCompte = exiger((c) => !!c.var.utilisateur);
/** Laisse aussi passer un auxiliaire sans compte : c'est la lecture du carton qui vérifie qu'on le lui a confié. */
export const exigerAcces = exiger((c) => !!c.var.utilisateur || !!c.var.appareil);

/** À placer après exigerCompte. Pour tout autre compte, l'administration n'existe pas. */
export const exigerAdmin: MiddlewareHandler<Env> = async (c, next) =>
	c.var.utilisateur!.admin ? next() : c.notFound();

/** Ouvre ou ferme un compte. Fermé, il est déconnecté partout ; ses cartons et ses données restent. Jamais l'administrateur. */
export async function ouvrirAcces(id: number, oui: boolean): Promise<string | null> {
	const [r] = await env.DB.batch([
		env.DB.prepare(
			"UPDATE utilisateurs SET desactive_le = ? WHERE id = ? AND admin = 0 RETURNING prenom",
		).bind(oui ? null : Date.now(), id),
		env.DB.prepare(
			"DELETE FROM sessions WHERE utilisateur_id = (SELECT id FROM utilisateurs WHERE id = ? AND desactive_le IS NOT NULL)",
		).bind(id),
	]);
	return (r.results[0] as { prenom: string } | undefined)?.prenom ?? null;
}

export const adresseIp = (c: Context<Env>) => c.req.header("CF-Connecting-IP") ?? "local";
/** 20 envois par minute, pour la connexion et l'inscription, depuis une même adresse IP. */
export const tropDEssais = async (c: Context<Env>) =>
	!(await env.LIMITE.limit({ key: `compte:${adresseIp(c)}` })).success;
/** 20 images par minute pour un compte ou un appareil. */
export const tropDEnvois = async (c: Context<Env>) =>
	!(await env.LIMITE.limit({ key: `envoi:${c.var.utilisateur?.id ?? c.var.appareil}` })).success;
/** 20 photos par minute pour des visiteurs sans compte, depuis une même adresse IP. */
export const tropDeVisites = async (c: Context<Env>) =>
	!(await env.LIMITE.limit({ key: `visite:${adresseIp(c)}` })).success;
/** Un invité a sa propre limite : beaucoup partagent l'adresse IP de leur opérateur mobile. */
export const tropDeReponses = async (c: Context<Env>, code: string, jeton: string | undefined) =>
	!(
		await env.LIMITE.limit({
			key: jeton ? `invite:${jeton}` : `inscription:${code}:${adresseIp(c)}`,
		})
	).success;

export const TROP = "Trop d'essais. Patientez une minute.";
/** La page à ouvrir une fois connecté, si c'est bien une page du site. */
export const lireSuite = (c: Context<Env>) => {
	const s = c.req.query("suite");
	return s && /^\/[a-z0-9]/i.test(s) ? s : undefined;
};
/** En développement, le lien s'écrit dans la console. */
const lienPossible = () => import.meta.env.DEV || envoiActif();

/** Ce qui retrouve un client dans l'administration. */
export const chercheClient = (prenom: string, email: string, telephone: string) =>
	sansAccents(`${prenom} ${email} ${telephone.replaceAll(/\D/g, "")}`).trim();

export const SANS_PRENOM = "Indiquez votre prénom.",
	MAUVAIS_NUMERO =
		"Ce numéro n'est pas valable. Au Cameroun, il a 9 chiffres ; ailleurs, commencez par + et l'indicatif.";
export const prenomValable = (p: string) => p !== "" && p.length <= 60;

/** Change le prénom ou le numéro WhatsApp d'un client. Refuse un numéro qui ne peut pas être juste ; vide l'efface. */
export async function noterClient(
	id: number,
	change: { prenom?: string | undefined; telephone?: string | undefined },
): Promise<boolean> {
	const telephone = change.telephone ? lireWhatsapp(change.telephone) : change.telephone;
	const u = await env.DB.prepare("SELECT prenom, email, telephone FROM utilisateurs WHERE id = ?")
		.bind(id)
		.first<{ prenom: string; email: string; telephone: string }>();
	if (!u || telephone === null) {
		return false;
	}
	const prenom = change.prenom ?? u.prenom,
		numero = telephone ?? u.telephone;
	await env.DB.prepare(
		"UPDATE utilisateurs SET prenom = ?, telephone = ?, cherche = ? WHERE id = ?",
	)
		.bind(prenom, numero, chercheClient(prenom, u.email, numero), id)
		.run();
	return true;
}

export const comptes = new Hono<Env>();

comptes.get("/inscription", (c) =>
	c.var.utilisateur
		? c.redirect(lireSuite(c) ?? "/evenements")
		: afficher(c, <PageCompte page="inscription" suite={lireSuite(c)} />),
);
comptes.post("/inscription", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire;
	const prenom = texte(f, "prenom"),
		email = texte(f, "email").toLowerCase(),
		telephone = texte(f, "telephone"),
		whatsapp = lireWhatsapp(telephone),
		cle = lireCle(f);
	const erreurs: Erreurs = {};
	if (!prenomValable(prenom)) {
		erreurs["prenom"] = SANS_PRENOM;
	}
	if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200) {
		erreurs["email"] = "Cette adresse n'est pas valide.";
	}
	if (!whatsapp) {
		erreurs["telephone"] = telephone ? MAUVAIS_NUMERO : "Indiquez votre numéro WhatsApp.";
	}
	if (!cle) {
		erreurs["mdp"] = SANS_CLE;
	}
	if (await tropDEssais(c)) {
		erreurs["mdp"] = TROP;
	}
	if (cle && whatsapp && !Object.keys(erreurs).length) {
		const r = await env.DB.prepare(
			`INSERT INTO utilisateurs (email, prenom, mot_de_passe, cree_le, telephone, cherche, formule) VALUES (?, ?, ?, ?, ?, ?, ${FORMULE_DU_COMPTE}) ON CONFLICT (email) DO NOTHING RETURNING id`,
		)
			.bind(
				email,
				prenom,
				await hacher(cle),
				Date.now(),
				whatsapp,
				chercheClient(prenom, email, whatsapp),
			)
			.first<{ id: number }>();
		if (r) {
			await ouvrirSession(c, r.id);
			return c.redirect(lireSuite(c) ?? "/evenements/nouveau", 303);
		}
		erreurs["email"] = "Un compte existe déjà avec cette adresse. Connectez-vous.";
	}
	return afficher(
		c,
		<PageCompte
			page="inscription"
			valeurs={{ prenom, email, telephone }}
			erreurs={erreurs}
			suite={lireSuite(c)}
		/>,
		422,
	);
});

const lireAcces = async (id: number) =>
	(await env.DB.prepare(
		"SELECT google_id IS NOT NULL relie, mot_de_passe <> '' mdp FROM utilisateurs WHERE id = ?",
	)
		.bind(id)
		.first<{ relie: number; mdp: number }>())!;
comptes.get("/", exigerCompte, async (c) => {
	const u = c.var.utilisateur!;
	return afficher(c, <PageMonCompte u={u} acces={await lireAcces(u.id)} />);
});
/** Toute la fiche, ou le numéro seul quand « Mes cartons » le demande. */
comptes.post("/", exigerCompte, async (c) => {
	const f = (await c.req.parseBody()) as Formulaire,
		u = c.var.utilisateur!,
		fiche = f["prenom"] !== undefined,
		prenom = fiche ? texte(f, "prenom") : u.prenom,
		telephone = texte(f, "telephone");
	const erreurs: Erreurs = {};
	if (!prenomValable(prenom)) {
		erreurs["prenom"] = SANS_PRENOM;
	}
	if (!lireWhatsapp(telephone)) {
		erreurs["telephone"] = MAUVAIS_NUMERO;
	}
	if (Object.keys(erreurs).length || !(await noterClient(u.id, { prenom, telephone }))) {
		return afficher(
			c,
			<PageMonCompte
				u={{ ...u, prenom, telephone }}
				erreurs={erreurs}
				acces={await lireAcces(u.id)}
			/>,
			422,
		);
	}
	message(c, fiche ? "Compte mis à jour." : "Merci, votre numéro est enregistré.");
	return c.redirect(fiche ? "/compte" : "/evenements", 303);
});

comptes.get("/connexion", (c) =>
	c.var.utilisateur
		? c.redirect(lireSuite(c) ?? "/evenements")
		: afficher(c, <PageCompte page="connexion" suite={lireSuite(c)} />),
);
comptes.post("/connexion", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire;
	const email = texte(f, "email").toLowerCase(),
		cle = lireCle(f);
	const refus = (m: string) =>
		afficher(
			c,
			<PageCompte page="connexion" valeurs={{ email }} erreurs={{ mdp: m }} suite={lireSuite(c)} />,
			422,
		);
	if (await tropDEssais(c)) {
		return refus(TROP);
	}
	if (!cle) {
		return refus(SANS_CLE);
	}
	const u = await env.DB.prepare(
		"SELECT id, mot_de_passe, desactive_le FROM utilisateurs WHERE email = ?",
	)
		.bind(email)
		.first<{ id: number; mot_de_passe: string; desactive_le: number | null }>();
	const bon = await verifier(cle, u?.mot_de_passe || LEURRE);
	// Un compte ouvert avec Google n'a pas de mot de passe.
	if (!u?.mot_de_passe || !bon) {
		return refus("Adresse ou mot de passe incorrect.");
	}
	if (u.desactive_le) {
		return refus("Ce compte est désactivé. Écrivez-nous sur WhatsApp pour le retrouver.");
	}
	await ouvrirSession(c, u.id);
	return c.redirect(lireSuite(c) ?? "/evenements", 303);
});

comptes.post("/deconnexion", async (c) => {
	const s = getCookie(c, COOKIE),
		{ appareil } = c.var;
	await env.DB.batch([
		env.DB.prepare("DELETE FROM sessions WHERE empreinte = ?").bind(s ? await empreinte(s) : ""),
		env.DB.prepare("DELETE FROM appareils WHERE empreinte = ?").bind(appareil ?? ""),
	]);
	deleteCookie(c, COOKIE, { path: "/" });
	if (appareil) {
		oublierAppareil(c);
		message(c, "À bientôt. Pour retrouver le carton confié, rouvrez votre lien d'auxiliaire.");
	}
	return c.redirect("/", 303);
});

comptes.get("/oubli", (c) => afficher(c, <PageCompte page="oubli" actif={lienPossible()} />));
comptes.post("/oubli", async (c) => {
	const email = texte((await c.req.parseBody()) as Formulaire, "email").toLowerCase();
	if (!lienPossible()) {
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

const envoyerLien = (email: string, lien: string) =>
	envoyerCourriel(
		email,
		"Votre nouveau mot de passe",
		`Bonjour,\n\nPour choisir un nouveau mot de passe ${env.NOM_SITE}, ouvrez ce lien (valable une heure) :\n\n${lien}\n\nSi vous n'avez rien demandé, ignorez ce message : votre mot de passe reste inchangé.`,
	);

/** Adresse du compte visé par un lien de réinitialisation encore valable. */
const compteDuLien = async (c: Context<Env>) =>
	env.DB.prepare(
		"SELECT email FROM reinitialisations JOIN utilisateurs u ON u.id = utilisateur_id WHERE empreinte = ? AND expire_le > ?",
	)
		.bind(await empreinte(c.req.param("jeton") ?? ""), Date.now())
		.first<string>("email");

comptes.get("/oubli/:jeton", async (c) => {
	const email = await compteDuLien(c);
	return email
		? afficher(c, <PageCompte page="nouveau" valeurs={{ email }} />)
		: afficher(c, <PageCompte page="perime" />, 410);
});
comptes.post("/oubli/:jeton", async (c) => {
	const cle = lireCle((await c.req.parseBody()) as Formulaire);
	if (!cle) {
		const email = await compteDuLien(c);
		return email
			? afficher(
					c,
					<PageCompte page="nouveau" valeurs={{ email }} erreurs={{ mdp: SANS_CLE }} />,
					422,
				)
			: afficher(c, <PageCompte page="perime" />, 410);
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
			await hacher(cle),
			r.utilisateur_id,
		),
		env.DB.prepare("DELETE FROM sessions WHERE utilisateur_id = ?").bind(r.utilisateur_id),
	]);
	await ouvrirSession(c, r.utilisateur_id);
	message(c, "Mot de passe modifié.");
	return c.redirect("/evenements", 303);
});
