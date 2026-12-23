import workersLint from "@cloudflare/oxlint-config/vite-plus";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite-plus";

export default defineConfig({
	plugins: [cloudflare()],
	fmt: { useTabs: true },
	lint: {
		extends: [workersLint],
		env: workersLint.env,
		ignorePatterns: [...(workersLint.ignorePatterns ?? []), "outils/**"],
		options: { typeAware: true, typeCheck: true },
		rules: {
			// Le JSX est rendu par Hono, côté serveur : ces règles ne visent que React.
			"react/no-unknown-property": "off",
			"react/no-unescaped-entities": "off",
			"react/jsx-key": "off",
			"react/button-has-type": "off",
			"react/checked-requires-onchange-or-readonly": "off",
			"react/purity": "off",
			// Lignes de la base et formulaires : typés à la frontière, dans modele.ts et saisie.ts.
			"typescript/no-non-null-assertion": "off",
			"typescript/no-unsafe-type-assertion": "off",
			"quality/no-chained-type-assertions": "off",
			"quality/no-unsafe-dictionary-type": "off",
			"unicorn/consistent-function-scoping": "off",
			"typescript/no-misused-promises": "off",
			"eslint/no-promise-executor-return": "off",
		},
		overrides: [
			{
				// `import * as entrypoint` lets defineConfig infer the Worker's types.
				// cf only reads the entrypoint's path and doesn't load the module.
				files: ["cloudflare.config.ts"],
				rules: { "import/no-namespace": "off" },
			},
			{
				// Workers Logs captures console output from the Worker.
				files: ["src/**", "public/js/**"],
				rules: {
					"no-console": ["error", { allow: ["log", "warn", "error"] }],
				},
			},
		],
	},
});
