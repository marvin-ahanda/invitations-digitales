import { describe, expect, it } from "vite-plus/test";
import { Navigateur } from "./outils.ts";

describe("pages légales", () => {
	it("s'ouvrent sans compte, et l'accueil comme l'inscription y mènent", async () => {
		const n = new Navigateur();
		for (const [chemin, titre] of [
			["/confidentialite", "Règles de confidentialité"],
			["/conditions", "Conditions d&#39;utilisation"],
		]) {
			const r = await n.aller(chemin);
			expect(r.status).toBe(200);
			expect(await r.text()).toContain(`<h1>${titre}</h1>`);
			for (const page of ["/", "/compte/inscription"]) {
				expect(await n.lire(page)).toContain(`href="${chemin}"`);
			}
		}
	});
});
