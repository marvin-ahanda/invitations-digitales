/** Administration : les événements et les comptes de tous les clients, pour le propriétaire du site. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { exigerAdmin, exigerCompte } from "./comptes.tsx";
import { numeroPage, STATS } from "./evenements.tsx";
import { FORMULES, sansAccents } from "./modele.ts";
import type { Evenement, Stats } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { FicheClient, FicheEvenement, ListeClients, ListeEvenements } from "./vues/admin.tsx";
import type { Client, LigneClient, LigneEvenement, Liste } from "./vues/admin.tsx";

type C = Context<Env>;

export const admin = new Hono<Env>();
admin.use(exigerCompte, exigerAdmin);

const PAR_PAGE = 50;
async function lister<T>(
	c: C,
	requete: string,
	valeur: string | number,
	page = numeroPage(c),
): Promise<Liste<T>> {
	const { results } = await env.DB.prepare(requete)
		.bind(valeur, (page - 1) * PAR_PAGE)
		.all<T & { trouves: number }>();
	if (!results.length && page > 1) {
		return lister(c, requete, valeur, 1); // la liste a raccourci
	}
	const trouves = results[0]?.trouves ?? 0;
	return { lignes: results, trouves, page, pages: Math.max(1, Math.ceil(trouves / PAR_PAGE)) };
}

/** Les plus récents d'abord. Les invités ne sont comptés que pour la page montrée : chaque ligne lue compte dans l'offre gratuite. */
const evenements = (c: C, condition: string, valeur: string | number) =>
	lister<LigneEvenement>(
		c,
		`SELECT l.*, (SELECT COUNT(*) FROM invites WHERE evenement_id = l.id) invites FROM (
			SELECT e.id, code, titre, date, lieu, publie, prenom, email, COUNT(*) OVER () trouves
			FROM evenements e JOIN utilisateurs u ON u.id = utilisateur_id WHERE ${condition}
			ORDER BY e.id DESC LIMIT ${PAR_PAGE} OFFSET ?
		) l ORDER BY l.id DESC`,
		valeur,
	);

/** Le message WhatsApp d'un client peut être collé en entier : sa référence suffit. */
const recherche = (c: C) => {
	const q = (c.req.query("q") ?? "").trim();
	return /référence\s*:\s*([a-z0-9]{10})/i.exec(q)?.[1] ?? q.slice(0, 60);
};

admin.get("/", async (c) => {
	const q = recherche(c);
	const l = await evenements(
		c,
		"instr(code || ' ' || e.cherche || ' ' || u.cherche, ?)",
		sansAccents(q),
	);
	return afficher(c, <ListeEvenements {...l} q={q} />);
});

admin.get("/evenements/:code", async (c) => {
	const code = c.req.param("code");
	const [evenement, stats] = await env.DB.batch([
		env.DB.prepare(
			"SELECT e.*, prenom, email, formule FROM evenements e JOIN utilisateurs u ON u.id = utilisateur_id WHERE code = ?",
		).bind(code),
		env.DB.prepare(
			`SELECT ${STATS} FROM invites i WHERE evenement_id = (SELECT id FROM evenements WHERE code = ?)`,
		).bind(code),
	]);
	const e = evenement.results[0] as (Evenement & Client) | undefined;
	return e ? afficher(c, <FicheEvenement e={e} s={stats.results[0] as Stats} />) : c.notFound();
});

const CLIENT =
	"id, prenom, email, formule, date(cree_le / 1000, 'unixepoch', '+1 hour') inscription"; // heure de Douala

admin.get("/clients", async (c) => {
	const q = recherche(c);
	const l = await lister<LigneClient>(
		c,
		`SELECT ${CLIENT}, (SELECT COUNT(*) FROM evenements WHERE utilisateur_id = u.id) evenements, COUNT(*) OVER () trouves
		FROM utilisateurs u WHERE instr(cherche, ?) ORDER BY id DESC LIMIT ${PAR_PAGE} OFFSET ?`,
		sansAccents(q),
	);
	return afficher(c, <ListeClients {...l} q={q} />);
});

admin.get("/clients/:id{[0-9]+}", async (c) => {
	const id = Number(c.req.param("id"));
	const u = await env.DB.prepare(`SELECT ${CLIENT} FROM utilisateurs WHERE id = ?`)
		.bind(id)
		.first<Client>();
	return u
		? afficher(c, <FicheClient u={u} {...await evenements(c, "u.id = ?", id)} />)
		: c.notFound();
});

admin.post("/clients/:id{[0-9]+}", async (c) => {
	const formule = texte((await c.req.parseBody()) as Formulaire, "formule");
	const u = Object.hasOwn(FORMULES, formule)
		? await env.DB.prepare("UPDATE utilisateurs SET formule = ? WHERE id = ? RETURNING prenom")
				.bind(formule, Number(c.req.param("id")))
				.first<{ prenom: string }>()
		: null;
	if (!u) {
		return c.notFound();
	}
	message(c, `${u.prenom} : formule ${FORMULES[formule].nom}.`);
	return c.redirect(c.req.path, 303);
});
