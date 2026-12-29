import type { MiddlewareHandler } from "hono";

/** L'adresse officielle du site. « www » et le domaine sont rattachés au programme dans Cloudflare, onglet Domains. */
export const ADRESSE = "https://carton237.com";
const { host: HOTE } = new URL(ADRESSE);
/** L'adresse d'avant l'achat du domaine : des invitations déjà envoyées l'utilisent. */
const ANCIENNE = "invitations-digitales.marvinahanda944.workers.dev";

/**
 * Ce qui reste servi par l'ancienne adresse : les invitations envoyées, et l'accès d'un assistant relié là-bas, qui
 * vérifie l'adresse et passe parfois par la connexion.
 */
const reste = ({ pathname, searchParams }: URL) =>
	/^\/(?:i|mcp|oauth|\.well-known|paiements|compte\/google)(?:\/|$)/.test(pathname) ||
	!!searchParams.get("suite")?.startsWith("/oauth/");

/** Mène chaque visite à l'adresse officielle. Les formulaires et les fichiers des pages restent où ils sont. */
export const versAdresse: MiddlewareHandler = async (c, next) => {
	if (c.req.method === "GET" || c.req.method === "HEAD") {
		const u = new URL(c.req.url),
			la = `${ADRESSE}${u.pathname}${u.search}`;
		if (u.host === `www.${HOTE}` || (u.host === HOTE && u.protocol === "http:")) {
			return c.redirect(la, 301);
		}
		// Un renvoi provisoire : les navigateurs ne le retiennent pas, on peut donc revenir en arrière.
		if (u.host === ANCIENNE && c.req.header("Accept")?.includes("text/html") && !reste(u)) {
			return c.redirect(la, 302);
		}
	}
	return next();
};
