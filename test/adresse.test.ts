import { exports } from "cloudflare:workers";
import { describe, expect, it } from "vite-plus/test";
import { ORIGINE } from "./outils.ts";

const PAGE = { Accept: "text/html,application/xhtml+xml,*/*;q=0.8" },
	ANCIENNE = "https://invitations-digitales.marvinahanda944.workers.dev";
const aller = (url: string, init: RequestInit = {}) =>
	exports.default.fetch(url, { redirect: "manual", headers: PAGE, ...init });

describe("adresse du site", () => {
	it("mène « www » et http à carton237.com, avec le chemin et ses réglages", async () => {
		for (const debut of ["https://www.carton237.com", "http://carton237.com"]) {
			const r = await aller(`${debut}/evenements/nouveau?type=dot&invites=80`);
			expect(r.status).toBe(301);
			expect(r.headers.get("Location")).toBe(
				"https://carton237.com/evenements/nouveau?type=dot&invites=80",
			);
		}
		expect((await aller("https://carton237.com/")).status).toBe(200);
		expect((await aller(`${ORIGINE}/`)).status).toBe(200);
	});
	it("mène les pages de l'ancienne adresse à la nouvelle", async () => {
		for (const chemin of ["/", "/tarifs", "/compte/connexion?suite=%2Fevenements", "/imaginaire"]) {
			const r = await aller(ANCIENNE + chemin);
			expect(r.status).toBe(302);
			expect(r.headers.get("Location")).toBe(`https://carton237.com${chemin}`);
		}
	});
	it("garde sur l'ancienne les invitations envoyées, leurs fichiers, les formulaires et les assistants", async () => {
		for (const [chemin, init] of [
			["/i/inconnue", {}],
			["/ouvertures.css", { headers: { Accept: "text/css,*/*;q=0.1" } }],
			["/.well-known/oauth-protected-resource/mcp", {}],
			["/compte/connexion?suite=%2Foauth%2Fauthorize%3Fx%3D1", {}],
			["/mcp", { method: "POST", body: "{}" }],
			["/compte/connexion", { method: "POST", body: new FormData() }],
		] as Array<[string, RequestInit]>) {
			const r = await aller(ANCIENNE + chemin, init);
			expect(r.headers.get("Location") ?? "").not.toContain("carton237.com");
			await r.body?.cancel();
		}
	});
	it("dit aux moteurs de recherche quelle est la bonne adresse", async () => {
		expect(await (await aller(`${ORIGINE}/`)).text()).toContain(
			'<link rel="canonical" href="https://carton237.com/"',
		);
	});
});
