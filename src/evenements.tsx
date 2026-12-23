/** Espace de l'organisateur : cartons, invités, envois et accueil le jour J. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { exigerCompte } from "./comptes.tsx";
import { exemple, heureLongue, jeton, jour, limites, numeroWhatsapp } from "./modele.ts";
import type { Evenement, Invite, Stats } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { lireEvenement, lireInvite, lireJpeg, lireListe, texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { Carte } from "./vues/carte.tsx";
import { Editeur } from "./vues/editeur.tsx";
import {
	Confirmer,
	FicheInvite,
	Importer,
	PageEvenement,
	Porte,
	Tableau,
} from "./vues/gestion.tsx";

const db = () => env.DB;

// Rien à envoyer à qui a déjà ouvert son carton ou s'est inscrit lui-même.
const A_ENVOYER = "envoye_le IS NULL AND vu_le IS NULL AND reponse = 'attente'";
const STATS = `COUNT(i.id) total, COALESCE(SUM(${A_ENVOYER}), 0) a_envoyer, COUNT(vu_le) vus,
	COALESCE(SUM(reponse = 'oui'), 0) oui, COALESCE(SUM(reponse = 'non'), 0) non, COALESCE(SUM(reponse = 'attente'), 0) attente,
	COALESCE(SUM(presents), 0) personnes, COALESCE(SUM(arrives), 0) arrives`;

export const lireStats = async (id: number) =>
	(await db()
		.prepare(`SELECT ${STATS} FROM invites i WHERE evenement_id = ?`)
		.bind(id)
		.first<Stats>())!;

type C = Context<Env>;
const moi = (c: C) => c.var.utilisateur!;

const monEvenement = (c: C) =>
	db()
		.prepare("SELECT * FROM evenements WHERE code = ? AND utilisateur_id = ?")
		.bind(c.req.param("code") ?? "", moi(c).id)
		.first<Evenement>();

const COLONNES = [
	"type",
	"modele",
	"surtitre",
	"titre",
	"phrase",
	"date",
	"heure",
	"fuseau",
	"lieu",
	"adresse",
	"lien_carte",
	"mot",
	"tenue",
	"contact",
	"limite_reponse",
	"inscription_libre",
	"indicatif",
	"message_envoi",
	"programme",
	"modifie_le",
] as const;

/** Crée l'événement si la formule le permet encore (contrôle et insertion en une requête). Un événement passé ne compte plus. */
async function creer(c: C, e: Evenement): Promise<{ id: number; code: string } | null> {
	return db()
		.prepare(
			`INSERT INTO evenements (utilisateur_id, code, ${COLONNES.join(", ")})
		SELECT ?, ?, ${COLONNES.map(() => "?").join(", ")}
		WHERE (SELECT COUNT(*) FROM evenements WHERE utilisateur_id = ? AND date >= ?) < ? RETURNING id, code`,
		)
		.bind(
			moi(c).id,
			jeton(10),
			...COLONNES.map((k) => e[k]),
			moi(c).id,
			jour(),
			limites(moi(c).formule).evenements,
		)
		.first<{ id: number; code: string }>();
}
const refusEvenement = (c: C) => {
	const n = limites(moi(c).formule).evenements;
	message(
		c,
		`Votre formule permet ${n} événement${n > 1 ? "s" : ""} à venir. Supprimez-en un pour en créer un autre.`,
		true,
	);
	return c.redirect("/evenements", 303);
};

export const evenements = new Hono<Env>();
evenements.use(exigerCompte);

evenements.get("/", async (c) => {
	const { results } = await db()
		.prepare(
			`SELECT e.*, ${STATS} FROM evenements e LEFT JOIN invites i ON i.evenement_id = e.id WHERE utilisateur_id = ? GROUP BY e.id ORDER BY date DESC, e.id DESC`,
		)
		.bind(moi(c).id)
		.all<Evenement & Stats>();
	return afficher(c, <Tableau evenements={results} />);
});

