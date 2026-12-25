/** Prévenir un client que sa nouvelle version l'attend : par e-mail, ou par un message WhatsApp prêt à envoyer. */
import { env } from "cloudflare:workers";
import { envoyerCourriel } from "./courriel.ts";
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
