import { bindings, defineConfig } from "cf/config";
import * as entrypoint from "./src/index.tsx" with { type: "cf-worker" };

// Base du poste de développement : un identifiant fixe, sans rapport avec la production.
const BASE_LOCALE = "00000000-0000-4000-8000-000000000001";

export default defineConfig((ctx) => ({
	worker: {
		name: "invitations-digitales",
		compatibilityDate: "2026-12-17",
		entrypoint,
		observability: { enabled: true, logs: { enabled: true } },
		env: {
			// Sans identifiant, `cf deploy` crée la base au premier déploiement.
			DB: bindings.d1({
				name: "invitations-digitales",
				...(ctx.mode === "development" ? { id: BASE_LOCALE } : null),
			}),
			// Essais de connexion, inscriptions et réponses : par adresse IP et par minute.
			LIMITE: bindings.rateLimit({ namespace: "7301", simple: { limit: 20, period: 60 } }),
			NOM_SITE: bindings.text("Carton"),
			// Expéditeur des e-mails (domaine vérifié chez Resend). La clé est le secret RESEND_CLE.
			EXPEDITEUR: bindings.text(""),
		},
	},
}));