evenements.post("/apercu", async (c) => {
	const { e } = lireEvenement((await c.req.parseBody()) as Formulaire);
	return c.html(<Carte e={{ ...e, titre: e.titre || "Vos noms", lieu: e.lieu || "Votre lieu" }} />);
});

evenements.get("/nouveau", async (c) => {
	const n = await db()
		.prepare("SELECT COUNT(*) n FROM evenements WHERE utilisateur_id = ? AND date >= ?")
		.bind(moi(c).id, jour())
		.first<number>("n");
	if (n! >= limites(moi(c).formule).evenements) {
		return refusEvenement(c);
	}
	return afficher(c, <Editeur e={exemple({ titre: "", lieu: "" })} />);
});
evenements.post("/nouveau", (c) => enregistrer(c, null));
evenements.get("/:code/modifier", async (c) => {
	const e = await monEvenement(c);
	return e ? afficher(c, <Editeur e={e} />) : c.notFound();
});
evenements.post("/:code/modifier", async (c) => {
	const e = await monEvenement(c);
	return e ? enregistrer(c, e) : c.notFound();
});

async function enregistrer(c: C, ancien: Evenement | null) {
	const f = (await c.req.parseBody()) as Formulaire;
	const { e, erreurs } = lireEvenement(f);
	const photo = await lireJpeg(f, "photo");
	if (photo.invalide) {
		erreurs["photo"] =
			"Cette photo n'a pas pu être lue. Essayez une photo JPEG de moins de 1,5 Mo.";
	}
	if (ancien) {
		Object.assign(e, {
			id: ancien.id,
			code: ancien.code,
			publie: ancien.publie,
			photo_version: ancien.photo_version,
		});
	}
	if (Object.keys(erreurs).length) {
		return afficher(c, <Editeur e={e} erreurs={erreurs} />, 422);
	}
	e.modifie_le = Date.now();
	if (ancien) {
		// Repousser un événement passé le fait compter de nouveau dans la formule.
		const max = limites(moi(c).formule).evenements;
		const r = await db()
			.prepare(
				`UPDATE evenements SET ${COLONNES.map((k) => `${k} = ?`).join(", ")} WHERE id = ? AND (date >= ? OR ? < ?
				OR (SELECT COUNT(*) FROM evenements WHERE utilisateur_id = ? AND date >= ?) < ?)`,
			)
			.bind(...COLONNES.map((k) => e[k]), e.id, jour(), e.date, jour(), moi(c).id, jour(), max)
			.run();
		if (!r.meta.changes) {
			const date = `Votre formule permet ${max} événement${max > 1 ? "s" : ""} à venir, et la limite est atteinte.`;
			return afficher(c, <Editeur e={e} erreurs={{ date }} />, 422);
		}
	} else {
		const cree = await creer(c, e);
		if (!cree) {
			return refusEvenement(c);
		}
		Object.assign(e, cree);
	}
	if (photo.donnees) {
		await poserImage(e.id, "photo", jeton(8), photo.donnees);
	} else if (texte(f, "retirer_photo")) {
		await db().batch([
			db().prepare("DELETE FROM images WHERE evenement_id = ? AND genre = 'photo'").bind(e.id),
			db().prepare("UPDATE evenements SET photo_version = '' WHERE id = ?").bind(e.id),
		]);
	}
	message(c, "Carton enregistré.");
	return c.redirect(`/evenements/${e.code}`, 303);
}

async function poserImage(
	id: number,
	genre: "photo" | "apercu",
	version: string,
	donnees: ArrayBuffer,
) {
	const requetes = [
		db()
			.prepare("INSERT OR REPLACE INTO images VALUES (?, ?, ?, ?)")
			.bind(id, genre, version, donnees),
	];
	if (genre === "photo") {
		requetes.push(
			db().prepare("UPDATE evenements SET photo_version = ? WHERE id = ?").bind(version, id),
		);
	}
	await db().batch(requetes);
}

