/** Le livre d'or : après la fête, les invités venus laissent un mot. L'organisateur les lit, les choisit et les imprime. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { cles, DE_CE_CARTON, lireGere, monEvenement, noter } from "./acces.ts";
import type { Gere } from "./acces.ts";
import { prevenirClient } from "./alertes.tsx";
import { tropDeReponses } from "./comptes.tsx";
import { DROITS, peut } from "./forfaits.ts";
import {
	debut,
	instant,
	jourSuivant,
	lienWhatsapp,
	numeroWhatsapp,
	titreComplet,
	ton,
} from "./modele.ts";
import type { Evenement, Invite } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { LivreImprime, PageLivre } from "./vues/livre.tsx";

type C = Context<Env>;

export const MAX_MOT = 1000,
	MAX_SIGNATURE = 80,
	/** Les invités écrivent pendant soixante jours. */
	JOURS_OUVERTS = 60,
	/** Mots montrés sur le carton : au-delà, la page de l'invité serait trop longue. */
	MAX_MONTRES = 12;

/** Le livre s'ouvre seul le lendemain à 8 h : le site ne connaît que l'heure où la fête commence. */
const lendemain = (e: Evenement) => instant(jourSuivant(e.date), "08:00", e.fuseau);
export const fermeture = (e: Evenement) => lendemain(e) + JOURS_OUVERTS * 86_400_000;
export type EtatLivre = "avant" | "ouvert" | "clos";
/** Une ouverture décidée avant que la date change ne vaut plus : elle ne peut pas précéder la fête. */
export function etatLivre(e: Evenement, t = Date.now()): EtatLivre {
	const avance = e.livre_ouvert_le && e.livre_ouvert_le >= debut(e) ? e.livre_ouvert_le : Infinity;
	return t < Math.min(avance, lendemain(e)) ? "avant" : t < fermeture(e) ? "ouvert" : "clos";
}

/** Il a dit qu'il venait, ou il est passé à l'entrée. */
export const estVenu = (i: Pick<Invite, "reponse" | "arrives">) =>
	i.reponse === "oui" || i.arrives > 0;
const VENU = "(reponse = 'oui' OR arrives > 0)";
/** Un mot par personne venue avec cette invitation. */
export const motsPermis = (i: Pick<Invite, "presents" | "arrives">) =>
	Math.max(1, i.presents, i.arrives);

/** Comment le livre s'appelle et ce qu'il demande, selon l'événement. */
export function parler(e: Evenement) {
	const t = ton(e);
	if (t === "hommage") {
		return {
			nom: "Livre de condoléances",
			invitation: "Laissez à la famille un mot, un souvenir, une pensée. Elle le gardera.",
			bouton: "Laisser mon mot",
			lecture: "Votre mot est remis à la famille. Elle peut choisir de le montrer ici.",
			merci: "Merci. Votre mot est remis à la famille.",
			remerciement:
				"Bonjour {nom},\n\nMerci d'avoir été à nos côtés : {titre}.\nSi vous le souhaitez, laissez un mot dans le livre de condoléances :\n{lien}",
		};
	}
	return {
		nom: "Livre d'or",
		invitation:
			t === "mariage"
				? "Vos félicitations, un souvenir de la fête, un vœu pour la suite : votre mot sera gardé précieusement."
				: e.type === "professionnel"
					? "Dites-nous ce que vous avez pensé de ce moment : votre mot sera gardé avec soin."
					: "Un souvenir de la fête, un vœu, un merci : votre mot sera gardé précieusement.",
		bouton: "Signer le livre d'or",
		lecture: "Votre mot est remis aux organisateurs. Ils peuvent choisir de le montrer ici.",
		merci: "Merci, votre mot est dans le livre d'or.",
		remerciement:
			"Bonjour {nom},\n\nMerci d'avoir été des nôtres : {titre}.\nLaissez-nous un mot dans notre livre d'or, nous le garderons précieusement :\n{lien}",
	};
}

export interface Mot {
	id: number;
	signature: string;
	texte: string;
	masque: number;
	montre: number;
	cree_le: number;
	/** L'invité au bout du lien, s'il est encore dans la liste. */
	invite: string | null;
}
/** Un mot déjà écrit avec ce lien : [numéro, signature, texte]. */
export type MotEcrit = [id: number, signature: string, texte: string];

// ---------- Du côté de l'invité ----------

