/**
 * OAuth 2.1 pour les assistants : ils demandent l'accès, l'administrateur l'accorde sur le site, ils reçoivent un jeton
 * d'une heure et de quoi le renouveler. Applications publiques et PKCE (S256) seulement : il n'y a aucun secret à partager.
 * Seules les empreintes des jetons sont gardées.
 */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { adresseIp, empreinte, exigerCompte, secret } from "./comptes.tsx";
import { jeton } from "./modele.ts";
import { lireReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { PageAccord, PageRefus } from "./vues/assistants.tsx";

const HEURE = 3_600_000,
	JOUR = 24 * HEURE;
const DUREE_CODE = 5 * 60_000,
	DUREE_ACCES = HEURE,
	DUREE_SUITE = 60 * JOUR,
	/** Un renouvellement dont la réponse s'est perdue peut être refait pendant ce temps. */
	REPRISE = 60_000;
const PORTEE = "administration";

/**
 * Les adresses où un code peut être renvoyé. Sans cette liste, n'importe qui pourrait se présenter sous le nom de Claude
 * et faire renvoyer l'accès chez lui. D'autres s'ajoutent depuis Administration > Assistants IA.
 */
const HOTES = new Map([
	["claude.ai", "Claude"],
	["claude.com", "Claude"],
	["grok.com", "Grok"],
	["www.grok.com", "Grok"],
	// L'application Grok passe par ce service pour ses connecteurs.
	["www.cursor.com", "Grok"],
]);
const LOCAUX = new Set(["localhost", "127.0.0.1", "[::1]"]);
/** L'application derrière une adresse de retour, ou rien si cette adresse n'est pas permise. */
export function fournisseurDe(retour: string, autres: Array<string>): string | null {
	const u = URL.canParse(retour) ? new URL(retour) : null;
	if (!u || u.hash || u.username || u.password) {
		return null;
	}
	if (u.protocol === "http:" && LOCAUX.has(u.hostname)) {
		return "Cet ordinateur";
	}
	if (u.protocol !== "https:" || u.port) {
		return null;
	}
	return HOTES.get(u.hostname) ?? (autres.includes(u.hostname) ? u.hostname : null);
}
const autresHotes = async () => (await lireReglages()).mcp_hotes.split("\n").filter(Boolean);
/** La même adresse. Sur un ordinateur, le port change à chaque fois. */
function memeRetour(a: string, b: string): boolean {
	const [x, y] = [new URL(a), new URL(b)];
	if (x.protocol === "http:") {
		x.port = "";
		y.port = "";
	}
	return x.href === y.href;
}

/** L'identifiant à saisir quand un assistant en demande un au lieu de s'enregistrer seul. */
export const CLIENT_FIXE = "carton";
interface Client {
	id: string;
	nom: string;
	/** Rien : toute adresse permise convient. */
	retours: Array<string> | null;
}
async function lireClient(id: string): Promise<Client | null> {
	if (id === CLIENT_FIXE) {
		return { id, nom: "", retours: null };
	}
	const c = await env.DB.prepare("SELECT id, nom, retours FROM mcp_clients WHERE id = ?")
		.bind(id)
		.first<{ id: string; nom: string; retours: string }>();
	return c && { ...c, retours: JSON.parse(c.retours) as Array<string> };
}

// ---------- Ce que les assistants appellent ----------

export const oauth = new Hono<Env>();
const origineDe = (c: Context<Env>) => new URL(c.req.url).origin;
export const adresseMcp = (origine: string) => `${origine}/mcp`;

const ressource = (c: Context<Env>) =>
	c.json({
		resource: adresseMcp(origineDe(c)),
		authorization_servers: [origineDe(c)],
		scopes_supported: [PORTEE],
		bearer_methods_supported: ["header"],
		resource_name: `${env.NOM_SITE}, administration`,
	});
oauth.get("/.well-known/oauth-protected-resource", ressource);
oauth.get("/.well-known/oauth-protected-resource/mcp", ressource);
const serveur = (c: Context<Env>) => {
	const o = origineDe(c);
	return c.json({
		issuer: o,
		authorization_endpoint: `${o}/oauth/authorize`,
		token_endpoint: `${o}/oauth/token`,
		registration_endpoint: `${o}/oauth/register`,
		revocation_endpoint: `${o}/oauth/revoke`,
		scopes_supported: [PORTEE],
		response_types_supported: ["code"],
		response_modes_supported: ["query"],
		grant_types_supported: ["authorization_code", "refresh_token"],
		token_endpoint_auth_methods_supported: ["none"],
		revocation_endpoint_auth_methods_supported: ["none"],
		code_challenge_methods_supported: ["S256"],
		authorization_response_iss_parameter_supported: true,
	});
};
oauth.get("/.well-known/oauth-authorization-server", serveur);
oauth.get("/.well-known/oauth-authorization-server/mcp", serveur);

const erreur = (c: Context<Env>, code: string, detail: string, statut: 400 | 429 = 400) =>
	c.json({ error: code, error_description: detail }, statut, { "Cache-Control": "no-store" });
const taille = bodyLimit({
	maxSize: 20_000,
	onError: (c) => c.json({ error: "invalid_request" }, 413),
});
const tropDeDemandes = async (c: Context<Env>, quoi: string) =>
	!(await env.LIMITE.limit({ key: `oauth:${quoi}:${adresseIp(c)}` })).success;

/** Une application se présente (RFC 7591). Cela ne lui ouvre rien : seul l'administrateur peut l'autoriser. */
oauth.post("/oauth/register", taille, async (c) => {
	if (await tropDeDemandes(c, "register")) {
		return erreur(c, "temporarily_unavailable", "Trop de demandes. Patientez une minute.", 429);
	}
	const x = await c.req.json<Record<string, unknown> | null>().catch(() => null);
	const demandes = Array.isArray(x?.["redirect_uris"])
			? (x["redirect_uris"] as Array<unknown>)
			: [],
		autres = await autresHotes(),
		// Certaines applications en proposent plusieurs, dont une que leur version web n'utilise pas : seules les bonnes restent.
		retours = demandes
			.filter((r): r is string => typeof r === "string" && r.length < 500)
			.filter((r) => fournisseurDe(r, autres))
			.slice(0, 5);
	if (!retours.length) {
		return erreur(
			c,
			"invalid_redirect_uri",
			"Cette adresse de retour n'est pas permise. Elle s'ajoute dans Administration > Assistants IA.",
		);
	}
	const nom = typeof x?.["client_name"] === "string" ? x["client_name"].trim().slice(0, 60) : "",
		id = jeton(24);
	await env.DB.batch([
		// Celles qui n'ont pas abouti ne s'accumulent pas.
		env.DB.prepare(
			"DELETE FROM mcp_clients WHERE cree_le < ? AND id NOT IN (SELECT client_id FROM mcp_connexions)",
		).bind(Date.now() - 30 * JOUR),
		env.DB.prepare("INSERT INTO mcp_clients VALUES (?, ?, ?, ?)").bind(
			id,
			nom,
			JSON.stringify(retours),
			Date.now(),
		),
	]);
	return c.json(
		{
			client_id: id,
			client_id_issued_at: Math.floor(Date.now() / 1000),
			client_name: nom,
			redirect_uris: retours,
			grant_types: ["authorization_code", "refresh_token"],
			response_types: ["code"],
			token_endpoint_auth_method: "none",
			scope: PORTEE,
		},
		201,
		{ "Cache-Control": "no-store" },
	);
});

const defiDe = async (verificateur: string) =>
	new Uint8Array(
		await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verificateur)),
	).toBase64({ alphabet: "base64url", omitPadding: true });