evenements.get("/:code", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const q = (c.req.query("q") ?? "").trim().slice(0, 60),
		filtre = c.req.query("filtre") ?? "";
	const conditions = ["evenement_id = ?"],
		valeurs: Array<string | number> = [e.id];
	if (["attente", "oui", "non"].includes(filtre)) {
		conditions.push("reponse = ?");
		valeurs.push(filtre);
	} else if (filtre === "a_envoyer") {
		conditions.push(A_ENVOYER);
	}
	const [tous, stats, apercu] = await Promise.all([
		db()
			.prepare(
				`SELECT * FROM invites WHERE ${conditions.join(" AND ")} ORDER BY nom COLLATE NOCASE, id`,
			)
			.bind(...valeurs)
			.all<Invite>(),
		lireStats(e.id),
		db()
			.prepare("SELECT version FROM images WHERE evenement_id = ? AND genre = 'apercu'")
			.bind(e.id)
			.first<string>("version"),
	]);
	const { visibles, page, pages } = paginer(c, chercher(tous.results, q));
	return afficher(
		c,
		<PageEvenement
			e={e}
			s={stats}
			invites={visibles}
			page={page}
			pages={pages}
			q={q}
			filtre={filtre}
			origine={new URL(c.req.url).origin}
			reste={limites(moi(c).formule).invites - stats.total}
			apercuPerime={apercu !== String(e.modifie_le)}
		/>,
	);
});

const PAR_PAGE = 100;
function paginer<T>(c: C, l: Array<T>): { visibles: Array<T>; page: number; pages: number } {
	const pages = Math.max(1, Math.ceil(l.length / PAR_PAGE));
	const page = Math.min(pages, Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1));
	return { visibles: l.slice((page - 1) * PAR_PAGE, page * PAR_PAGE), page, pages };
}

/** Recherche sans tenir compte des accents ni des majuscules (SQLite ne sait pas le faire). */
const simple = (s: string) => s.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();
const chercher = (l: Array<Invite>, q: string) =>
	q ? l.filter((i) => simple(`${i.nom} ${i.telephone} ${i.numero_table}`).includes(simple(q))) : l;

/** Image montrée par WhatsApp, dessinée par le navigateur de l'organisateur. */
evenements.post("/:code/apercu-lien", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire;
	const image = await lireJpeg(f, "image");
	if (!image.donnees || texte(f, "version") !== String(e.modifie_le)) {
		return c.text("Image refusée", 422);
	}
	await poserImage(e.id, "apercu", String(e.modifie_le), image.donnees);
	return c.body(null, 204);
});

evenements.post("/:code/publier", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	await db()
		.prepare("UPDATE evenements SET publie = ? WHERE id = ?")
		.bind(e.publie ? 0 : 1, e.id)
		.run();
	message(
		c,
		e.publie ? "Votre carton n'est plus visible par les invités." : "Votre carton est en ligne.",
	);
	return c.redirect(`/evenements/${e.code}`, 303);
});

evenements.post("/:code/dupliquer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const copie = await creer(c, {
		...e,
		titre: `${e.titre.slice(0, 51)} (copie)`,
		modifie_le: Date.now(),
	});
	if (!copie) {
		return refusEvenement(c);
	}
	message(c, "Copie créée, sans les invités ni la photo.");
	return c.redirect(`/evenements/${copie.code}/modifier`, 303);
});

evenements.get("/:code/supprimer", async (c) => {
	const e = await monEvenement(c);
	return e
		? afficher(c, <Confirmer e={e} invites={(await lireStats(e.id)).total} />)
		: c.notFound();
});
evenements.post("/:code/supprimer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	await db().batch(
		["images", "invites"]
			.map((t) => db().prepare(`DELETE FROM ${t} WHERE evenement_id = ?`).bind(e.id))
			.concat(db().prepare("DELETE FROM evenements WHERE id = ?").bind(e.id)),
	);
	message(c, "Événement supprimé.");
	return c.redirect("/evenements", 303);
});

