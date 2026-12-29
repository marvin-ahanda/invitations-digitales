/** Pages vues par les invités. */
import { alerter } from "./alertes.tsx";
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { cles, JE_GERE, jeGere } from "./acces.ts";
import { tropDeReponses } from "./comptes.tsx";
import { doublon } from "./invites.ts";
import { ecrire, estVenu, livreInvite, MONTRES, parler, reprendre, SIENS } from "./livre.tsx";
import { servir, taille } from "./fichiers.ts";
import { enApercu, lireGrille, peut } from "./forfaits.ts";
import {
	debut,
	jeton,
	numeroWhatsapp,
	reponsesOuvertes,
	sansAccents,
	titreComplet,
} from "./modele.ts";
import type { Evenement, Invite } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { cleNom, texte } from "./saisie.ts";
import { imageFond } from "./themes.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { Carton } from "./vues/carton.tsx";
import { placesPermises } from "./vues/reponse.tsx";

export const invitations = new Hono<Env>();

/** Page de gestion d'un brouillon, pour ceux qui peuvent le voir : qui le gère, et le propriétaire du site. */
async function gestion(c: Context<Env>, e: Pick<Evenement, "id" | "code">): Promise<string | null> {
	const { utilisateur, appareil } = c.var;
	if ((utilisateur || appareil) && (await jeGere(c, e.id))) {
		return `/evenements/${e.code}`;
	}
	return utilisateur?.admin ? `/admin/evenements/${e.code}` : null;
}
const visible = async (
	c: Context<Env>,
	e: Pick<Evenement, "id" | "code" | "publie"> | null | undefined,
) => !!e && (!!e.publie || (await gestion(c, e)) !== null);
/** Un événement, et les photos de sa galerie dans l'ordre. */
type Avec = Evenement & { galerie: string; montres: string };
type InviteAvec = Invite & { siens: string };
const LIRE = `SELECT *, (SELECT json_group_array(fichier_id) FROM (SELECT fichier_id FROM galerie_photos
	WHERE evenement_id = evenements.id ORDER BY position)) galerie, ${MONTRES} FROM evenements WHERE code = ?`;
async function lire(c: Context<Env>): Promise<Avec | null> {
	const e = await env.DB.prepare(LIRE)
		.bind(c.req.param("code") ?? "")
		.first<Avec>();
	return (await visible(c, e)) ? e : null;
}
/** Le carton et l'invité d'un lien personnel, en un seul aller-retour vers la base. */
async function lireLien(c: Context<Env>): Promise<{ e: Avec; i: InviteAvec } | null> {
	const code = c.req.param("code") ?? "";
	const [evenement, invite] = await env.DB.batch([
		env.DB.prepare(LIRE).bind(code),
		env.DB.prepare(
			`SELECT *, ${SIENS} FROM invites WHERE jeton = ? AND evenement_id = (SELECT id FROM evenements WHERE code = ?)`,
		).bind(c.req.param("jeton") ?? "", code),
	]);
	const e = (evenement.results[0] ?? null) as Avec | null,
		i = invite.results[0] as InviteAvec | undefined;
	return e && i && (await visible(c, e)) ? { e, i } : null;
}

/** Image montrée par WhatsApp ; à défaut, le décor. */
invitations.get("/:code/apercu.jpg", async (c) => {
	const e = await env.DB.prepare(
		"SELECT id, code, publie, modele, donnees FROM evenements e LEFT JOIN apercus ON evenement_id = e.id WHERE code = ?",
	)
		.bind(c.req.param("code"))
		.first<Evenement & { donnees: string | null }>();
	if (!e || !(await visible(c, e))) {
		return c.notFound();
	}
	if (!e.donnees) {
		return c.redirect(imageFond(e.modele, true));
	}
	return c.body(Uint8Array.fromBase64(e.donnees), 200, {
		"Content-Type": "image/jpeg",
		// L'adresse contient la version de l'image.
		"Cache-Control": e.publie ? "public, max-age=86400" : "private, no-store",
	});
});

/**
 * La première page : la photo du client et sa silhouette, la couverture importée, ou l'ancien calque d'une affiche. La photo
 * n'est publique que si le forfait la comprend.
 */