/** L'administrateur principal : le premier compte à qui ce droit a été donné, et lui seul. */
export const PRINCIPAL =
	"(SELECT id FROM utilisateurs WHERE admin = 1 AND desactive_le IS NULL ORDER BY id LIMIT 1)";

async function jetons(c: Context<Env>, enregistrer: (x: Jetons) => Promise<boolean>) {
	const acces = secret(),
		suite = secret(),
		m = Date.now();
	const fait = await enregistrer({
		acces: await empreinte(acces),
		acces_expire_le: m + DUREE_ACCES,
		suite: await empreinte(suite),
		suite_expire_le: m + DUREE_SUITE,
	});
	return fait
		? c.json(
				{
					access_token: acces,
					token_type: "Bearer",
					expires_in: DUREE_ACCES / 1000,
					refresh_token: suite,
					scope: PORTEE,
				},
				200,
				{ "Cache-Control": "no-store" },
			)
		: erreur(c, "invalid_grant", "Cet accès n'est plus valable.");
}
interface Jetons {
	acces: string;
	acces_expire_le: number;
	suite: string;
	suite_expire_le: number;
}

oauth.post("/oauth/token", taille, async (c) => {
	if (await tropDeDemandes(c, "token")) {
		return erreur(c, "temporarily_unavailable", "Trop de demandes. Patientez une minute.", 429);
	}
	const f = (await c.req.parseBody()) as Formulaire,
		client = texte(f, "client_id"),
		vise = texte(f, "resource");
	if (vise && ![adresseMcp(origineDe(c)), origineDe(c)].includes(vise.replace(/\/$/, ""))) {
		return erreur(c, "invalid_target", "Ce jeton ne vaut que pour l'adresse du serveur MCP.");
	}
	switch (texte(f, "grant_type")) {
		case "authorization_code": {
			const code = await empreinte(texte(f, "code")),
				verificateur = texte(f, "code_verifier");
			const x = await env.DB.prepare(
				"UPDATE mcp_codes SET utilise_le = ?1 WHERE empreinte = ?2 AND utilise_le IS NULL AND expire_le > ?1 RETURNING *",
			)
				.bind(Date.now(), code)
				.first<{
					client_id: string;
					nom: string;
					fournisseur: string;
					utilisateur_id: number;
					retour: string;
					defi: string;
				}>();
			if (!x) {
				// Un code présenté deux fois a pu être volé : ce qu'il a ouvert se ferme.
				await env.DB.prepare(
					"UPDATE mcp_connexions SET revoque_le = ? WHERE code = ? AND revoque_le IS NULL",
				)
					.bind(Date.now(), code)
					.run();
				return erreur(c, "invalid_grant", "Ce code a déjà servi ou n'est plus valable.");
			}
			if (
				x.client_id !== client ||
				x.retour !== texte(f, "redirect_uri") ||
				!/^[\w.~-]{43,128}$/.test(verificateur) ||
				x.defi !== (await defiDe(verificateur))
			) {
				return erreur(c, "invalid_grant", "Ce code n'a pas été donné à cette application.");
			}
			return jetons(c, async (j) => {
				const r = await env.DB.prepare(
					`INSERT INTO mcp_connexions (client_id, nom, fournisseur, utilisateur_id, code, acces, acces_expire_le, suite, suite_expire_le, cree_le)
					SELECT ?, ?, ?, ?4, ?, ?, ?, ?, ?, ? WHERE ?4 = ${PRINCIPAL}`,
				)
					.bind(
						x.client_id,
						x.nom,
						x.fournisseur,
						x.utilisateur_id,
						code,
						j.acces,
						j.acces_expire_le,
						j.suite,
						j.suite_expire_le,
						Date.now(),
					)
					.run();
				return r.meta.changes > 0;
			});
		}
		case "refresh_token": {
			const suite = await empreinte(texte(f, "refresh_token"));
			return jetons(c, async (j) => {
				const r = await env.DB.prepare(
					`UPDATE mcp_connexions SET acces = ?1, acces_expire_le = ?2, suite = ?3, suite_expire_le = ?4, suite_avant = ?5, suite_avant_le = ?6
					WHERE client_id = ?7 AND revoque_le IS NULL AND suite_expire_le > ?6 AND utilisateur_id = ${PRINCIPAL}
						AND (suite = ?5 OR (suite_avant = ?5 AND suite_avant_le > ?6 - ${REPRISE}))`,
				)
					.bind(j.acces, j.acces_expire_le, j.suite, j.suite_expire_le, suite, Date.now(), client)
					.run();
				if (!r.meta.changes) {
					// Un ancien jeton revient : il a été copié. La connexion se ferme pour tout le monde.
					await env.DB.prepare(
						"UPDATE mcp_connexions SET revoque_le = ? WHERE suite_avant = ? AND revoque_le IS NULL",
					)
						.bind(Date.now(), suite)
						.run();
				}
				return r.meta.changes > 0;
			});
		}
		default: {
			return erreur(c, "unsupported_grant_type", "authorization_code ou refresh_token.");
		}
	}
});