// ---------- Invités ----------

const CHAMPS_INVITE = "evenement_id, jeton, nom, telephone, places, numero_table";
const lireInviteDe = (c: C, e: Evenement) =>
	db()
		.prepare("SELECT * FROM invites WHERE id = ? AND evenement_id = ?")
		.bind(Number(c.req.param("id")) || 0, e.id)
		.first<Invite>();

evenements.get("/:code/invites/ajouter", async (c) => {
	const e = await monEvenement(c);
	return e ? afficher(c, <FicheInvite e={e} />) : c.notFound();
});
evenements.post("/:code/invites/ajouter", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire;
	const { i, erreurs } = lireInvite(
		texte(f, "nom"),
		texte(f, "telephone"),
		texte(f, "places"),
		texte(f, "numero_table"),
	);
	if (!Object.keys(erreurs).length) {
		const r = await db()
			.prepare(
				`INSERT INTO invites (${CHAMPS_INVITE}) SELECT ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM invites WHERE evenement_id = ?) < ?`,
			)
			.bind(
				e.id,
				jeton(16),
				i.nom,
				i.telephone,
				i.places,
				i.numero_table,
				e.id,
				limites(moi(c).formule).invites,
			)
			.run();
		if (r.meta.changes) {
			message(c, `${i.nom} : ajouté à la liste.`);
			return c.redirect(
				`/evenements/${e.code}${texte(f, "encore") ? "/invites/ajouter" : ""}`,
				303,
			);
		}
		erreurs["nom"] = "La limite d'invités de votre formule est atteinte.";
	}
	return afficher(c, <FicheInvite e={e} valeurs={i} erreurs={erreurs} />, 422);
});

evenements.get("/:code/invites/importer", async (c) => {
	const e = await monEvenement(c);
	return e ? afficher(c, <Importer e={e} />) : c.notFound();
});
evenements.post("/:code/invites/importer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const brut = String((await c.req.parseBody())["liste"] ?? "").slice(0, 200_000);
	const { invites, erreurs } = lireListe(brut);
	const max = limites(moi(c).formule).invites;
	if (!erreurs.length) {
		// Un seul paramètre JSON : D1 limite une requête à 100 paramètres.
		const r = await db()
			.prepare(
				`INSERT INTO invites (${CHAMPS_INVITE}) SELECT ?1, value->>'jeton', value->>'nom', value->>'telephone', value->>'places', value->>'numero_table'
				FROM json_each(?2) WHERE (SELECT COUNT(*) FROM invites WHERE evenement_id = ?1) + ?3 <= ?4`,
			)
			.bind(
				e.id,
				JSON.stringify(invites.map((i) => ({ ...i, jeton: jeton(16) }))),
				invites.length,
				max,
			)
			.run();
		if (r.meta.changes) {
			message(c, `${invites.length} invité${invites.length > 1 ? "s ajoutés" : " ajouté"}.`);
			return c.redirect(`/evenements/${e.code}`, 303);
		}
		const reste = Math.max(0, max - (await lireStats(e.id)).total);
		erreurs.push(
			`Cette liste compte ${invites.length} invité${invites.length > 1 ? "s" : ""}. Votre formule n'en accepte plus${reste ? ` que ${reste}` : ""}.`,
		);
	}
	return afficher(c, <Importer e={e} brut={brut} erreurs={erreurs.slice(0, 10)} />, 422);
});

