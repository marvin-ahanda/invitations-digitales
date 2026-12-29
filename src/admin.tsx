/** Administration : les événements et les comptes de tous les clients, pour le propriétaire du site. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import type { Gere } from "./acces.ts";
import { adminCommandes } from "./admin-commandes.tsx";
import { assistants } from "./assistants.tsx";
import { bibliotheque } from "./bibliotheque.tsx";
import { lireDoublons, trancherDoublon } from "./doublons.ts";
import { exigerAdmin, exigerCompte, noterClient, ouvrirAcces } from "./comptes.tsx";
import { adminCreations } from "./creations/admin.tsx";
import { aTraiter } from "./creations/liste.ts";
import { exportations } from "./exportations.tsx";
import { garderApercu, numeroPage, STATS } from "./evenements.tsx";
import { FORMULES, sansAccents } from "./modele.ts";
import type { Evenement, Stats } from "./modele.ts";
import { ecrireReglages, lireReglages, PHOTO_MAX, PROMO } from "./reglages.ts";
import { accorder, adminOfferts, reprendre } from "./offerts.tsx";
import { adminPromos } from "./promos.tsx";
import type { Reglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { etatPaiement } from "./saspay.ts";
import { CONDITION_A_FAIRE, studio } from "./studio.tsx";
import {
	FicheClient,
	FicheEvenement,
	ListeClients,
	ListeDoublons,
	ListeEvenements,
	PageReglages,
} from "./vues/admin.tsx";
import type { Client, LigneClient, LigneEvenement, Liste, ResumeCommande } from "./vues/admin.tsx";

type C = Context<Env>;

export const admin = new Hono<Env>();
admin.use(exigerCompte, exigerAdmin);
admin.route("/", adminCommandes);
admin.route("/creations", adminCreations);
/** L'ancienne page « Musique et vidéo ». */
admin.get("/musique-video", (c) => c.redirect("/admin/creations", 301));
admin.route("/bibliotheque", bibliotheque);
admin.route("/studio", studio);
admin.route("/promos", adminPromos);
admin.route("/offerts", adminOfferts);
admin.route("/assistants", assistants);
admin.route("/export", exportations);

const FILTRES_DOUBLONS = { a_voir: ["refuse", "suspect"], autorises: ["autorise"], tous: [] };
admin.get("/doublons", async (c) => {
	const q = c.req.query("filtre") ?? "",
		filtre = q in FILTRES_DOUBLONS ? (q as keyof typeof FILTRES_DOUBLONS) : "a_voir",
		page = numeroPage(c),
		lignes = await lireDoublons(FILTRES_DOUBLONS[filtre], page, PAR_PAGE),
		trouves = lignes[0]?.trouves ?? 0;
	return afficher(
		c,
		<ListeDoublons
			lignes={lignes}
			trouves={trouves}
			page={page}
			pages={Math.max(1, Math.ceil(trouves / PAR_PAGE))}
			filtre={filtre}
		/>,
	);
});
admin.post("/doublons/:id{[0-9]+}", async (c) => {
	const choix = texte((await c.req.parseBody()) as Formulaire, "statut");
	if (choix !== "autorise" && choix !== "refuse" && choix !== "vu") {
		return c.notFound();
	}
	if (!(await trancherDoublon(Number(c.req.param("id")), choix))) {
		return c.notFound();
	}
	message(
		c,
		{
			autorise: "Autorisé. Dites à ce client d'enregistrer de nouveau son carton.",
			refuse: "L'autorisation est retirée.",
			vu: "Classé.",
		}[choix],
	);
	return c.redirect("/admin/doublons", 303);
});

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
			SELECT e.id, code, e.titre, date, lieu, publie, modele, photo_demandee_le, calque_id, couverture_id, droits,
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

admin.get("/", async (c) => {
	const q = recherche(c);
	const [l, photos, creations] = await Promise.all([
		evenements(c, "instr(code || ' ' || e.cherche || ' ' || u.cherche, ?)", [sansAccents(q)]),
		env.DB.prepare(
			`SELECT COUNT(*) n FROM evenements e JOIN commandes c ON c.evenement_id = e.id WHERE ${CONDITION_A_FAIRE}`,
		).first<number>("n"),
		aTraiter(),
	]);
	return afficher(c, <ListeEvenements {...l} q={q} photos={photos ?? 0} creations={creations} />);
});

/** L'ancienne page des photos est devenue le Studio. */
admin.get("/photos", (c) => c.redirect("/admin/studio?raccourci=a_faire", 301));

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

admin.get("/evenements/:code/photo", (c) =>
	c.redirect(`/admin/studio/${c.req.param("code")}/photo`, 301),
);
admin.post("/evenements/:code/apercu-lien", async (c) => garderApercu(c, await evenementDe(c)));

const CLIENT =
	"id, prenom, email, telephone, formule, admin, desactive_le, date(cree_le / 1000, 'unixepoch', '+1 hour') inscription"; // heure de Douala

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
	const f = (await c.req.parseBody()) as Formulaire,
		formule = texte(f, "formule");
	if (f["telephone"] !== undefined) {
		const bon = await noterClient(Number(c.req.param("id")), { telephone: texte(f, "telephone") });
		message(c, bon ? "Numéro enregistré." : "Ce numéro n'est pas valable.", !bon);
		return c.redirect(c.req.path, 303);
	}
	const acces = texte(f, "acces");
	if (acces) {
		const nom = await ouvrirAcces(Number(c.req.param("id")), acces === "oui");
		if (!nom) {
			return c.notFound();
		}
		message(c, `${nom} : compte ${acces === "oui" ? "réactivé" : "désactivé"}.`);
		return c.redirect(c.req.path, 303);
	}
	const u = Object.hasOwn(FORMULES, formule)
		? await env.DB.prepare("SELECT prenom, email FROM utilisateurs WHERE id = ?")
				.bind(Number(c.req.param("id")))
				.first<{ prenom: string; email: string }>()
		: null;
	if (!u) {
		return c.notFound();
	}
	await (formule === "pro" ? accorder(u.email, c.var.utilisateur!.prenom) : reprendre(u.email));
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
			...(await lireReglages()),
			paiement: texte(f, "paiement"),
			acompte: Number(texte(f, "acompte")),
			photo_max: Number(texte(f, "photo_max") || PHOTO_MAX),
			promo_reduction: Number(texte(f, "promo_reduction") || PROMO),
			promo_commission: Number(texte(f, "promo_commission") || PROMO),
		},
		erreurs = await ecrireReglages(r);
	if (Object.keys(erreurs).length) {
		return pageReglages(c, r, erreurs);
	}
	message(c, "Réglages enregistrés. Vos clients les voient déjà.");
	return c.redirect("/admin/reglages", 303);
});
