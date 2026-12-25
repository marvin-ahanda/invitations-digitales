/** Administration > Assistants IA : relier Claude et Grok, approuver ce qui est sensible, relire ce qu'ils ont fait. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import { trancher } from "./mcp/actions.ts";
import type { Demande } from "./mcp/actions.ts";
import { adresseMcp, CLIENT_FIXE } from "./oauth.tsx";
import { ecrireReglages, lireReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { PageAssistants } from "./vues/assistants.tsx";
import type { LigneConnexion, LigneMcp } from "./vues/assistants.tsx";

/** Protégé par admin.tsx, qui le monte. */
export const assistants = new Hono<Env>();
const ICI = "/admin/assistants",
	PAR_PAGE = 50;

assistants.get("/", async (c) => {
	const page = Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1),
		outil = (c.req.query("q") ?? "").trim().slice(0, 60),
		{ origin } = new URL(c.req.url);
	const [connexions, demandes, journal, r] = await Promise.all([
		env.DB.prepare(
			`SELECT id, nom, fournisseur, cree_le, utilise_le, revoque_le, suite_expire_le expire_le FROM mcp_connexions
			WHERE revoque_le IS NULL AND suite_expire_le > ? ORDER BY id DESC`,
		)
			.bind(Date.now())
			.all<LigneConnexion>(),
		env.DB.prepare(
			`SELECT d.*, fournisseur FROM mcp_demandes d JOIN mcp_connexions m ON m.id = connexion_id
			WHERE statut = 'attente' AND d.expire_le > ? AND revoque_le IS NULL ORDER BY d.cree_le`,
		)
			.bind(Date.now())
			.all<Demande & { fournisseur: string }>(),
		env.DB.prepare(
			`SELECT *, COUNT(*) OVER () trouves FROM mcp_journal WHERE instr(outil || ' ' || lower(ressource) || ' ' || lower(fournisseur), lower(?))
			ORDER BY id DESC LIMIT ${PAR_PAGE} OFFSET ?`,
		)
			.bind(outil, (page - 1) * PAR_PAGE)
			.all<LigneMcp & { trouves: number }>(),
		lireReglages(),
	]);
	return afficher(
		c,
		<PageAssistants
			adresse={adresseMcp(origin)}
			client={CLIENT_FIXE}
			connexions={connexions.results}
			demandes={demandes.results}
			journal={journal.results}
			page={page}
			pages={Math.max(1, Math.ceil((journal.results[0]?.trouves ?? 0) / PAR_PAGE))}
			q={outil}
			hotes={r.mcp_hotes}
		/>,
	);
});

assistants.post("/demandes/:id", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire,
		r = await trancher(
			c.req.param("id"),
			texte(f, "accord") === "oui",
			c.var.utilisateur!.prenom,
			new URL(c.req.url).origin,
		);
	message(c, r.phrase, !r.bien);
	return c.redirect(ICI, 303);
});

/** Coupe une connexion, ou toutes. L'effet est immédiat : le jeton est relu dans la base à chaque appel. */
assistants.post("/revoquer", async (c) => {
	const id = Number(texte((await c.req.parseBody()) as Formulaire, "connexion")) || 0;
	const [, r] = await env.DB.batch([
		env.DB.prepare(
			"UPDATE mcp_demandes SET statut = 'refusee', resultat = 'Connexion révoquée.', arguments = '{}' WHERE statut = 'attente' AND (?1 = 0 OR connexion_id = ?1)",
		).bind(id),
		env.DB.prepare(
			"UPDATE mcp_connexions SET revoque_le = ?2 WHERE revoque_le IS NULL AND (?1 = 0 OR id = ?1)",
		).bind(id, Date.now()),
	]);
	// Un code donné mais pas encore échangé rouvrirait la porte.
	if (!id) {
		await env.DB.prepare("DELETE FROM mcp_codes").run();
	}
	message(
		c,
		r.meta.changes
			? "Connexion coupée. Cet assistant n'a plus accès à rien."
			: "Cette connexion était déjà coupée.",
	);
	return c.redirect(ICI, 303);
});

assistants.post("/adresses", async (c) => {
	const hotes = texte((await c.req.parseBody()) as Formulaire, "hotes")
		.split(/\s+/)
		.filter(Boolean)
		.map((x) => (URL.canParse(x) ? new URL(x).hostname : x).toLowerCase());
	if (hotes.length > 10 || hotes.some((x) => !/^(?:[a-z0-9-]+\.)+[a-z]{2,}$/.test(x))) {
		message(c, "Écrivez des noms de site, par exemple assistant.exemple.com.", true);
		return c.redirect(ICI, 303);
	}
	await ecrireReglages({ ...(await lireReglages()), mcp_hotes: hotes.join("\n") });
	message(c, "Adresses enregistrées.");
	return c.redirect(ICI, 303);
});