/** Empêche Excel d'exécuter un texte saisi par un invité. */
const cellule = (v: string | number) => {
	let s = String(v);
	if (/^[=@\t\r]/.test(s) || /^[+-](?![\d\s]+$)/.test(s)) {
		s = `'${s}`;
	}
	return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
evenements.get("/:code/invites/export.csv", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const { results } = await db()
		.prepare("SELECT * FROM invites WHERE evenement_id = ? ORDER BY nom COLLATE NOCASE")
		.bind(e.id)
		.all<Invite>();
	const libelle = { attente: "En attente", oui: "Présent", non: "Absent" };
	// Le suédois écrit « 2027-02-21 15:00 », qu'Excel reconnaît comme une date.
	const quand = new Intl.DateTimeFormat("sv-SE", {
		timeZone: e.fuseau,
		dateStyle: "short",
		timeStyle: "short",
	});
	const lignes = [
		[
			"Nom",
			"Téléphone",
			"Places",
			"Table",
			"Réponse",
			"Répondu le",
			"Présents",
			"Arrivés",
			"Message",
			"Lien",
		],
		...results.map((i) => [
			i.nom,
			i.telephone,
			i.places,
			i.numero_table,
			libelle[i.reponse],
			i.repondu_le ? quand.format(i.repondu_le) : "",
			i.presents,
			i.arrives,
			i.message,
			new URL(`/i/${e.code}/${i.jeton}`, c.req.url).href,
		]),
	];
	return c.body(`\uFEFF${lignes.map((l) => l.map(cellule).join(";")).join("\r\n")}\r\n`, 200, {
		"Content-Type": "text/csv; charset=utf-8",
		"Content-Disposition": `attachment; filename="invites-${e.code}.csv"`,
	});
});

evenements.get("/:code/invites/:id{[0-9]+}", async (c) => {
	const e = await monEvenement(c),
		i = e && (await lireInviteDe(c, e));
	return i ? afficher(c, <FicheInvite e={e} valeurs={i} id={i.id} />) : c.notFound();
});
evenements.post("/:code/invites/:id{[0-9]+}", async (c) => {
	const e = await monEvenement(c),
		ancien = e && (await lireInviteDe(c, e));
	if (!ancien) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire;
	const { i, erreurs } = lireInvite(
		texte(f, "nom"),
		texte(f, "telephone"),
		texte(f, "places"),
		texte(f, "numero_table"),
	);
	// « attente », « non » ou le nombre de personnes présentes.
	const choix = texte(f, "reponse") || String(ancien.presents || ancien.reponse),
		presents = Math.max(0, Math.min(Math.trunc(Number(choix)) || 0, i.places)),
		reponse = presents ? "oui" : choix === "non" ? "non" : "attente";
	if (Object.keys(erreurs).length) {
		return afficher(
			c,
			<FicheInvite e={e} valeurs={{ ...i, reponse, presents }} id={ancien.id} erreurs={erreurs} />,
			422,
		);
	}
	await db()
		.prepare(
			`UPDATE invites SET nom = ?1, telephone = ?2, places = ?3, numero_table = ?4, arrives = MIN(arrives, ?3),
			repondu_le = CASE WHEN reponse = ?5 AND presents = ?6 THEN repondu_le ELSE ?7 END, reponse = ?5, presents = ?6 WHERE id = ?8`,
		)
		.bind(
			i.nom,
			i.telephone,
			i.places,
			i.numero_table,
			reponse,
			presents,
			reponse === "attente" ? null : Date.now(),
			ancien.id,
		)
		.run();
	message(c, `${i.nom} : enregistré.`);
	return c.redirect(`/evenements/${e.code}`, 303);
});
evenements.post("/:code/invites/:id{[0-9]+}/supprimer", async (c) => {
	const e = await monEvenement(c),
		i = e && (await lireInviteDe(c, e));
	if (!i) {
		return c.notFound();
	}
	await db().prepare("DELETE FROM invites WHERE id = ?").bind(i.id).run();
	message(c, `${i.nom} : retiré de la liste.`);
	return c.redirect(`/evenements/${e.code}`, 303);
});