/** Ce que le carton doit savoir du livre. */
export interface LivreInvite {
	etat: EtatLivre;
	/** Les mots choisis par l'organisateur. */
	montres: Array<[signature: string, texte: string]>;
	/** Ceux de cet invité. */
	siens: Array<MotEcrit>;
	erreurs?: Erreurs;
	valeurs?: Record<string, string>;
}
/** À ajouter aux colonnes d'un événement, et à celles d'un invité : tout se lit en un seul aller-retour. */
export const MONTRES = `(SELECT json_group_array(json_array(signature, texte)) FROM (SELECT signature, texte FROM livre_or
	WHERE evenement_id = evenements.id AND montre AND NOT masque ORDER BY id LIMIT ${MAX_MONTRES})) montres`;
export const SIENS = `(SELECT json_group_array(json_array(id, signature, texte)) FROM (SELECT id, signature, texte
	FROM livre_or WHERE invite_id = invites.id ORDER BY id)) siens`;

/** Le livre d'un carton, ou rien : forfait sans livre, fête à venir, ou rien à montrer. */
export function livreInvite(
	e: Evenement & { montres: string },
	i: (Invite & { siens: string }) | null,
): LivreInvite | null {
	if (!peut(e, "livre_or")) {
		return null;
	}
	const etat = etatLivre(e),
		montres = JSON.parse(e.montres) as LivreInvite["montres"];
	return etat === "avant" || (!montres.length && (etat === "clos" || (i && !estVenu(i))))
		? null
		: { etat, montres, siens: i ? (JSON.parse(i.siens) as Array<MotEcrit>) : [] };
}

/** Écrit le mot d'un invité. Rend ce qui ne va pas, ou rien. */
export async function ecrire(
	c: C,
	e: Evenement,
	i: Invite,
	v: { signature: string; texte: string },
): Promise<Erreurs | null> {
	const erreurs: Erreurs = {};
	if (!v.signature || v.signature.length > MAX_SIGNATURE) {
		erreurs["signature"] = `Signez en ${MAX_SIGNATURE} caractères au plus.`;
	}
	if (v.texte.length < 2 || v.texte.length > MAX_MOT) {
		erreurs["texte"] = v.texte
			? `Entre 2 et ${MAX_MOT} caractères.`
			: "Écrivez votre mot avant de l'envoyer.";
	}
	if (Object.keys(erreurs).length) {
		return erreurs;
	}
	if (await tropDeReponses(c, e.code, i.jeton)) {
		return { texte: "Trop d'envois. Patientez une minute." };
	}
	const le = Date.now();
	// La base compte elle-même : deux envois au même instant ne dépassent pas la limite, et un envoi répété ne compte qu'une fois.
	const [ajout, recents] = await env.DB.batch([
		env.DB.prepare(
			`INSERT INTO livre_or (evenement_id, invite_id, signature, texte, cree_le) SELECT ?1, ?2, ?3, ?4, ?5
			WHERE (SELECT COUNT(*) FROM livre_or WHERE invite_id = ?2) < ?6
			AND NOT EXISTS (SELECT 1 FROM livre_or WHERE invite_id = ?2 AND texte = ?4)`,
		).bind(e.id, i.id, v.signature, v.texte, le, motsPermis(i)),
		env.DB.prepare(
			`SELECT (SELECT COUNT(*) FROM livre_or WHERE evenement_id = ?1 AND cree_le > ?2) jour,
			EXISTS (SELECT 1 FROM livre_or WHERE invite_id = ?3 AND texte = ?4) ecrit`,
		).bind(e.id, le - 86_400_000, i.id, v.texte),
	]);
	const r = recents.results[0] as { jour: number; ecrit: number };
	if (!r.ecrit) {
		return { texte: "Tous les mots prévus pour cette invitation sont déjà écrits." };
	}
	if (ajout.meta.changes) {
		const origine = new URL(c.req.url).origin,
			{ nom } = parler(e);
		c.executionCtx.waitUntil(
			prevenirClient(
				e.utilisateur_id,
				{
					titre: `${v.signature} vous a laissé un mot`,
					texte: `${e.titre}\n« ${v.texte.slice(0, 200)} »`,
					url: `/evenements/${e.code}/livre-d-or`,
					sujet: `l${i.id}`,
				},
				`${nom} : un nouveau mot, ${e.titre}`,
				origine,
				// Un e-mail par jour au plus : l'offre gratuite en compte cent pour tout le site.
				r.jour === 1,
			).catch((error: unknown) => console.error(error)),
		);
	}
	return null;
}
/** Un invité reprend son mot, tant que le livre est ouvert. */
export const reprendre = (i: Invite, id: string) =>
	env.DB.prepare("DELETE FROM livre_or WHERE id = ? AND invite_id = ?").bind(id, i.id).run();

// ---------- Du côté de l'organisateur ----------

