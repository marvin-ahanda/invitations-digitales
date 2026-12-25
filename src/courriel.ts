/** L'envoi d'e-mails par Resend, quand sa clé et l'adresse d'expédition sont réglées. */
import { env } from "cloudflare:workers";

const cle = () => (env as unknown as { RESEND_CLE?: string }).RESEND_CLE;
export const envoiActif = () => !!(cle() && env.EXPEDITEUR);

/** Vrai si Resend a accepté le message. */
export async function envoyerCourriel(a: string, sujet: string, texte: string): Promise<boolean> {
	if (!envoiActif()) {
		return false;
	}
	try {
		const r = await fetch("https://api.resend.com/emails", {
			method: "POST",
			headers: { Authorization: `Bearer ${cle()}`, "Content-Type": "application/json" },
			body: JSON.stringify({ from: env.EXPEDITEUR, to: [a], subject: sujet, text: texte }),
		});
		if (!r.ok) {
			console.error("E-mail refusé par Resend :", r.status, await r.text());
		}
		return r.ok;
	} catch (error) {
		console.error("Resend ne répond pas :", (error as Error).message);
		return false;
	}
}
