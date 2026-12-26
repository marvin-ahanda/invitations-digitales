/** Ce que l'on écrit à un client : par e-mail, ou par un message WhatsApp prêt à envoyer. */
import { env } from "cloudflare:workers";
import { envoyerCourriel } from "./courriel.ts";
import { GENRES, minuscule } from "./extras.ts";
import type { Extra } from "./extras.ts";
import { fcfa } from "./forfaits.ts";
import { lienWhatsapp, numeroWhatsapp } from "./modele.ts";
import type { Atelier } from "./versions.ts";

export const PRETE =
	"Votre invitation personnalisée est prête ! Connectez-vous à votre espace personnel pour découvrir votre nouveau carton et vérifier que tout est conforme à vos attentes.";
type Client = Pick<Atelier["e"], "prenom" | "email" | "telephone" | "indicatif" | "code">;

export const messagePret = (e: Client, origine: string) =>
	`Bonjour ${e.prenom},\n\n${PRETE}\n\n${origine}/evenements/${e.code}/validation`;
/** Rien quand le client n'a pas laissé de numéro. */
export function whatsappPret(e: Client, origine: string): string | null {
	const n = numeroWhatsapp(e.telephone, e.indicatif);
	return n ? lienWhatsapp(n, messagePret(e, origine)) : null;
}
export const courrielPret = (e: Client, origine: string) =>
	envoyerCourriel(e.email, `Votre invitation ${env.NOM_SITE} est prête`, messagePret(e, origine));

/** Au sujet d'une musique ou d'une vidéo : son prix et où la régler, sa livraison, ou un message à finir. */
export function messagesExtra(
	x: Pick<Extra, "genre" | "prix">,
	{
		prenom,
		titre,
		code,
	}: { prenom?: string | undefined; titre: string; code?: string | null | undefined },
	origine: string,
) {
	const { nom, votre } = GENRES[x.genre],
		bonjour = `Bonjour${prenom ? ` ${prenom}` : ""},\n\n`,
		regler = code ? `\nPour régler : ${origine}/evenements/${code}/musique-video` : "";
	return {
		prix: `${bonjour}Merci pour votre commande : ${minuscule(nom)}, pour « ${titre} ».\nPrix : ${fcfa(x.prix ?? 0)}, à payer une seule fois.${regler}`,
		prete: `${bonjour}${votre.replace("v", "V")} pour « ${titre} » est prête. La voici !`,
		libre: `${bonjour}Au sujet de ${votre}, pour « ${titre} » : `,
	};
}