export const livre = new Hono<Env>();
const base = (e: Gere) => `/evenements/${e.code}/livre-d-or`;

function reserve(c: C, e: Gere): Response | null {
	if (peut(e, "livre_or")) {
		return null;
	}
	message(c, `« ${DROITS.livre_or} » n'est pas compris dans votre forfait actuel.`, true);
	return c.redirect(`/evenements/${e.code}/forfait`, 303);
}

export const VUES = { "": "NOT masque", montres: "montre AND NOT masque", masques: "masque" };
export type VueLivre = keyof typeof VUES;
const PAR_PAGE = 50,
	/** Invités à remercier montrés à la fois : ceux qui restent remontent quand les premiers le sont. */
	A_REMERCIER = 60,
	/** Mots par volume imprimé : au-delà, dessiner la page dépasserait le calcul permis. */
	PAR_VOLUME = 200;
const numeroPage = (c: C) => Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1);

/** Un invité venu, à remercier. */
export interface Venu {
	id: number;
	nom: string;
	telephone: string;
	merci_le: number | null;
	ecrits: number;
}
export interface Comptes {
	recus: number;
	montres: number;
	masques: number;
	venus: number;
	remercies: number;
}

livre.get("/", async (c) => {
	const q = c.req.query("vue") ?? "",
		vue = (Object.hasOwn(VUES, q) ? q : "") as VueLivre,
		page = numeroPage(c),
		cle = cles(c);
	const { e, autres } = await lireGere(
		c,
		env.DB.prepare(
			`SELECT l.id, signature, texte, masque, montre, l.cree_le, (SELECT nom FROM invites WHERE id = invite_id) invite
			FROM livre_or l WHERE ${DE_CE_CARTON} AND ${VUES[vue]} ORDER BY l.id DESC LIMIT ${PAR_PAGE} OFFSET ?5`,
		).bind(...cle, (page - 1) * PAR_PAGE),
		env.DB.prepare(
			`SELECT COALESCE(SUM(NOT masque), 0) recus, COALESCE(SUM(montre AND NOT masque), 0) montres, COALESCE(SUM(masque), 0) masques
			FROM livre_or WHERE ${DE_CE_CARTON}`,
		).bind(...cle),
		env.DB.prepare(
			`SELECT COUNT(*) venus, COUNT(merci_le) remercies FROM invites WHERE ${DE_CE_CARTON} AND ${VENU}`,
		).bind(...cle),
		env.DB.prepare(
			`SELECT id, nom, telephone, merci_le, (SELECT COUNT(*) FROM livre_or WHERE invite_id = invites.id) ecrits
			FROM invites WHERE ${DE_CE_CARTON} AND ${VENU}
			ORDER BY merci_le IS NOT NULL, nom COLLATE NOCASE, id LIMIT ${A_REMERCIER}`,
		).bind(...cle),
	);
	if (!e) {
		return c.notFound();
	}
	const [mots, livres, liste, venus] = autres;
	const n = { ...(livres.results[0] as object), ...(liste.results[0] as object) } as Comptes,
		trouves = { "": n.recus, montres: n.montres, masques: n.masques }[vue];
	return (
		reserve(c, e) ??
		afficher(
			c,
			<PageLivre
				e={e}
				etat={etatLivre(e)}
				commence={Date.now() >= debut(e)}
				mots={mots.results as unknown as Array<Mot>}
				n={n}
				venus={venus.results as unknown as Array<Venu>}
				vue={vue}
				page={page}
				pages={Math.max(1, Math.ceil(trouves / PAR_PAGE))}
			/>,
		)
	);
});

/** Le livre à feuilleter, à imprimer ou à enregistrer en PDF. */
livre.get("/imprimer", async (c) => {
	const volume = numeroPage(c),
		cle = cles(c);
	const { e, autres } = await lireGere(
		c,
		env.DB.prepare(
			`SELECT signature, texte, COUNT(*) OVER () total FROM livre_or WHERE ${DE_CE_CARTON} AND NOT masque
			ORDER BY id LIMIT ${PAR_VOLUME} OFFSET ?5`,
		).bind(...cle, (volume - 1) * PAR_VOLUME),
	);
	if (!e) {
		return c.notFound();
	}
	const refus = reserve(c, e);
	if (refus) {
		return refus;
	}
	const mots = autres[0].results as unknown as Array<Mot & { total: number }>;
	if (!mots.length) {
		message(c, "Le livre est encore vide.", true);
		return c.redirect(base(e), 303);
	}
	c.header("Cache-Control", "private, no-cache");
	return afficher(
		c,
		<LivreImprime
			e={e}
			mots={mots}
			volume={volume}
			volumes={Math.ceil(mots[0].total / PAR_VOLUME)}
		/>,
	);
});

