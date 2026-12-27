// Prépare dans dist/embarque une version du site qui contient elle-même ses images, styles et polices.
// À n'utiliser que là où Cloudflare refuse l'envoi séparé des fichiers (erreur 401 sur « assets/upload ») :
// chaque fichier servi compte alors dans les 100 000 requêtes par jour, alors qu'il est gratuit avec `npm run deploy`.
// Part du dernier commit, pour que le site en ligne corresponde toujours au dépôt.
const { execSync } = require("node:child_process");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const racine = path.join(__dirname, "..");
const cible = path.join(racine, "dist/embarque");
const types = {
	".css": "text/css; charset=utf-8",
	".js": "text/javascript; charset=utf-8",
	".txt": "text/plain; charset=utf-8",
	".svg": "image/svg+xml",
	".avif": "image/avif",
	".webp": "image/webp",
	".jpg": "image/jpeg",
	".png": "image/png",
	".webmanifest": "application/manifest+json",
	".woff2": "font/woff2",
};

fs.rmSync(cible, { recursive: true, force: true });
fs.mkdirSync(cible, { recursive: true });
execSync(`git archive HEAD | tar xf - -C "${cible}"`, { cwd: racine });
fs.symlinkSync(path.join(racine, "node_modules"), path.join(cible, "node_modules"));

// Les durées de cache viennent de public/_headers, comme pour un déploiement ordinaire.
const public_ = path.join(cible, "public");
const caches = [];
for (const bloc of fs
	.readFileSync(path.join(public_, "_headers"), "utf8")
	.matchAll(/^(\/\S*)\*\n\s+Cache-Control: (.+)$/gm)) {
	caches.push([bloc[1], bloc[2]]);
}

const sortie = path.join(cible, "src/statique");
fs.mkdirSync(sortie);
const imports = [];
const entrees = [];
const fichiers = fs
	.readdirSync(public_, { recursive: true, withFileTypes: true })
	.filter((f) => f.isFile() && f.name !== "_headers" && !f.name.endsWith(".mp4")) // trop lourds pour le programme
	.map((f) => path.join(f.parentPath, f.name))
	.sort();
fichiers.forEach((fichier, n) => {
	const chemin = `/${path.relative(public_, fichier).split(path.sep).join("/")}`;
	const type = types[path.extname(fichier)];
	if (!type) {
		throw new Error(`Type de fichier inconnu : ${chemin}. Ajoutez-le dans outils/embarquer.cjs.`);
	}
	const donnees = fs.readFileSync(fichier);
	fs.writeFileSync(path.join(sortie, `f${n}.bin`), donnees);
	imports.push(`import f${n} from "./f${n}.bin";`);
	const headers = {
		"Content-Type": type,
		"Cache-Control":
			caches.find(([debut]) => chemin.startsWith(debut))?.[1] ?? "public, max-age=600",
		ETag: `"${createHash("sha256").update(donnees).digest("hex").slice(0, 16)}"`,
		"X-Content-Type-Options": "nosniff",
	};
	entrees.push(
		`\t${JSON.stringify(chemin)}: { corps: f${n}, headers: ${JSON.stringify(headers)} },`,
	);
});
fs.writeFileSync(
	path.join(sortie, "index.ts"),
	`${imports.join("\n")}\n\nexport const FICHIERS: Record<string, { corps: ArrayBuffer; headers: Record<string, string> }> = {\n${entrees.join("\n")}\n};\n`,
);
fs.writeFileSync(
	path.join(cible, "src/bin.d.ts"),
	'declare module "*.bin" {\n\tconst corps: ArrayBuffer;\n\texport default corps;\n}\n',
);
fs.writeFileSync(
	path.join(cible, "src/embarque.ts"),
	`import app from "./index.tsx";
import { FICHIERS } from "./statique/index.ts";

export default {
	fetch(requete: Request, env: Env, ctx: ExecutionContext) {
		const { pathname } = new URL(requete.url);
		const lecture = requete.method === "GET" || requete.method === "HEAD";
		if (!lecture || !Object.hasOwn(FICHIERS, pathname)) {
			return app.fetch(requete, env, ctx);
		}
		const { corps, headers } = FICHIERS[pathname];
		const connus = requete.headers.get("If-None-Match")?.split(",") ?? [];
		if (connus.some((x) => x.trim().replace(/^W\\//, "") === headers.ETag)) {
			return new Response(null, { status: 304, headers });
		}
		return new Response(requete.method === "HEAD" ? null : corps, { headers });
	},
};
`,
);
const config = path.join(cible, "cloudflare.config.ts");
const avant = fs.readFileSync(config, "utf8");
const apres = avant.replace('"./src/index.tsx"', '"./src/embarque.ts"');
if (apres === avant) {
	throw new Error("Point d'entrée introuvable dans cloudflare.config.ts.");
}
// Sans fichiers à part, pas de film : le lecteur montre sa couverture et un message.
fs.writeFileSync(
	config,
	apres.replace(/^\s*(ASSETS: bindings\.assets\(\)|assets: \{.*\}),\n/gm, ""),
);
fs.rmSync(public_, { recursive: true });
console.log(
	`${fichiers.length} fichiers embarqués. Pour publier : cd dist/embarque && npx cf deploy`,
);
