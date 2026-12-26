/** « Ma galerie photos » : quatre places au plus, à part de la couverture. Réservée aux forfaits payants. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { acteur, monEvenement, noter } from "./acces.ts";
import type { Gere } from "./acces.ts";
import { tropDEnvois } from "./comptes.tsx";
import {
	EN_ATTENTE,
	lireEnvoi,
	preparer,
	PREMIERE,
	raison,
	Refus,
	servir,
	taille,
} from "./fichiers.ts";
import type { Envoi } from "./fichiers.ts";
import { DROITS, peut } from "./forfaits.ts";
import { lireReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { PageGalerie } from "./vues/galerie.tsx";

type C = Context<Env>;

export const PLACES = 4;
export const TITRE_GALERIE = "Notre galerie";
export const MAX_TITRE = 60;
/** Les quatre places, dans l'ordre. Une place vide vaut null. */
export type Places = Array<string | null>;

export const PLEINE = `Votre galerie contient déjà ${PLACES} photos, c'est le maximum. Remplacez-en une.`;
const ABSENTE = "Cette photo n'est plus dans la galerie. Rechargez la page.";

/** Met une photo à sa place, ou à la première libre. */
export function placer(p: Places, id: string, position: number | null): Places {
	const n = position ?? p.indexOf(null) + 1;
	if (n < 1) {
		throw new Refus(PLEINE);
	}
	if (!Number.isInteger(n) || n > PLACES) {
		throw new Refus(`La galerie compte ${PLACES} places.`);
	}
	return p.with(n - 1, id);
}
/** Le nouvel ordre doit contenir les mêmes photos, ni plus ni moins. */
export function ordonner(p: Places, ordre: Places): Places {
	const cle = (x: Places) =>
		x
			.filter((id) => id !== null)
			.toSorted((a, b) => (a < b ? -1 : 1))
			.join();
	if (ordre.length > PLACES || cle(ordre) !== cle(p)) {
		throw new Refus("La galerie a changé entre-temps. Rechargez la page.");
	}
	return Array.from({ length: PLACES }, (_, n) => ordre[n] ?? null);
}
export function enlever(p: Places, id: string): Places {
	if (!p.includes(id)) {
		throw new Refus(ABSENTE);
	}
	return p.map((x) => (x === id ? null : x));
}

export async function lirePlaces(evenement: number): Promise<Places> {
	const { results } = await env.DB.prepare(
		"SELECT position, fichier_id FROM galerie_photos WHERE evenement_id = ?",
	)
		.bind(evenement)
		.all<{ position: number; fichier_id: string }>();
	const p: Places = Array.from({ length: PLACES }, () => null);
	for (const x of results) {
		p[x.position - 1] = x.fichier_id;
	}
	return p;
}
/**
 * Écrit les quatre places d'un coup. La base ne garde que des fichiers rattachés à ce carton, et rien si le forfait
 * ne comprend pas la galerie : la règle tient même si l'appelant l'a oubliée.
 */
export const ecrirePlaces = (evenement: number, p: Places) => [
	env.DB.prepare("DELETE FROM galerie_photos WHERE evenement_id = ?").bind(evenement),
	env.DB.prepare(
		`INSERT INTO galerie_photos (evenement_id, position, fichier_id) SELECT ?1, key + 1, value FROM json_each(?2)
		WHERE value IS NOT NULL AND value IN (SELECT id FROM fichiers WHERE evenement_id = ?1)
		AND EXISTS (SELECT 1 FROM evenements WHERE id = ?1 AND instr(droits, '"galerie"'))`,
	).bind(evenement, JSON.stringify(p)),
];
/**
 * Efface pour de bon les photos du client qui ne servent plus : ni sur le carton, ni dans une version gardée. Les dernières
 * photos de première page attendent un jour, dans un formulaire peut-être encore ouvert.
 */
export const effacerInutiles = (evenement: number) =>
	env.DB.prepare(
		`DELETE FROM fichiers WHERE evenement_id = ?1 AND origine = 'client'
		AND id NOT IN (SELECT fichier_id FROM galerie_photos WHERE evenement_id = ?1)
		AND NOT EXISTS (SELECT 1 FROM evenements WHERE id = ?1 AND fichiers.id IN (portrait_id, silhouette_id))
		AND (dossier <> '${PREMIERE}' OR cree_le < ?2 OR id NOT IN (SELECT id FROM fichiers
			WHERE evenement_id = ?1 AND dossier = '${PREMIERE}' ORDER BY cree_le DESC, rowid DESC LIMIT ${EN_ATTENTE}))
		AND NOT EXISTS (SELECT 1 FROM versions WHERE evenement_id = ?1 AND (instr(contenu, fichiers.id) OR instr(etapes, fichiers.id)))`,
	).bind(evenement, Date.now() - 86_400_000);

export const galerie = new Hono<Env>();