/** Ouvre WhatsApp avec le message prêt ; l'organisateur l'envoie lui-même. */
evenements.post("/:code/invites/:id{[0-9]+}/envoyer", async (c) => {
	const e = await monEvenement(c),
		i = e && (await lireInviteDe(c, e));
	if (!i) {
		return c.notFound();
	}
	if (!e.publie) {
		message(c, "Publiez d'abord le carton, sinon le lien ne s'ouvrira pas.", true);
		return c.redirect(`/evenements/${e.code}`, 303);
	}
	await db().prepare("UPDATE invites SET envoye_le = ? WHERE id = ?").bind(Date.now(), i.id).run();
	const valeurs: Record<string, string> = {
		nom: i.nom,
		titre: e.titre,
		lien: new URL(`/i/${e.code}/${i.jeton}`, c.req.url).href,
	};
	const t = e.message_envoi.replaceAll(/\{(nom|titre|lien)\}/g, (_, k: string) => valeurs[k]);
	return c.redirect(
		`https://wa.me/${numeroWhatsapp(i.telephone, e.indicatif)}?text=${encodeURIComponent(t)}`,
		303,
	);
});

// ---------- Jour J ----------

evenements.get("/:code/entree", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const q = (c.req.query("q") ?? "").trim().slice(0, 60);
	const [{ results }, s] = await Promise.all([
		db()
			.prepare("SELECT * FROM invites WHERE evenement_id = ? ORDER BY nom COLLATE NOCASE")
			.bind(e.id)
			.all<Invite>(),
		lireStats(e.id),
	]);
	const { visibles, page, pages } = paginer(
		c,
		q ? chercher(results, q) : results.filter((i) => i.reponse === "oui" || i.arrives),
	);
	return afficher(c, <Porte e={e} s={s} q={q} invites={visibles} page={page} pages={pages} />);
});

/** Ouverte par le QR code de l'invité, scanné avec l'appareil photo de l'organisateur. */
export const entree = new Hono<Env>();
entree.use(exigerCompte);
const inviteAuJeton = async (c: C, e: Evenement | null) =>
	e &&
	db()
		.prepare("SELECT * FROM invites WHERE evenement_id = ? AND jeton = ?")
		.bind(e.id, c.req.param("jeton") ?? "")
		.first<Invite>();

entree.get("/:code/:jeton", async (c) => {
	const e = await monEvenement(c),
		i = await inviteAuJeton(c, e);
	const heure =
		i?.arrive_le && e
			? new Intl.DateTimeFormat("en-GB", {
					timeZone: e.fuseau,
					hour: "2-digit",
					minute: "2-digit",
				}).format(i.arrive_le)
			: "";
	return e && i
		? afficher(c, <Porte e={e} scan={i} arriveA={heure && heureLongue(heure)} />)
		: c.notFound();
});
entree.post("/:code/:jeton", async (c) => {
	const e = await monEvenement(c),
		i = await inviteAuJeton(c, e);
	if (!e || !i) {
		return c.notFound();
	}
	const n = Number(texte((await c.req.parseBody()) as Formulaire, "arrives") || Number.NaN);
	if (!Number.isInteger(n) || n < 0 || n > i.places) {
		message(c, `Indiquez un nombre entre 0 et ${i.places}.`, true);
		return c.redirect(c.req.path, 303);
	}
	await db()
		.prepare(
			"UPDATE invites SET arrives = ?1, arrive_le = CASE WHEN ?1 = 0 THEN NULL ELSE COALESCE(arrive_le, ?2) END WHERE id = ?3",
		)
		.bind(n, Date.now(), i.id)
		.run();
	message(
		c,
		n
			? `${i.nom} : ${n} entrée${n > 1 ? "s" : ""} enregistrée${n > 1 ? "s" : ""}.`
			: `${i.nom} : entrée annulée.`,
	);
	return c.redirect(`/evenements/${e.code}/entree`, 303);
});