livre.post("/ouvrir", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const refus = reserve(c, e);
	if (refus) {
		return refus;
	}
	if (Date.now() < debut(e)) {
		message(c, "Le livre s'ouvre une fois l'événement commencé.", true);
	} else if (etatLivre(e) === "avant") {
		await env.DB.prepare("UPDATE evenements SET livre_ouvert_le = ? WHERE id = ?")
			.bind(Date.now(), e.id)
			.run();
		await noter(e, "livre");
		message(c, "Le livre est ouvert : vos invités peuvent écrire.");
	}
	return c.redirect(base(e), 303);
});

const GESTES: Record<string, [sql: string, dit: string]> = {
	montrer: [
		`UPDATE livre_or SET montre = 1 WHERE id = ?2 AND evenement_id = ?1 AND NOT masque
		AND (SELECT COUNT(*) FROM livre_or WHERE evenement_id = ?1 AND montre AND NOT masque) < ${MAX_MONTRES}`,
		"Ce mot est visible sur votre carton.",
	],
	retirer: [
		"UPDATE livre_or SET montre = 0 WHERE id = ?2 AND evenement_id = ?1",
		"Ce mot n'est plus sur votre carton. Il reste dans le livre.",
	],
	masquer: [
		"UPDATE livre_or SET masque = 1, montre = 0 WHERE id = ?2 AND evenement_id = ?1",
		"Ce mot est masqué. Vous le retrouvez dans « Masqués ».",
	],
	remettre: [
		"UPDATE livre_or SET masque = 0 WHERE id = ?2 AND evenement_id = ?1",
		"Ce mot est de retour dans le livre.",
	],
	// Seul un mot déjà masqué s'efface : pas de perte d'un seul toucher.
	effacer: [
		"DELETE FROM livre_or WHERE id = ?2 AND evenement_id = ?1 AND masque",
		"Ce mot est effacé pour de bon.",
	],
};
livre.post("/:id{[0-9]+}/:geste{[a-z]+}", async (c) => {
	const e = await monEvenement(c),
		geste = c.req.param("geste");
	if (!e || !Object.hasOwn(GESTES, geste)) {
		return c.notFound();
	}
	const refus = reserve(c, e);
	if (refus) {
		return refus;
	}
	const [sql, dit] = GESTES[geste],
		{ meta } = await env.DB.prepare(sql).bind(e.id, c.req.param("id")).run();
	if (meta.changes) {
		await noter(e, "livre");
		message(c, dit);
	} else if (geste === "montrer") {
		message(c, `Votre carton montre déjà ${MAX_MONTRES} mots. Retirez-en un d'abord.`, true);
	}
	const vue = texte((await c.req.parseBody()) as Formulaire, "vue");
	return c.redirect(`${base(e)}${Object.hasOwn(VUES, vue) && vue ? `?vue=${vue}` : ""}#mots`, 303);
});

/** Ouvre WhatsApp avec le remerciement et le lien du livre ; l'organisateur l'envoie lui-même. */
livre.post("/merci/:invite{[0-9]+}", async (c) => {
	const {
			e,
			autres: [r],
		} = await lireGere(
			c,
			env.DB.prepare(`SELECT * FROM invites WHERE ${DE_CE_CARTON} AND id = ?5 AND ${VENU}`).bind(
				...cles(c),
				c.req.param("invite"),
			),
		),
		i = r.results[0] as Invite | undefined;
	if (!e || !i) {
		return c.notFound();
	}
	const refus = reserve(c, e);
	if (refus) {
		return refus;
	}
	if (!e.publie || etatLivre(e) !== "ouvert") {
		message(
			c,
			e.publie
				? "Le livre n'est pas ouvert : vos invités ne pourraient pas écrire."
				: "Publiez d'abord le carton, sinon le lien ne s'ouvrira pas.",
			true,
		);
		return c.redirect(base(e), 303);
	}
	await env.DB.prepare("UPDATE invites SET merci_le = ? WHERE id = ?").bind(Date.now(), i.id).run();
	await noter(e, "merci");
	const valeurs: Record<string, string> = {
		nom: i.nom,
		titre: titreComplet(e),
		lien: new URL(`/i/${e.code}/${i.jeton}/livre-d-or`, c.req.url).href,
	};
	const t = parler(e).remerciement.replaceAll(
		/\{(nom|titre|lien)\}/g,
		(_, k: string) => valeurs[k],
	);
	return c.redirect(lienWhatsapp(numeroWhatsapp(i.telephone, e.indicatif), t), 303);
});
