import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.tsx" with { type: "cf-worker" };

// Base du poste de développement : un identifiant fixe, sans rapport avec la production.
const BASE_LOCALE = "00000000-0000-4000-8000-000000000001";
/** La base « invitations-digitales » en production. */
const BASE = "3200828a-91af-4fba-ac0f-7a090683562e";

export default defineConfig((ctx) => {
	const enLocal = ctx.mode !== "production";
	return {
		worker: {
			name: "invitations-digitales",
			compatibilityDate: "2026-12-17",
			entrypoint,
			// Un film passe par src/films.ts, qui le sert par morceaux. Les autres fichiers partent sans réveiller le serveur.
			assets: { runWorkerFirst: ["/films/*"] },
			observability: { enabled: true, logs: { enabled: true } },
			// carton237.com et www sont rattachés dans Cloudflare, onglet Domains : une mise en ligne n'y touche pas.
			// L'adresse en workers.dev reste ouverte pour les invitations déjà envoyées (src/adresse.ts).
			// Sans adresse publique pour les anciennes versions : elles liraient la vraie base.
			workersDev: true,
			previewUrls: false,
			env: {
				// Par son identifiant, comme sur Cloudflare : sinon la mise en ligne depuis GitHub s'arrête sur cet écart.
				DB: bindings.d1({ id: enLocal ? BASE_LOCALE : BASE }),
				ASSETS: bindings.assets(),
				// Détache la personne du fond de sa photo : 5 000 photos par mois dans l'offre gratuite.
				IMAGES: bindings.images(),
				// Essais de connexion, inscriptions et réponses : par adresse IP et par minute.
				LIMITE: bindings.rateLimit({ namespace: "7301", simple: { limit: 20, period: 60 } }),
				// Appels d'un assistant relié : par connexion et par minute.
				LIMITE_MCP: bindings.rateLimit({ namespace: "7302", simple: { limit: 120, period: 60 } }),
				NOM_SITE: bindings.text("Carton237"),
				// Numéro qui reçoit les fichiers des clients (international, sans +) : posé sur Cloudflare,
				// hors du dépôt. Fictif en local.
				WHATSAPP: enLocal ? bindings.text("237600000000") : bindings.secret(),
				// Expéditeur des e-mails (domaine vérifié chez Resend). La clé est le secret RESEND_CLE.
				EXPEDITEUR: bindings.text("Carton237 <ne-pas-repondre@carton237.com>"),
			},
		},
	};
});
