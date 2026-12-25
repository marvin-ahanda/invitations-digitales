/** Pages vues par les invités. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { cles, JE_GERE, jeGere } from "./acces.ts";
import { tropDeReponses } from "./comptes.tsx";
import { doublon } from "./evenements.tsx";
import { servir, taille } from "./fichiers.ts";
import { peut } from "./forfaits.ts";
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
type Avec = Evenement & { galerie: string };
const LIRE = `SELECT *, (SELECT json_group_array(fichier_id) FROM (SELECT fichier_id FROM galerie_photos
	WHERE evenement_id = evenements.id ORDER BY position)) galerie FROM evenements WHERE code = ?`;
async function lire(c: Context<Env>): Promise<Avec | null> {
	const e = await env.DB.prepare(LIRE)
		.bind(c.req.param("code") ?? "")
		.first<Avec>();
	return (await visible(c, e)) ? e : null;
}
/** Le carton et l'invité d'un lien personnel, en un seul aller-retour vers la base. */
async function lireLien(c: Context<Env>): Promise<{ e: Avec; i: Invite } | null> {
	const code = c.req.param("code") ?? "";
	const [evenement, invite] = await env.DB.batch([
		env.DB.prepare(LIRE).bind(code),
		env.DB.prepare(
			"SELECT * FROM invites WHERE jeton = ? AND evenement_id = (SELECT id FROM evenements WHERE code = ?)",
		).bind(c.req.param("jeton") ?? "", code),
	]);
	const e = (evenement.results[0] ?? null) as Avec | null,
		i = invite.results[0] as Invite | undefined;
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

/** Le type d'une image posée par le propriétaire du site, lu dans ses premiers octets. Rien si c'est autre chose. */
export const typeImage = (o: Uint8Array): string => {
	const debutDe = String.fromCharCode(...o.subarray(0, 12));
	return debutDe.startsWith("\u0089PNG")
		? "image/png"
		: /^RIFF[^]{4}WEBP$/.test(debutDe)
			? "image/webp"
			: "";
};
/** La photo du client, calque transparent posé entre le fond de l'affiche et ses textes. */
invitations.get("/:code/photo.webp", async (c) => {
	const e = await env.DB.prepare(
		"SELECT id, code, publie, donnees FROM evenements e JOIN photos ON evenement_id = e.id WHERE code = ?",
	)
		.bind(c.req.param("code"))
		.first<Pick<Evenement, "id" | "code" | "publie"> & { donnees: string }>();
	if (!e || !(await visible(c, e))) {
		return c.notFound();
	}
	const o = Uint8Array.fromBase64(e.donnees);
	return c.body(o, 200, {
		"Content-Type": typeImage(o),
		// L'adresse contient la version de la photo.
		"Cache-Control": e.publie ? "public, max-age=31536000, immutable" : "private, no-store",
	});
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

async function page(
	c: Context<Env>,
	e: Avec,
	invite: Invite | null,
	extra: { erreurs?: Erreurs; valeurs?: Record<string, string> } = {},
) {
	c.header("X-Robots-Tag", "noindex");
	c.header("Cache-Control", "private, no-cache");
	return afficher(
		c,
		<Carton
			e={e}
			invite={invite}
			origine={new URL(c.req.url).origin}
			retour={(!e.publie && (await gestion(c, e))) || ""}
			ouvert={reponsesOuvertes(e) && (!!invite || !!e.inscription_libre)}
			album={
				e.galerie_active && peut(e, "galerie")
					? (JSON.parse(e.galerie) as Array<string>).map((id) => `/i/${e.code}/galerie/${id}`)
					: []
			}
			direct={!!extra.erreurs || c.req.query("vu") !== undefined}
			{...extra}
		/>,
		extra.erreurs ? 422 : 200,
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

async function repondre(c: Context<Env>, avecJeton: boolean) {
	const l = avecJeton ? await lireLien(c) : { e: await lire(c), i: null };
	if (!l?.e) {
		return c.notFound();
	}
	const { e } = l;
	let i: Invite | null = l.i;
	if (!reponsesOuvertes(e) || !peut(e, "rsvp") || (!i && !e.inscription_libre)) {
		message(c, "Les réponses sont closes.", true);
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
		places = i?.places ?? 1,
		presents = Number(v.presents);
	if (v.reponse !== "oui" && v.reponse !== "non") {
		erreurs["reponse"] = "Choisissez une réponse.";
	}
	if (v.reponse === "oui" && !(Number.isInteger(presents) && presents >= 1 && presents <= places)) {
		erreurs["presents"] =
			`Votre carton est valable pour ${places} personne${places > 1 ? "s" : ""}.`;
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
	if (!i) {
		i = await env.DB.prepare(
			`INSERT INTO invites (evenement_id, jeton, nom, telephone, vu_le, cherche, cle_nom, cle_tel) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8
			WHERE (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?1) < (SELECT capacite FROM evenements WHERE id = ?1)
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
			)
			.first<Invite>();
		if (!i) {
			return page(c, e, null, {
				erreurs: { nom: "La liste est complète. Contactez l'organisateur." },
				valeurs: v,
			});
		}
	}
	await env.DB.prepare(
		"UPDATE invites SET reponse = ?, presents = ?, message = ?, repondu_le = ? WHERE id = ?",
	)
		.bind(v.reponse, v.reponse === "oui" ? presents : 0, v.message, Date.now(), i.id)
		.run();
	message(c, "Merci, votre réponse est enregistrée.");
	return c.redirect(`/i/${e.code}/${i.jeton}?vu#reponse`, 303);
}
invitations.post("/:code", (c) => repondre(c, false));
invitations.post("/:code/:jeton", (c) => repondre(c, true));
