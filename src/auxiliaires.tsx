/** Les auxiliaires d'un carton : le créateur les ajoute, chacun arrive par son lien personnel. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { cles, DE_CE_CARTON, lireGere, monCarton, nomsEquipe, noter } from "./acces.ts";
import type { Gere, LigneJournal } from "./acces.ts";
import { DUREE_APPAREIL, reconnaitreAppareil } from "./comptes.tsx";
import { jeton, sansAccents } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { lireInvite, texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { Auxiliaires, Bienvenue, LienPerime } from "./vues/auxiliaires.tsx";
import type { Auxiliaire } from "./vues/auxiliaires.tsx";

type C = Context<Env>;

const MAX_AUXILIAIRES = 10;
/** Un téléphone, un ordinateur, une tablette : au-delà, le lien circule sans doute entre plusieurs personnes. */
const MAX_APPAREILS = 5;

/** Sous /evenements/:code/auxiliaires. Un auxiliaire y voit l'équipe et le journal, sans les liens des autres. */
export const auxiliaires = new Hono<Env>();

async function page(c: C, valeurs = { nom: "", telephone: "" }, erreurs: Erreurs = {}) {
	const {
		e,
		autres: [liste, journal],
	} = await lireGere(
		c,
		env.DB.prepare(
			`SELECT id, jeton, nom, telephone, rejoint_le, vu_le,
			(SELECT COUNT(*) FROM appareils WHERE auxiliaire_id = auxiliaires.id AND expire_le > ?4) appareils
			FROM auxiliaires WHERE ${DE_CE_CARTON} ORDER BY id`,
		).bind(...cles(c)),
		env.DB.prepare(
			`SELECT jour, auteur, action, nombre, noms, le FROM journal WHERE ${DE_CE_CARTON} ORDER BY le DESC LIMIT 60`,
		).bind(...cles(c)),
	);
	if (!e) {
		return c.notFound();
	}
	const equipe = liste.results as Array<Auxiliaire>;
	return afficher(
		c,
		<Auxiliaires
			e={e}
			equipe={e.auxiliaire_id ? equipe.map((a) => ({ ...a, jeton: "", telephone: "" })) : equipe}
			journal={journal.results as Array<LigneJournal>}
			origine={new URL(c.req.url).origin}
			max={MAX_AUXILIAIRES}
			valeurs={valeurs}
			erreurs={erreurs}
		/>,
		Object.keys(erreurs).length ? 422 : 200,
	);
}
auxiliaires.get("/", (c) => page(c));

auxiliaires.post("/", async (c) => {
	const e = await monCarton(c);
	if (!e) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		noms = nomsEquipe(e);
	const { i, erreurs } = lireInvite(
		texte(f, "nom").replaceAll(/\s+/g, " "),
		texte(f, "telephone"),
		"1",
		"",
		e.indicatif,
	);
	if (noms.length >= MAX_AUXILIAIRES) {
		erreurs["nom"] =
			`${MAX_AUXILIAIRES} auxiliaires au maximum. Retirez-en un pour en ajouter un autre.`;
	} else if (noms.some((n) => sansAccents(n) === sansAccents(i.nom))) {
		// Le journal les confondrait.
		erreurs["nom"] = "Vous avez déjà un auxiliaire de ce nom. Ajoutez son nom de famille.";
	}
	if (Object.keys(erreurs).length) {
		return page(c, i, erreurs);
	}
	const id = await env.DB.prepare(
		"INSERT INTO auxiliaires (evenement_id, jeton, nom, telephone) VALUES (?, ?, ?, ?) RETURNING id",
	)
		.bind(e.id, jeton(24), i.nom, i.telephone)
		.first<number>("id");
	message(c, `Le lien de ${i.nom} est prêt. Il ne reste qu'à l'envoyer.`);
	return c.redirect(`${c.req.path}#a${id}`, 303);
});

/** Un nouveau lien : l'ancien ne marche plus, et les appareils où il était ouvert n'ont plus accès au carton. */
auxiliaires.post("/:id{[0-9]+}/lien", async (c) => {
	const e = await monCarton(c),
		id = Number(c.req.param("id"));
	const nom =
		e &&
		(await env.DB.prepare(
			"UPDATE auxiliaires SET jeton = ?, rejoint_le = NULL, vu_le = NULL WHERE id = ? AND evenement_id = ? RETURNING nom",
		)
			.bind(jeton(24), id, e.id)
			.first<string>("nom"));
	if (!e || !nom) {
		return c.notFound();
	}
	await env.DB.prepare("DELETE FROM appareils WHERE auxiliaire_id = ?").bind(id).run();
	message(c, `Nouveau lien pour ${nom}. L'ancien ne marche plus.`);
	return c.redirect(`/evenements/${e.code}/auxiliaires#a${id}`, 303);
});

