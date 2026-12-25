/** Administration : les événements et les comptes de tous les clients, pour le propriétaire du site. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import type { Gere } from "./acces.ts";
import { adminCommandes } from "./admin-commandes.tsx";
import { bibliotheque } from "./bibliotheque.tsx";
import { changerProduction, lireDossier } from "./commandes.ts";
import { exigerAdmin, exigerCompte } from "./comptes.tsx";
import { garderApercu, numeroPage, STATS } from "./evenements.tsx";
import { FORMULES, sansAccents } from "./modele.ts";
import type { Evenement, Stats } from "./modele.ts";
import { lireReglages, MAX_PAIEMENT, PHOTO_MAX } from "./reglages.ts";
import type { Reglages } from "./reglages.ts";
import { typeImage } from "./public.tsx";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { etatPaiement } from "./saspay.ts";
import { cleAffiche } from "./themes.ts";
import {
	FicheClient,
	FicheEvenement,
	ListeClients,
	ListeEvenements,
	ListePhotos,
	PageReglages,
	PosePhoto,
} from "./vues/admin.tsx";
import type { Client, LigneClient, LigneEvenement, Liste, ResumeCommande } from "./vues/admin.tsx";

type C = Context<Env>;

export const admin = new Hono<Env>();
admin.use(exigerCompte, exigerAdmin);
admin.route("/", adminCommandes);
admin.route("/bibliotheque", bibliotheque);

const PAR_PAGE = 50;
async function lister<T>(
	c: C,
	requete: string,
	valeurs: Array<string | number>,
	page = numeroPage(c),
): Promise<Liste<T>> {
	const { results } = await env.DB.prepare(requete)
		.bind(...valeurs, (page - 1) * PAR_PAGE)
		.all<T & { trouves: number }>();
	if (!results.length && page > 1) {
		return lister(c, requete, valeurs, 1); // la liste a raccourci
	}
	const trouves = results[0]?.trouves ?? 0;
	return { lignes: results, trouves, page, pages: Math.max(1, Math.ceil(trouves / PAR_PAGE)) };
}

/** Les plus récents d'abord. Les invités ne sont comptés que pour la page montrée : chaque ligne lue compte dans l'offre gratuite. */
const evenements = (
	c: C,
	condition: string,
	valeurs: Array<string | number>,
	ordre = "e.id DESC",
) =>
	lister<LigneEvenement>(
		c,
		`SELECT l.*, (SELECT COUNT(*) FROM invites WHERE evenement_id = l.id) invites FROM (
			SELECT e.id, code, e.titre, date, lieu, publie, modele, photo_demandee_le, photo_posee_le,
				photo_modele, production, c.id commande, prenom, email, COUNT(*) OVER () trouves, ROW_NUMBER() OVER (ORDER BY ${ordre}) rang
			FROM evenements e JOIN utilisateurs u ON u.id = e.utilisateur_id LEFT JOIN commandes c ON c.evenement_id = e.id WHERE ${condition}
			ORDER BY rang LIMIT ${PAR_PAGE} OFFSET ?
		) l ORDER BY rang`,
		valeurs,
	);

/** Le message WhatsApp d'un client peut être collé en entier : sa référence suffit. */
const recherche = (c: C) => {
	const q = (c.req.query("q") ?? "").trim();
	return /référence\s*:\s*([a-z0-9]{10})/i.exec(q)?.[1] ?? q.slice(0, 60);
};

/** Un montage attend le propriétaire du site, ou la photo est cadrée pour le modèle d'avant. */
const PHOTO_ATTENDUE = `(production IN ('attente', 'recue', 'en_cours', 'termine')
	OR (modele LIKE 'affiche-%' AND photo_posee_le IS NOT NULL AND photo_modele <> modele))`;

admin.get("/", async (c) => {
	const q = recherche(c);
	const [l, photos] = await Promise.all([
		evenements(c, "instr(code || ' ' || e.cherche || ' ' || u.cherche, ?)", [sansAccents(q)]),
		env.DB.prepare(
			`SELECT COUNT(*) n FROM evenements e JOIN commandes c ON c.evenement_id = e.id WHERE ${PHOTO_ATTENDUE}`,
		).first<number>("n"),
	]);
	return afficher(c, <ListeEvenements {...l} q={q} photos={photos ?? 0} />);
});

/** Les forfaits prioritaires d'abord, puis les demandes les plus anciennes. */
admin.get("/photos", async (c) =>
	afficher(
		c,
		<ListePhotos
			{...await evenements(
				c,
				PHOTO_ATTENDUE,
				[],
				"instr(droits, '\"priorite\"') = 0, photo_demandee_le, e.id",
			)}
		/>,
	),
);

admin.get("/evenements/:code", async (c) => {
	const code = c.req.param("code");
	const [evenement, stats] = await env.DB.batch([
		env.DB.prepare(
			`SELECT e.*, prenom, email, formule, c.id commande, forfait_nom, paiement, c.prix, production, (SELECT group_concat(nom, ', ') FROM auxiliaires WHERE evenement_id = e.id) equipe
			FROM evenements e JOIN utilisateurs u ON u.id = e.utilisateur_id JOIN commandes c ON c.evenement_id = e.id WHERE code = ?`,
		).bind(code),
		env.DB.prepare(
			`SELECT ${STATS} FROM invites i WHERE evenement_id = (SELECT id FROM evenements WHERE code = ?)`,
		).bind(code),
	]);
	const e = evenement.results[0] as
		| (Evenement & Client & Pick<Gere, "equipe" | "supprime_par"> & ResumeCommande)
		| undefined;
	return e ? afficher(c, <FicheEvenement e={e} s={stats.results[0] as Stats} />) : c.notFound();
});