const base = (e: Gere) => `/evenements/${e.code}/galerie`;
/** Donne le carton de l'adresse, si cette personne le gère et si son forfait comprend la galerie. */
const avec = (suite: (c: C, e: Gere) => Promise<Response>) => async (c: C) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	if (peut(e, "galerie")) {
		return suite(c, e);
	}
	// Les envois faits par la page attendent une phrase ; le reste mène aux forfaits.
	if (c.req.path.endsWith("/photos") || c.req.path.endsWith("/ordre")) {
		return c.text("La galerie est comprise dans les forfaits payants.", 403);
	}
	message(c, `« ${DROITS.galerie} » n'est pas compris dans votre forfait actuel.`, true);
	return c.redirect(`/evenements/${e.code}/forfait`, 303);
};

galerie.get(
	"/",
	avec(async (c, e) => {
		const [places, r] = await Promise.all([lirePlaces(e.id), lireReglages()]);
		return afficher(c, <PageGalerie e={e} places={places} poidsMax={r.photo_max} />);
	}),
);

/** Ajoute une photo, ou remplace celle d'une place. Envoi fait par public/js/cadres.js. */
export async function recevoirPhoto(
	c: C,
	places: Places,
	enregistrer: (envoi: Envoi, mettre: (id: string) => Places) => Promise<string>,
): Promise<Response> {
	try {
		const { envoi, champs } = await lireEnvoi(c),
			saisie = champs.get("position"),
			position = saisie ? Number(saisie) : null;
		placer(places, "", position); // refuse une galerie pleine avant tout travail
		return c.json({ id: await enregistrer(envoi, (id) => placer(places, id, position)) });
	} catch (error) {
		return c.text(raison(error), 422);
	}
}
galerie.post(
	"/photos",
	avec(async (c, e) => {
		if (await tropDEnvois(c)) {
			return c.text("Trop d'envois. Patientez une minute.", 429);
		}
		return recevoirPhoto(c, await lirePlaces(e.id), async (envoi, mettre) => {
			const { fichier, requete } = preparer(envoi, {
				origine: "client",
				auteur: acteur(e),
				evenement_id: e.id,
			});
			await env.DB.batch([
				requete,
				...ecrirePlaces(e.id, mettre(fichier.id)),
				effacerInutiles(e.id),
			]);
			await noter(e, "galerie");
			return fichier.id;
		});
	}),
);

/** L'ordre envoyé par la page : quatre identifiants séparés par des virgules, vides pour les places libres. */
export const lireOrdre = (f: Formulaire): Places =>
	texte(f, "ordre")
		.split(",")
		.map((x) => x || null);

galerie.post(
	"/ordre",
	avec(async (c, e) => {
		const ordre = lireOrdre((await c.req.parseBody()) as Formulaire);
		try {
			await env.DB.batch(ecrirePlaces(e.id, ordonner(await lirePlaces(e.id), ordre)));
			return c.body(null, 204);
		} catch (error) {
			return c.text(raison(error), 409);
		}
	}),
);

galerie.post(
	"/retirer",
	avec(async (c, e) => {
		const id = texte((await c.req.parseBody()) as Formulaire, "photo");
		try {
			await env.DB.batch([
				...ecrirePlaces(e.id, enlever(await lirePlaces(e.id), id)),
				effacerInutiles(e.id),
			]);
			await noter(e, "galerie");
			message(c, "Photo supprimée.");
		} catch (error) {
			message(c, raison(error), true);
		}
		return c.redirect(base(e), 303);
	}),
);

galerie.post(
	"/",
	avec(async (c, e) => {
		const f = (await c.req.parseBody()) as Formulaire,
			titre = texte(f, "titre") || TITRE_GALERIE,
			active = texte(f, "active") ? 1 : 0;
		if (titre.length > MAX_TITRE) {
			message(c, `Le titre compte ${MAX_TITRE} caractères au maximum.`, true);
			return c.redirect(base(e), 303);
		}
		await env.DB.prepare("UPDATE evenements SET galerie_titre = ?, galerie_active = ? WHERE id = ?")
			.bind(titre, active, e.id)
			.run();
		await noter(e, "galerie");
		message(
			c,
			active
				? "Enregistré. Vos invités voient la galerie sur votre carton."
				: "Enregistré. La galerie reste cachée à vos invités.",
		);
		return c.redirect(base(e), 303);
	}),
);

/** Les images de la page de gestion : seulement pour qui gère ce carton. */
galerie.get("/photos/:id", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const image = await env.DB.prepare(
		`SELECT ${taille(c)} image FROM fichiers WHERE id = ? AND id IN (SELECT fichier_id FROM galerie_photos WHERE evenement_id = ?)`,
	)
		.bind(c.req.param("id"), e.id)
		.first<string>("image");
	return servir(c, image, "private, max-age=3600");
});
