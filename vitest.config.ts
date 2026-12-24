import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [
		cloudflareTest(async () => ({
			config: true,
			miniflare: { bindings: { MIGRATIONS: await readD1Migrations("./migrations") } },
		})),
	],
	test: {
		// Les pages emportent le style de leur ouverture : par défaut, il serait vide pendant les tests.
		css: true,
		dir: "test",
		setupFiles: ["./test/base.ts"],
	},
});
