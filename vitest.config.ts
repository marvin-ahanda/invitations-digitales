import { cloudflareTest, readD1Migrations } from "@cloudflare/vitest-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [
		cloudflareTest(async () => ({
			config: true,
			miniflare: { bindings: { MIGRATIONS: await readD1Migrations("./migrations") } },
		})),
	],
	test: { dir: "test", setupFiles: ["./test/base.ts"] },
});
