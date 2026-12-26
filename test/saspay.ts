/** Un faux SasPay pour les essais : ce qu'il répondrait pour chaque page de paiement, et ses notifications signées. */
import { env } from "cloudflare:workers";
import { afterEach, beforeEach, vi } from "vite-plus/test";
import type { Transaction } from "../src/forfaits.ts";
import { Navigateur } from "./outils.ts";

export const secrets = env as unknown as Record<string, string | undefined>;

/** À appeler dans un describe : SasPay est branché avant chaque essai, et débranché après. */
export function fauxSaspay() {
	const s = {
		sessions: new Map<string, Record<string, unknown>>(),
		/** Ce que le site lui a demandé. */
		demandes: [] as Array<{ url: string; corps?: Record<string, unknown>; cle: string | null }>,
		enPanne: false,
		changer: (t: Transaction, champs: Record<string, unknown>) =>
			s.sessions.set(t.session, { ...s.sessions.get(t.session), ...champs }),
		async notifier(
			corps: string,
			{ secret = "secret-essai", age = 0, evenement = "transaction.success" } = {},
		) {
			const horodatage = String(Math.floor(Date.now() / 1000) - age),
				cle = await crypto.subtle.importKey(
					"raw",
					new TextEncoder().encode(secret),
					{ name: "HMAC", hash: "SHA-256" },
					false,
					["sign"],
				),
				signature = await crypto.subtle.sign(
					"HMAC",
					cle,
					new TextEncoder().encode(`${horodatage}.${corps}`),
				);
			return new Navigateur().aller("/paiements/saspay", {
				method: "POST",
				body: corps,
				headers: {
					"Content-Type": "application/json",
					"X-Webhook-Timestamp": horodatage,
					"X-Webhook-Event": evenement,
					"X-Webhook-Signature": new Uint8Array(signature).toHex(),
				},
			});
		},
	};
	beforeEach(() => {
		secrets["SASPAY_SECRET_KEY"] = "sk_live_essai";
		secrets["SASPAY_WEBHOOK_SECRET"] = "secret-essai";
		s.demandes = [];
		s.enPanne = false;
		vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
			const adresse = String(url),
				corps =
					typeof init?.body === "string"
						? (JSON.parse(init.body) as Record<string, unknown>)
						: undefined;
			s.demandes.push({
				url: adresse,
				...(corps ? { corps } : null),
				cle: new Headers(init?.headers).get("Authorization"),
			});
			if (s.enPanne) {
				return new Response("panne", { status: 502 });
			}
			if (corps) {
				const id = `ses_${crypto.randomUUID()}`;
				s.sessions.set(id, {
					id,
					status: "OPEN",
					amount: corps["amount"],
					currency: corps["currency"],
				});
				return Response.json({
					success: true,
					data: { id, checkout_url: `https://pay.saspay.test/${id}` },
				});
			}
			return Response.json(s.sessions.get(adresse.split("/")[6]) ?? {});
		});
	});
	afterEach(() => {
		vi.restoreAllMocks();
		delete secrets["SASPAY_SECRET_KEY"];
		delete secrets["SASPAY_WEBHOOK_SECRET"];
	});
	return s;
}