invitations.get("/:code/image/:id", async (c) => {
	const e = await env.DB.prepare(
		`SELECT e.id, code, publie, ${taille(c)} image FROM evenements e JOIN fichiers f ON f.id IN (couverture_id, calque_id)
			OR ((f.id IN (portrait_id, silhouette_id) OR instr(cadrage, f.id)) AND instr(droits, '"photo"'))
		WHERE code = ? AND f.id = ?`,
	)
		.bind(c.req.param("code"), c.req.param("id"))
		.first<Pick<Evenement, "id" | "code" | "publie"> & { image: string }>();
	return e && (await visible(c, e))
		? servir(c, e.image, e.publie ? "public, max-age=31536000, immutable" : "private, no-store")
		: c.notFound();
});

/** Une photo de la galerie. Publique si le carton est publié, la galerie montrée et le forfait payé. */
invitations.get("/:code/galerie/:id", async (c) => {
	const e = await env.DB.prepare(
		`SELECT e.id, code, publie, ${taille(c)} image FROM evenements e JOIN galerie_photos g ON g.evenement_id = e.id
		JOIN fichiers f ON f.id = fichier_id WHERE code = ? AND fichier_id = ? AND galerie_active AND instr(droits, '"galerie"')`,
	)
		.bind(c.req.param("code"), c.req.param("id"))
		.first<Pick<Evenement, "id" | "code" | "publie"> & { image: string }>();
	return e && (await visible(c, e))
		? servir(c, e.image, e.publie ? "public, max-age=86400" : "private, no-store")
		: c.notFound();
});

invitations.get("/:code/agenda.ics", async (c) => {
	const e = await lire(c);
	if (!e) {
		return c.notFound();
	}
	const net = (t: string) =>
		t.replaceAll(/[\\;,]/g, String.raw`\$&`).replaceAll("\n", String.raw`\n`);
	const utc = (t: number) => new Date(t).toISOString().replaceAll(/[-:]|\.\d+/g, "");
	const plier = (l: string) => {
		// RFC 5545 : 75 octets au plus par ligne
		const lignes = [""];
		for (const car of l) {
			if (new TextEncoder().encode(lignes.at(-1)! + car).length > 74) {
				lignes.push(" ");
			}
			lignes[lignes.length - 1] += car;
		}
		return lignes.join("\r\n");
	};
	const lignes = [
		"BEGIN:VCALENDAR",
		"VERSION:2.0",
		`PRODID:-//${env.NOM_SITE}//FR`,
		"BEGIN:VEVENT",
		`UID:${e.code}@invitations-digitales`,
		`DTSTAMP:${utc(e.modifie_le)}`,
		`DTSTART:${utc(debut(e))}`,
		`DTEND:${utc(debut(e) + 4 * 3_600_000)}`,
		`SUMMARY:${net(titreComplet(e))}`,
		`LOCATION:${net([e.lieu, e.adresse].filter(Boolean).join(", "))}`,
		"END:VEVENT",
		"END:VCALENDAR",
		"",
	];
	return c.body(lignes.map(plier).join("\r\n"), 200, {
		"Content-Type": "text/calendar; charset=utf-8",
		"Content-Disposition": 'attachment; filename="invitation.ics"',
	});
});

/** L'auteur d'un carton sans forfait le regarde autant qu'il veut. Le partager ouvre les forfaits. */
async function aPartager(e: Evenement) {
	const [grille, nombre] = await Promise.all([
		lireGrille(),
		env.DB.prepare("SELECT nombre_invites FROM commandes WHERE evenement_id = ?")
			.bind(e.id)
			.first<number>("nombre_invites"),
	]);
	return { grille, nombre: nombre ?? 1 };
}