/** L'application rend elle-même son accès (RFC 7009). La réponse ne dit pas si le jeton existait. */
oauth.post("/oauth/revoke", taille, async (c) => {
	const e = await empreinte(texte((await c.req.parseBody()) as Formulaire, "token"));
	await env.DB.prepare(
		"UPDATE mcp_connexions SET revoque_le = ?1 WHERE ?2 IN (acces, suite) AND revoque_le IS NULL",
	)
		.bind(Date.now(), e)
		.run();
	return c.body(null, 200);
});

// ---------- L'accord de l'administrateur, sur le site ----------

export const autoriser = new Hono<Env>();
interface Demande {
	client: Client;
	fournisseur: string;
	retour: string;
	etat: string;
	defi: string;
}
/** Contrôle la demande. Tant que l'adresse de retour n'est pas sûre, rien n'y est renvoyé. */
async function lireDemande(
	c: Context<Env>,
	lire: (cle: string) => string,
): Promise<Demande | Response> {
	const client = await lireClient(lire("client_id")),
		retour = lire("redirect_uri"),
		fournisseur = fournisseurDe(retour, await autresHotes());
	if (!client || !fournisseur || !(client.retours?.some((r) => memeRetour(r, retour)) ?? true)) {
		return afficher(
			c,
			<PageRefus titre="Demande non reconnue">
				<p>
					Cette application, ou l'adresse où elle veut recevoir l'accès, n'est pas permise. Relancez
					la connexion depuis Claude ou Grok.
				</p>
			</PageRefus>,
			422,
		);
	}
	const etat = lire("state"),
		defi = lire("code_challenge"),
		vise = lire("resource").replace(/\/$/, "");
	const refus =
		lire("response_type") !== "code"
			? "unsupported_response_type"
			: lire("code_challenge_method") !== "S256" || !/^[\w-]{43}$/.test(defi)
				? "invalid_request"
				: vise && ![adresseMcp(origineDe(c)), origineDe(c)].includes(vise)
					? "invalid_target"
					: null;
	return refus
		? repondre(c, retour, etat, { error: refus })
		: { client, fournisseur, retour, etat, defi };
}
function repondre(c: Context<Env>, retour: string, etat: string, x: Record<string, string>) {
	const u = new URL(retour);
	for (const [cle, valeur] of Object.entries({ ...x, iss: origineDe(c) })) {
		u.searchParams.set(cle, valeur);
	}
	if (etat) {
		u.searchParams.set("state", etat);
	}
	return c.redirect(u.href, 303);
}
/** Pour tout autre compte, même administrateur, il n'y a rien à accorder. */
const estPrincipal = async (c: Context<Env>) =>
	!!(await env.DB.prepare(`SELECT 1 WHERE ? = ${PRINCIPAL}`).bind(c.var.utilisateur!.id).first());
