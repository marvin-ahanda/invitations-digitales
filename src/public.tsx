/** Pages vues par les invités. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { tropDeReponses } from "./comptes.tsx";
import { debut, jeton, limites, reponsesOuvertes } from "./modele.ts";
import type { Evenement, Invite } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { Carton } from "./vues/carton.tsx";

export const invitations = new Hono<Env>();

/** Un brouillon n'est visible que par son organisateur. */
async function lire(c: Context<Env>): Promise<Evenement | null> {
	const e = await env.DB.prepare("SELECT * FROM evenements WHERE code = ?")
		.bind(c.req.param("code") ?? "")
		.first<Evenement>();
	return e && (e.publie || e.utilisateur_id === c.var.utilisateur?.id) ? e : null;
}
const lireInvite = (c: Context<Env>, e: Evenement) =>
	env.DB.prepare("SELECT * FROM invites WHERE evenement_id = ? AND jeton = ?")
		.bind(e.id, c.req.param("jeton") ?? "")
		.first<Invite>();

async function image(c: Context<Env>, genre: string): Promise<Response | null> {
	const e = await lire(c);
	const donnees =
		e &&
		(await env.DB.prepare("SELECT donnees FROM images WHERE evenement_id = ? AND genre = ?")
			.bind(e.id, genre)
			.first<Array<number>>("donnees"));
	if (!donnees) {
		return null;
	}
	return c.body(new Uint8Array(donnees), 200, {
		"Content-Type": "image/jpeg",
		// L'adresse contient la version de l'image.
		"Cache-Control": e.publie ? "public, max-age=86400" : "private, no-store",
	});
}
invitations.get("/:code/photo.jpg", async (c) => (await image(c, "photo")) ?? c.notFound());
invitations.get("/:code/apercu.jpg", async (c) => {
	const r = await image(c, "apercu");
	if (r) {
		return r;
	}
	const e = await lire(c);
	return e ? c.redirect(`/decors/${e.modele}-mini.webp`) : c.notFound();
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
		`SUMMARY:${net(e.titre)}`,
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
	e: Evenement,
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
			proprietaire={e.utilisateur_id === c.var.utilisateur?.id}
			ouvert={reponsesOuvertes(e) && (!!invite || !!e.inscription_libre)}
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
	const e = await lire(c),
		i = e && (await lireInvite(c, e));
	return i ? page(c, e, i) : c.notFound();
});

/** Signalé quand l'invité ouvre l'enveloppe : les robots d'aperçu de lien ne comptent pas. */
invitations.post("/:code/:jeton/vu", async (c) => {
	const e = await lire(c);
	if (e && e.utilisateur_id !== c.var.utilisateur?.id) {
		await env.DB.prepare(
			"UPDATE invites SET vu_le = ? WHERE evenement_id = ? AND jeton = ? AND vu_le IS NULL",
		)
			.bind(Date.now(), e.id, c.req.param("jeton"))
			.run();
	}
	return c.body(null, 204);
});

async function repondre(c: Context<Env>, avecJeton: boolean) {
	const e = await lire(c);
	let i = e && avecJeton ? await lireInvite(c, e) : null;
	if (!e || (avecJeton && !i)) {
		return c.notFound();
	}
	if (!reponsesOuvertes(e) || (!i && !e.inscription_libre)) {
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
	if (Object.keys(erreurs).length) {
		return page(c, e, i, { erreurs, valeurs: v });
	}
	if (!i) {
		const u = await env.DB.prepare("SELECT formule FROM utilisateurs WHERE id = ?")
			.bind(e.utilisateur_id)
			.first<string>("formule");
		i = await env.DB.prepare(
			`INSERT INTO invites (evenement_id, jeton, nom, telephone, vu_le) SELECT ?1, ?2, ?3, ?4, ?5
			WHERE (SELECT COUNT(*) FROM invites WHERE evenement_id = ?1) < ?6 RETURNING *`,
		)
			.bind(e.id, jeton(16), v.nom, v.telephone, Date.now(), limites(u!).invites)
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