async function page(
	c: Context<Env>,
	e: Avec,
	invite: Invite | null,
	extra: { erreurs?: Erreurs; valeurs?: Record<string, string> } = {},
	mot: { erreurs?: Erreurs; valeurs?: Record<string, string> } = {},
) {
	const livre = livreInvite(e, invite && "siens" in invite ? (invite as InviteAvec) : null),
		refus = extra.erreurs ?? mot.erreurs;
	c.header("X-Robots-Tag", "noindex");
	c.header("Cache-Control", "private, no-cache");
	const retour = (!e.publie && (await gestion(c, e))) || "";
	return afficher(
		c,
		<Carton
			e={e}
			invite={invite}
			origine={new URL(c.req.url).origin}
			retour={retour}
			{...(retour === `/evenements/${e.code}` && enApercu(e)
				? { decouverte: await aPartager(e) }
				: {})}
			ouvert={reponsesOuvertes(e)}
			album={
				e.galerie_active && peut(e, "galerie")
					? (JSON.parse(e.galerie) as Array<string>).map((id) => `/i/${e.code}/galerie/${id}`)
					: []
			}
			livre={livre && { ...livre, ...mot }}
			direct={!!refus || c.req.query("vu") !== undefined}
			{...extra}
		/>,
		refus ? 422 : 200,
	);
}

invitations.get("/:code", async (c) => {
	const e = await lire(c);
	return e ? page(c, e, null) : c.notFound();
});
invitations.get("/:code/:jeton", async (c) => {
	const l = await lireLien(c);
	return l ? page(c, l.e, l.i) : c.notFound();
});

/** Signalé quand l'invité ouvre son invitation : ni les robots d'aperçu de lien ni ceux qui gèrent le carton ne comptent. */
invitations.post("/:code/:jeton/vu", async (c) => {
	await env.DB.prepare(
		`UPDATE invites SET vu_le = ?4 WHERE jeton = ?5 AND vu_le IS NULL
		AND evenement_id = (SELECT id FROM evenements WHERE code = ?1 AND publie = 1 AND NOT ${JE_GERE})`,
	)
		.bind(...cles(c), c.req.param("jeton"))
		.run();
	return c.body(null, 204);
});

/** Le lien du remerciement : le carton déjà ouvert, au livre d'or. */
invitations.get("/:code/:jeton/livre-d-or", (c) =>
	c.redirect(`/i/${c.req.param("code")}/${c.req.param("jeton")}?vu#livre`),
);
invitations.post("/:code/:jeton/livre-d-or", async (c) => {
	const l = await lireLien(c);
	if (!l) {
		return c.notFound();
	}
	const { e, i } = l,
		f = (await c.req.parseBody()) as Formulaire,
		suite = `/i/${e.code}/${i.jeton}?vu#livre`;
	if (!e.publie || !estVenu(i) || livreInvite(e, i)?.etat !== "ouvert") {
		message(c, "Ce livre n'est pas ouvert.", true);
		return c.redirect(suite, 303);
	}
	const retire = texte(f, "retirer");
	if (retire) {
		await reprendre(i, retire);
		message(c, "Votre mot est retiré.");
		return c.redirect(suite, 303);
	}
	const valeurs = { signature: texte(f, "signature"), texte: texte(f, "texte") },
		erreurs = await ecrire(c, e, i, valeurs);
	if (erreurs) {
		return page(c, e, i, {}, { erreurs, valeurs });
	}
	message(c, parler(e).merci);
	return c.redirect(suite, 303);
});