const interdit = (c: Context<Env>) =>
	afficher(
		c,
		<PageRefus titre="Réservé à l'administrateur">
			<p>
				Seul le compte administrateur principal du site peut relier un assistant. Votre compte n'y a
				pas accès.
			</p>
		</PageRefus>,
		403,
	);

/** Ce que la page d'accord renvoie avec la réponse. Tout le reste de l'adresse est ignoré. */
const CHAMPS = [
	"client_id",
	"redirect_uri",
	"response_type",
	"code_challenge",
	"code_challenge_method",
	"state",
	"resource",
];
autoriser.use(exigerCompte);
autoriser.get("/", async (c) => {
	if (!(await estPrincipal(c))) {
		return interdit(c);
	}
	const d = await lireDemande(c, (cle) => c.req.query(cle) ?? "");
	return "status" in d
		? d
		: afficher(
				c,
				<PageAccord
					nom={d.client.nom}
					fournisseur={d.fournisseur}
					hote={new URL(d.retour).host}
					champs={Object.fromEntries(
						CHAMPS.flatMap((cle) => {
							const v = c.req.query(cle);
							return v ? [[cle, v]] : [];
						}),
					)}
				/>,
			);
});
autoriser.post("/", async (c) => {
	if (!(await estPrincipal(c))) {
		return interdit(c);
	}
	const f = (await c.req.parseBody()) as Formulaire,
		d = await lireDemande(c, (cle) => texte(f, cle));
	if ("status" in d) {
		return d;
	}
	if (texte(f, "accord") !== "oui") {
		return repondre(c, d.retour, d.etat, { error: "access_denied" });
	}
	const code = secret();
	await env.DB.batch([
		env.DB.prepare("DELETE FROM mcp_codes WHERE expire_le < ?").bind(Date.now() - JOUR),
		env.DB.prepare("INSERT INTO mcp_codes VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)").bind(
			await empreinte(code),
			d.client.id,
			d.client.nom || d.fournisseur,
			d.fournisseur,
			c.var.utilisateur!.id,
			d.retour,
			d.defi,
			Date.now() + DUREE_CODE,
		),
	]);
	message(c, `${d.fournisseur} est relié à votre administration.`);
	return repondre(c, d.retour, d.etat, { code });
});

/** Une connexion en cours, lue à chaque appel : révoquée, expirée ou retirée à l'administrateur, elle ne vaut plus rien. */
export interface Connexion {
	id: number;
	client_id: string;
	nom: string;
	fournisseur: string;
	utilisateur_id: number;
	prenom: string;
	utilise_le: number | null;
	acces_expire_le: number;
}
export const lireConnexion = async (acces: string) =>
	env.DB.prepare(
		`SELECT m.id, client_id, nom, fournisseur, utilisateur_id, prenom, utilise_le, acces_expire_le
		FROM mcp_connexions m JOIN utilisateurs u ON u.id = utilisateur_id
		WHERE acces = ? AND acces_expire_le > ? AND revoque_le IS NULL AND u.admin = 1 AND u.desactive_le IS NULL AND u.id = ${PRINCIPAL}`,
	)
		.bind(await empreinte(acces), Date.now())
		.first<Connexion>();