auxiliaires.post("/:id{[0-9]+}/retirer", async (c) => {
	const e = await monCarton(c);
	const nom =
		e &&
		(await env.DB.prepare("DELETE FROM auxiliaires WHERE id = ? AND evenement_id = ? RETURNING nom")
			.bind(Number(c.req.param("id")), e.id)
			.first<string>("nom"));
	if (!e || !nom) {
		return c.notFound();
	}
	message(c, `${nom} n'a plus accès à ce carton.`);
	return c.redirect(`/evenements/${e.code}/auxiliaires`, 303);
});

// ---------- Le lien personnel ----------

export interface Invitation extends Gere {
	auxiliaire: string;
	auxiliaire_id: number;
	rejoint_le: number | null;
	/** Nombre d'appareils où ce lien est ouvert. */
	appareils: number;
	/** Il l'est déjà sur celui-ci. */
	ici: number;
}
const lireLien = (c: C) =>
	env.DB.prepare(
		`SELECT e.*, formule, prenom createur, a.id auxiliaire_id, a.nom auxiliaire, a.nom equipe, rejoint_le,
		(SELECT COUNT(*) FROM appareils WHERE auxiliaire_id = a.id AND expire_le > ?2) appareils,
		EXISTS (SELECT 1 FROM appareils WHERE auxiliaire_id = a.id AND expire_le > ?2 AND empreinte = ?3) ici
		FROM auxiliaires a JOIN evenements e ON e.id = evenement_id JOIN utilisateurs u ON u.id = utilisateur_id
		WHERE a.jeton = ?1 AND supprime_par IS NULL`,
	)
		.bind(c.req.param("jeton") ?? "", Date.now(), c.var.appareil ?? "")
		.first<Invitation>();

/**
 * Le lien montre d'abord une page de bienvenue, et c'est son bouton qui donne l'accès : les robots qui visitent
 * un lien pour en montrer l'aperçu n'entrent donc pas. Ensuite, le même lien mène droit au carton.
 */
async function arriver(c: C, entrer: boolean) {
	c.header("X-Robots-Tag", "noindex");
	c.header("Cache-Control", "private, no-store");
	const a = await lireLien(c);
	if (!a) {
		return afficher(c, <LienPerime />, 410);
	}
	if (a.utilisateur_id === c.var.utilisateur?.id) {
		message(c, `Ce lien est pour ${a.auxiliaire} : envoyez-le-lui. Vous gérez déjà ce carton.`);
		return c.redirect(`/evenements/${a.code}/auxiliaires`, 303);
	}
	if (a.ici) {
		return c.redirect(`/evenements/${a.code}`, 303);
	}
	const plein = a.appareils >= MAX_APPAREILS;
	if (!entrer || plein) {
		return afficher(
			c,
			<Bienvenue a={a} plein={plein} origine={new URL(c.req.url).origin} />,
			plein ? 403 : 200,
		);
	}
	const maintenant = Date.now();
	await env.DB.batch([
		env.DB.prepare("DELETE FROM appareils WHERE expire_le < ?").bind(maintenant),
		env.DB.prepare("INSERT OR REPLACE INTO appareils VALUES (?, ?, ?)").bind(
			await reconnaitreAppareil(c),
			a.auxiliaire_id,
			maintenant + DUREE_APPAREIL,
		),
		env.DB.prepare(
			"UPDATE auxiliaires SET rejoint_le = COALESCE(rejoint_le, ?1), vu_le = ?1 WHERE id = ?2",
		).bind(maintenant, a.auxiliaire_id),
	]);
	if (!a.rejoint_le) {
		await noter(a, "rejoint");
	}
	message(c, `Bienvenue ${a.auxiliaire}. Vous gérez maintenant ce carton avec ${a.createur}.`);
	return c.redirect(`/evenements/${a.code}`, 303);
}
/** Sous /auxiliaire : l'adresse que le créateur envoie. */
export const lienAuxiliaire = new Hono<Env>();
lienAuxiliaire.get("/:jeton", (c) => arriver(c, false));
lienAuxiliaire.post("/:jeton", (c) => arriver(c, true));