async function repondre(c: Context<Env>, avecJeton: boolean) {
	const l = avecJeton ? await lireLien(c) : { e: await lire(c), i: null };
	if (!l?.e) {
		return c.notFound();
	}
	const { e } = l;
	let i: Invite | null = l.i;
	const ouvertes = reponsesOuvertes(e);
	if (!ouvertes || !e.publie) {
		message(
			c,
			ouvertes
				? "Ceci est un aperçu : vos invités pourront répondre dès que le carton sera en ligne."
				: "Les réponses sont closes.",
			true,
		);
		return c.redirect(`${c.req.path}?vu#reponse`, 303);
	}
	const f = (await c.req.parseBody()) as Formulaire;
	const v = {
		reponse: texte(f, "reponse"),
		presents: texte(f, "presents") || "1",
		message: texte(f, "message"),
		nom: texte(f, "nom"),
		telephone: texte(f, "telephone"),
	};
	const erreurs: Erreurs = {},
		places = placesPermises(i),
		presents = v.reponse === "oui" ? Number(v.presents) : 0;
	if (v.reponse !== "oui" && v.reponse !== "non") {
		erreurs["reponse"] = "Choisissez une réponse.";
	}
	if (v.reponse === "oui" && !(Number.isInteger(presents) && presents >= 1 && presents <= places)) {
		erreurs["presents"] =
			i && !i.libre
				? `Votre carton est valable pour ${places} personne${places > 1 ? "s" : ""}.`
				: `Indiquez un nombre entre 1 et ${places}.`;
	}
	if (v.message.length > 500) {
		erreurs["message"] = "500 caractères au maximum.";
	}
	if (!i && (!v.nom || v.nom.length > 100)) {
		erreurs["nom"] = "Indiquez votre nom.";
	}
	if (!i && v.telephone && !/^\+?[\d\s().-]{6,30}$/.test(v.telephone)) {
		erreurs["telephone"] = "Ce numéro n'est pas valide.";
	}
	if (await tropDeReponses(c, e.code, i?.jeton)) {
		erreurs["reponse"] = "Trop d'envois. Patientez une minute.";
	}
	const identite = { cle_nom: cleNom(v.nom), cle_tel: numeroWhatsapp(v.telephone, e.indicatif) };
	if (!i && !Object.keys(erreurs).length && (await doublon(e.id, identite))) {
		erreurs["nom"] =
			"Vous êtes déjà sur la liste. Rouvrez votre lien personnel, ou contactez l'organisateur.";
	}
	if (Object.keys(erreurs).length) {
		return page(c, e, i, { erreurs, valeurs: v });
	}
	/** Le forfait n'a plus assez de places pour cette réponse. */
	const complet = async () => {
		const reste = await env.DB.prepare(
			"SELECT capacite - (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?1 AND id <> ?2) FROM evenements WHERE id = ?1",
		)
			.bind(e.id, i?.id ?? 0)
			.raw<[number]>();
		const n = Math.max(0, reste[0][0]);
		erreurs[n ? "presents" : "reponse"] =
			`${n ? `Il ne reste que ${n} place${n > 1 ? "s" : ""}` : "La liste est complète"}. Contactez l'organisateur.`;
		return page(c, e, i, { erreurs, valeurs: v });
	};
	if (!i) {
		// Chaque personne annoncée compte dans la capacité du forfait. Une absence ne prend aucune place.
		i = await env.DB.prepare(
			`INSERT INTO invites (evenement_id, jeton, nom, telephone, vu_le, cherche, cle_nom, cle_tel, places, libre)
			SELECT id, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, 1 FROM evenements WHERE id = ?1
			AND (SELECT COUNT(*) FROM invites WHERE evenement_id = ?1) < 3 * capacite
			AND (?9 = 0 OR ?9 + (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?1) <= capacite)
			RETURNING *`,
		)
			.bind(
				e.id,
				jeton(16),
				v.nom,
				v.telephone,
				Date.now(),
				sansAccents(`${v.nom} ${v.telephone}`),
				identite.cle_nom,
				identite.cle_tel,
				presents,
			)
			.first<Invite>();
		if (!i) {
			return complet();
		}
	}
	const r = { reponse: v.reponse as Invite["reponse"], presents, message: v.message };
	const { meta } = await env.DB.prepare(
		`UPDATE invites SET reponse = ?1, presents = ?2, message = ?3, repondu_le = ?4, places = iif(libre, ?2, places)
		WHERE id = ?5 AND (NOT libre OR ?2 <= places OR ?2 + (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?6 AND id <> ?5)
			<= (SELECT capacite FROM evenements WHERE id = ?6))`,
	)
		.bind(r.reponse, r.presents, r.message, Date.now(), i.id, e.id)
		.run();
	if (!meta.changes) {
		return complet();
	}
	// L'invité n'attend pas que l'organisateur soit prévenu, et une panne de cet envoi ne lui montre rien.
	c.executionCtx.waitUntil(
		alerter(e, i, r, new URL(c.req.url).origin).catch((error: unknown) => console.error(error)),
	);
	message(c, "Merci, votre réponse est enregistrée.");
	return c.redirect(`/i/${e.code}/${i.jeton}?vu#reponse`, 303);
}
invitations.post("/:code", (c) => repondre(c, false));
invitations.post("/:code/:jeton", (c) => repondre(c, true));