const evenementDe = (c: C) =>
	env.DB.prepare("SELECT * FROM evenements WHERE code = ?")
		.bind(c.req.param("code") ?? "")
		.first<Evenement>();

/** Retire la photo du carton. L'étape du montage se règle à part, dans la commande. */
admin.post("/evenements/:code/suivi", async (c) => {
	const e = await evenementDe(c),
		choix = texte((await c.req.parseBody()) as Formulaire, "photo");
	if (!e || choix !== "retirer") {
		return c.notFound();
	}
	const { commande } = await lireDossier(e.id);
	await env.DB.batch([
		env.DB.prepare(
			"UPDATE evenements SET photo_posee_le = NULL, photo_modele = '', modifie_le = ? WHERE id = ?",
		).bind(Date.now(), e.id),
		env.DB.prepare("DELETE FROM photos WHERE evenement_id = ?").bind(e.id),
	]);
	message(c, "La photo n'est plus sur le carton.");
	return c.redirect(`/admin/commandes/${commande.id}`, 303);
});

admin.get("/evenements/:code/photo", async (c) => {
	const e = await evenementDe(c);
	return e && cleAffiche(e.modele) ? afficher(c, <PosePhoto e={e} />) : c.notFound();
});
/** Le calque terminé, dessiné par le navigateur (public/js/pose.js) : la photo du client à sa place, sur fond transparent. */
admin.post("/evenements/:code/photo", async (c) => {
	const e = await evenementDe(c);
	if (!e) {
		return c.notFound();
	}
	const o = new Uint8Array(await c.req.arrayBuffer());
	if (!typeImage(o)) {
		return c.text("Image refusée.", 422);
	}
	if (c.req.query("modele") !== e.modele) {
		return c.text("Le client vient de changer de modèle. Rechargez la page.", 409);
	}
	const version = Date.now(),
		{ commande } = await lireDossier(e.id);
	await env.DB.batch([
		env.DB.prepare("INSERT OR REPLACE INTO photos VALUES (?, ?)").bind(e.id, o.toBase64()),
		env.DB.prepare(
			"UPDATE evenements SET photo_posee_le = ?1, photo_modele = modele, modifie_le = ?1 WHERE id = ?2",
		).bind(version, e.id),
		...(commande.production === "termine"
			? []
			: changerProduction(commande.id, "termine", c.var.utilisateur!.prenom)),
	]);
	message(
		c,
		"La photo est sur le carton. Passez à « Montage envoyé au client » pour qu'il le valide.",
	);
	return c.json({ version, commande: commande.id });
});
admin.post("/evenements/:code/apercu-lien", async (c) => garderApercu(c, await evenementDe(c)));

const CLIENT =
	"id, prenom, email, formule, date(cree_le / 1000, 'unixepoch', '+1 hour') inscription"; // heure de Douala

admin.get("/clients", async (c) => {
	const q = recherche(c);
	const l = await lister<LigneClient>(
		c,
		`SELECT ${CLIENT}, (SELECT COUNT(*) FROM evenements WHERE utilisateur_id = u.id) evenements, COUNT(*) OVER () trouves
		FROM utilisateurs u WHERE instr(cherche, ?) ORDER BY id DESC LIMIT ${PAR_PAGE} OFFSET ?`,
		[sansAccents(q)],
	);
	return afficher(c, <ListeClients {...l} q={q} />);
});

admin.get("/clients/:id{[0-9]+}", async (c) => {
	const id = Number(c.req.param("id"));
	const u = await env.DB.prepare(`SELECT ${CLIENT} FROM utilisateurs WHERE id = ?`)
		.bind(id)
		.first<Client>();
	return u
		? afficher(c, <FicheClient u={u} {...await evenements(c, "u.id = ?", [id])} />)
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

const pageReglages = (c: C, r: Reglages, erreurs: Erreurs = {}) =>
	afficher(
		c,
		<PageReglages
			r={r}
			erreurs={erreurs}
			enLigne={etatPaiement()}
			origine={new URL(c.req.url).origin}
		/>,
		Object.keys(erreurs).length ? 422 : 200,
	);
admin.get("/reglages", async (c) => pageReglages(c, await lireReglages()));
admin.post("/reglages", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire,
		r: Reglages = {
			paiement: texte(f, "paiement"),
			acompte: Number(texte(f, "acompte")),
			photo_max: Number(texte(f, "photo_max") || PHOTO_MAX),
		},
		erreurs: Erreurs = {};
	if (r.paiement.length > MAX_PAIEMENT) {
		erreurs["paiement"] = `${MAX_PAIEMENT} caractères au maximum.`;
	}
	if (!Number.isInteger(r.acompte) || r.acompte < 10 || r.acompte > 100) {
		erreurs["acompte"] = "Entre 10 et 100.";
	}
	if (!Number.isInteger(r.photo_max) || r.photo_max < 1 || r.photo_max > 20) {
		erreurs["photo_max"] = "Entre 1 et 20.";
	}
	if (Object.keys(erreurs).length) {
		return pageReglages(c, r, erreurs);
	}
	await env.DB.batch(
		Object.entries(r).map(([cle, valeur]) =>
			env.DB.prepare("INSERT OR REPLACE INTO reglages VALUES (?, ?)").bind(cle, String(valeur)),
		),
	);
	message(c, "Réglages enregistrés. Vos clients les voient déjà.");
	return c.redirect("/admin/reglages", 303);
});
