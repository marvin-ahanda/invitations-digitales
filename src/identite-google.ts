/** Ce que le site demande à Google : qui est cette personne. Rien d'autre, et aucun jeton n'est gardé. */
import { env } from "cloudflare:workers";

const secrets = () =>
	env as unknown as { GOOGLE_CLIENT_ID?: string; GOOGLE_CLIENT_SECRET?: string };
const cles = () => ({
	id: secrets().GOOGLE_CLIENT_ID?.trim() ?? "",
	secret: secrets().GOOGLE_CLIENT_SECRET?.trim() ?? "",
});
/** Sans les deux clés, le bouton n'apparaît nulle part. */
export const googleActif = () => !!cles().id && !!cles().secret;

export const retourGoogle = (origine: string) => `${origine}/compte/google/retour`;
const base64url = (o: Uint8Array) => o.toBase64({ alphabet: "base64url", omitPadding: true });

/** La page où la personne choisit son compte Google. */
export async function adresseGoogle(
	origine: string,
	{ etat, nonce, preuve }: { etat: string; nonce: string; preuve: string },
) {
	const defi = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(preuve));
	return `https://accounts.google.com/o/oauth2/v2/auth?${new URLSearchParams({
		client_id: cles().id,
		redirect_uri: retourGoogle(origine),
		response_type: "code",
		scope: "openid email profile",
		state: etat,
		nonce,
		code_challenge: base64url(new Uint8Array(defi)),
		code_challenge_method: "S256",
		prompt: "select_account",
	}).toString()}`;
}

export interface Identite {
	google_id: string;
	email: string;
	prenom: string;
	/** Google gère lui-même cette adresse : la personne en est la propriétaire aujourd'hui. */
	sure: boolean;
}

/**
 * Échange le code du retour contre l'identité. Elle arrive de Google par une liaison chiffrée, sans passer
 * par le navigateur : c'est ce qui la prouve. Son destinataire, sa date et son numéro unique sont contrôlés.
 */
export async function lireIdentite(
	origine: string,
	code: string,
	{ nonce, preuve }: { nonce: string; preuve: string },
): Promise<Identite | null> {
	const { id, secret } = cles();
	try {
		const r = await fetch("https://oauth2.googleapis.com/token", {
			method: "POST",
			body: new URLSearchParams({
				client_id: id,
				client_secret: secret,
				code,
				code_verifier: preuve,
				grant_type: "authorization_code",
				redirect_uri: retourGoogle(origine),
			}),
			signal: AbortSignal.timeout(10_000),
		});
		const d: { id_token?: string; error?: string } = await r.json();
		if (!r.ok || !d.id_token) {
			console.error("Google refuse l'échange :", r.status, d.error);
			return null;
		}
		const x = JSON.parse(
			new TextDecoder().decode(
				Uint8Array.fromBase64(d.id_token.split(".")[1], { alphabet: "base64url" }),
			),
		) as Record<string, unknown>;
		const email = typeof x["email"] === "string" ? x["email"].toLowerCase() : "",
			prenom = x["given_name"] ?? x["name"];
		if (
			!["https://accounts.google.com", "accounts.google.com"].includes(String(x["iss"])) ||
			x["aud"] !== id ||
			x["nonce"] !== nonce ||
			!(Number(x["exp"]) * 1000 > Date.now()) ||
			x["email_verified"] !== true ||
			typeof x["sub"] !== "string" ||
			!x["sub"] ||
			!email
		) {
			console.error("Identité Google refusée");
			return null;
		}
		return {
			google_id: x["sub"],
			email,
			prenom: typeof prenom === "string" ? prenom.trim().slice(0, 60) : "",
			sure: email.endsWith("@gmail.com") || !!x["hd"],
		};
	} catch (error) {
		console.error("Google ne répond pas :", error);
		return null;
	}
}
