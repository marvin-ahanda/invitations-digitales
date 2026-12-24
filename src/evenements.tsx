/** Espace de l'organisateur : cartons, invités, envois et accueil le jour J. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import {
	accesPerdu,
	cles,
	DE_CE_CARTON,
	JE_GERE,
	laFormule,
	lireGere,
	modifiePar,
	monCarton,
	monEvenement,
	noter,
} from "./acces.ts";
import type { Gere } from "./acces.ts";
import { auxiliaires } from "./auxiliaires.tsx";
import { exigerAcces, exigerCompte } from "./comptes.tsx";
import { lireExemple, recreer } from "./exemples.ts";
import {
	exemple,
	format,
	etatPhoto,
	heureLongue,
	jeton,
	jour,
	lienWhatsapp,
	limites,
	messageFichiers,
	messagePhoto,
	numeroWhatsapp,
	sansAccents,
	titreComplet,
} from "./modele.ts";
import type { Evenement, Invite, Ligne, Stats } from "./modele.ts";
import { lireReglages, reglages, requeteReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { lireEvenement, lireInvite, lireListe, texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { cleAffiche, nomModele } from "./themes.ts";
import { Apercu, Editeur } from "./vues/editeur.tsx";
import {
	Confirmer,
	FicheInvite,
	Fichiers,
	Importer,
	PageEvenement,
	Porte,
	Tableau,
} from "./vues/gestion.tsx";
import type { Confie } from "./vues/gestion.tsx";
import { PagePhoto } from "./vues/photo.tsx";

const db = () => env.DB;

// Rien à envoyer à qui a déjà ouvert son carton ou s'est inscrit lui-même.
const A_ENVOYER = "envoye_le IS NULL AND vu_le IS NULL AND reponse = 'attente'";
export const STATS = `COUNT(i.id) total, COALESCE(SUM(${A_ENVOYER}), 0) a_envoyer, COUNT(vu_le) vus,
	COALESCE(SUM(reponse = 'oui'), 0) oui, COALESCE(SUM(reponse = 'non'), 0) non, COALESCE(SUM(reponse = 'attente'), 0) attente,
	COALESCE(SUM(presents), 0) personnes, COALESCE(SUM(arrives), 0) arrives`;

const stats = (id: number) =>
	db().prepare(`SELECT ${STATS} FROM invites i WHERE evenement_id = ?`).bind(id);
const nombreInvites = async (id: number) => (await stats(id).first<number>("total"))!;

type C = Context<Env>;
/** Le compte connecté, sur les pages qui en demandent un. Un auxiliaire peut ne pas en avoir. */
const moi = (c: C) => c.var.utilisateur!;

const COLONNES = [
	"type",
	"nom_type",
	"modele",
	"ouverture",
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
	"couleurs",
	"age",
	"contact",
	"limite_reponse",
	"inscription_libre",
	"indicatif",
	"message_envoi",
	"programme",
	"modifie_le",
	"cherche",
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
evenements.use(exigerAcces);
evenements.route("/:code/auxiliaires", auxiliaires);

/** Les cartons de ce compte, et ceux qu'on a confiés à cet appareil. */
evenements.get("/", async (c) => {
	const { results } = await db()
		.prepare(
			`SELECT evenements.*, ${STATS},
			(SELECT prenom FROM utilisateurs WHERE utilisateurs.id = utilisateur_id AND utilisateur_id <> ?2) confie_par
			FROM evenements LEFT JOIN invites i ON i.evenement_id = evenements.id
			WHERE ${JE_GERE} GROUP BY evenements.id ORDER BY date DESC, evenements.id DESC`,
		)
		.bind(...cles(c))
		.all<Confie>();
	const perdu = results.length ? null : await accesPerdu(c);
	return perdu ?? afficher(c, <Tableau evenements={results} />);
});

evenements.post("/apercu", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire;
	const { e } = lireEvenement(f);
	// La photo déjà posée se voit aussi dans l'aperçu : le formulaire rappelle où elle est.
	return c.html(
		<Apercu
			e={{
				...e,
				code: texte(f, "code"),
				photo_posee_le: Number(texte(f, "photo_posee_le")) || null,
				photo_modele: texte(f, "photo_modele"),
			}}
		/>,
	);
});

evenements.get("/nouveau", exigerCompte, async (c) => {
	const [aVenir, regles] = await db().batch([
		db()
			.prepare("SELECT COUNT(*) n FROM evenements WHERE utilisateur_id = ? AND date >= ?")
			.bind(moi(c).id, jour()),
		requeteReglages(),
	]);
	if ((aVenir.results[0] as { n: number }).n >= limites(moi(c).formule).evenements) {
		return refusEvenement(c);
	}
	const modele = lireExemple(c.req.query("comme")),
		r = reglages(regles);
	return afficher(
		c,
		modele ? (
			<Editeur e={recreer(modele)} r={r} modele={modele} />
		) : (
			<Editeur e={exemple({ titre: "", lieu: "" })} r={r} />
		),
	);
});
evenements.post("/nouveau", exigerCompte, (c) => enregistrer(c, null));
evenements.get("/:code/modifier", async (c) => {
	const {
		e,
		autres: [regles],
	} = await lireGere(c, requeteReglages());
	return e ? afficher(c, <Editeur e={e} r={reglages(regles)} />) : c.notFound();
});
evenements.post("/:code/modifier", async (c) => {
	const e = await monEvenement(c);
	return e ? enregistrer(c, e) : c.notFound();
});

async function enregistrer(c: C, ancien: Gere | null) {
	const f = (await c.req.parseBody()) as Formulaire;
	const { e, erreurs } = lireEvenement(f);
	if (ancien) {
		Object.assign(e, {
			id: ancien.id,
			code: ancien.code,
			publie: ancien.publie,
			photo_demandee_le: ancien.photo_demandee_le,
			photo_payee_le: ancien.photo_payee_le,
			photo_posee_le: ancien.photo_posee_le,
			photo_modele: ancien.photo_modele,
			modifie_le: Number(texte(f, "version")) || ancien.modifie_le,
		});
	}
	if (Object.keys(erreurs).length) {
		return afficher(
			c,
			<Editeur e={e} r={await lireReglages()} erreurs={erreurs} photo={!!texte(f, "photo")} />,
			422,
		);
	}
	// À plusieurs, le dernier enregistrement effacerait sans le dire celui d'un autre : on prévient, puis on laisse choisir.
	const autre = ancien?.equipe ? await modifiePar(ancien, e.modifie_le) : null;
	if (ancien && autre !== null) {
		e.modifie_le = ancien.modifie_le;
		return afficher(
			c,
			<Editeur e={e} r={await lireReglages()} autre={autre || ancien.createur} />,
			409,
		);
	}
	e.modifie_le = Date.now();
	if (ancien) {
		// Repousser un événement passé le fait compter de nouveau dans la formule.
		const max = limites(ancien.formule).evenements;
		const r = await db()
			.prepare(
				`UPDATE evenements SET ${COLONNES.map((k) => `${k} = ?`).join(", ")} WHERE id = ? AND (date >= ? OR ? < ?
				OR (SELECT COUNT(*) FROM evenements WHERE utilisateur_id = ? AND date >= ?) < ?)`,
			)
			.bind(
				...COLONNES.map((k) => e[k]),
				e.id,
				jour(),
				e.date,
				jour(),
				ancien.utilisateur_id,
				jour(),
				max,
			)
			.run();
		if (!r.meta.changes) {
			const date = `Limite atteinte : ${laFormule(ancien)} permet ${max} événement${max > 1 ? "s" : ""} à venir.`;
			return afficher(c, <Editeur e={e} r={await lireReglages()} erreurs={{ date }} />, 422);
		}
		await noter(ancien, "carton", { le: e.modifie_le });
	} else {
		const cree = await creer(c, e);
		if (!cree) {
			return refusEvenement(c);
		}
		Object.assign(e, cree);
	}
	message(c, "Carton enregistré.");
	// Un carton neuf, ou la fenêtre de l'option : la page de la photo vient ensuite.
	const suite = !ancien || texte(f, "photo") ? "/fichiers" : "";
	return c.redirect(`/evenements/${e.code}${suite}`, 303);
}

/** Ce qui sert à créer le carton. Aucun fichier de client ne passe par le site : il les envoie sur WhatsApp. */
evenements.get("/:code/fichiers", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	return afficher(
		c,
		cleAffiche(e.modele) ? (
			<PagePhoto e={e} r={await lireReglages()} />
		) : (
			<Fichiers e={e} lien={lienWhatsapp(env.WHATSAPP, messageFichiers(e))} />
		),
	);
});

/** L'option photo : la demande est notée pour l'administration, puis WhatsApp s'ouvre avec le message prêt. */
evenements.post("/:code/photo", async (c) => {
	const e = await monEvenement(c);
	if (!e || !cleAffiche(e.modele)) {
		return c.notFound();
	}
	const r = await lireReglages();
	if (!etatPhoto(e)) {
		await db()
			.prepare("UPDATE evenements SET photo_demandee_le = ? WHERE id = ?")
			.bind(Date.now(), e.id)
			.run();
		await noter(e, "photo");
	}
	const texteMessage = messagePhoto(e, nomModele(e.modele), r.prix_photo);
	return c.redirect(lienWhatsapp(env.WHATSAPP, texteMessage), 303);
});

export const numeroPage = (c: C) => Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1);
const PAR_PAGE = 100;
/** Une page de la liste. La base cherche, trie et découpe : charger 2 000 invités épuiserait le calcul permis. */
async function pageInvites(
	c: C,
	q: string,
	condition: string,
	page = numeroPage(c),
): Promise<{ e: Gere; s: Stats; invites: Array<Ligne>; page: number; pages: number } | null> {
	const {
		e,
		autres: [liste, s],
	} = await lireGere(
		c,
		db()
			.prepare(
				`SELECT id, jeton, nom, telephone, places, numero_table, reponse, presents, message, arrives, envoye_le, vu_le,
				COUNT(*) OVER () trouves FROM invites WHERE ${DE_CE_CARTON} AND instr(cherche, ?5) AND ${condition}
				ORDER BY nom COLLATE NOCASE, id LIMIT ${PAR_PAGE} OFFSET ?6`,
			)
			.bind(...cles(c), sansAccents(q), (page - 1) * PAR_PAGE),
		db()
			.prepare(`SELECT ${STATS} FROM invites i WHERE ${DE_CE_CARTON}`)
			.bind(...cles(c)),
	);
	const invites = liste.results as Array<Ligne & { trouves: number }>;
	if (!e) {
		return null;
	}
	if (!invites.length && page > 1) {
		return pageInvites(c, q, condition, 1); // la liste a raccourci
	}
	const pages = Math.max(1, Math.ceil((invites[0]?.trouves ?? 0) / PAR_PAGE));
	return { e, s: s.results[0] as Stats, invites, page, pages };
}
const recherche = (c: C) => (c.req.query("q") ?? "").trim().slice(0, 60);

const FILTRES = new Map([
	["a_envoyer", A_ENVOYER],
	["attente", "reponse = 'attente'"],
	["oui", "reponse = 'oui'"],
	["non", "reponse = 'non'"],
]);
evenements.get("/:code", async (c) => {
	const q = recherche(c),
		filtre = c.req.query("filtre") ?? "";
	const l = await pageInvites(c, q, FILTRES.get(filtre) ?? "1");
	// Le prix n'est lu que si la fenêtre de l'option peut s'ouvrir.
	const offre = l && cleAffiche(l.e.modele) && !etatPhoto(l.e) ? await lireReglages() : null;
	return l
		? afficher(
				c,
				<PageEvenement
					{...l}
					offre={offre}
					q={q}
					filtre={filtre}
					origine={new URL(c.req.url).origin}
					reste={limites(l.e.formule).invites - l.s.total}
					apercuPerime={l.e.version_apercu !== l.e.modifie_le}
				/>,
			)
		: c.notFound();
});

/** Image montrée par WhatsApp : le navigateur la dessine à partir du carton (public/js/image.js). */
export async function garderApercu(c: C, e: Pick<Evenement, "id" | "modifie_le"> | null) {
	if (!e) {
		return c.notFound();
	}
	const o = new Uint8Array(await c.req.arrayBuffer());
	const jpeg = o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff;
	if (!jpeg || c.req.query("version") !== String(e.modifie_le)) {
		return c.text("Image refusée", 422);
	}
	await db()
		.prepare("INSERT OR REPLACE INTO apercus VALUES (?, ?, ?)")
		.bind(e.id, e.modifie_le, o.toBase64())
		.run();
	return c.body(null, 204);
}
evenements.post("/:code/apercu-lien", async (c) => garderApercu(c, await monEvenement(c)));

evenements.post("/:code/publier", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	await db()
		.prepare("UPDATE evenements SET publie = ?, supprime_par = NULL WHERE id = ?")
		.bind(e.publie ? 0 : 1, e.id)
		.run();
	await noter(e, e.publie ? "depublie" : "publie");
	message(
		c,
		e.publie ? "Votre carton n'est plus visible par les invités." : "Votre carton est en ligne.",
	);
	return c.redirect(`/evenements/${e.code}`, 303);
});

evenements.post("/:code/dupliquer", async (c) => {
	const e = await monCarton(c);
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
	message(c, "Copie créée, sans les invités.");
	return c.redirect(`/evenements/${copie.code}/modifier`, 303);
});

evenements.get("/:code/supprimer", async (c) => {
	const e = await monEvenement(c);
	return e ? afficher(c, <Confirmer e={e} invites={await nombreInvites(e.id)} />) : c.notFound();
});
evenements.post("/:code/supprimer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	if (e.auxiliaire) {
		// Un lien peut tomber entre de mauvaises mains : rien n'est effacé sans le créateur.
		await db()
			.prepare("UPDATE evenements SET publie = 0, supprime_par = ? WHERE id = ?")
			.bind(e.auxiliaire, e.id)
			.run();
		await noter(e, "supprime");
		message(c, `« ${e.titre} » est supprimé. ${e.createur} peut encore le restaurer.`);
		return c.redirect("/", 303);
	}
	await db().batch(
		["apercus", "photos", "invites", "auxiliaires", "journal"]
			.map((t) => db().prepare(`DELETE FROM ${t} WHERE evenement_id = ?`).bind(e.id))
			.concat(db().prepare("DELETE FROM evenements WHERE id = ?").bind(e.id)),
	);
	message(c, "Événement supprimé.");
	return c.redirect("/evenements", 303);
});
evenements.post("/:code/restaurer", async (c) => {
	const e = await monCarton(c);
	if (!e) {
		return c.notFound();
	}
	await db().prepare("UPDATE evenements SET supprime_par = NULL WHERE id = ?").bind(e.id).run();
	message(c, "Événement restauré. Publiez-le pour que vos invités puissent ouvrir leur carton.");
	return c.redirect(`/evenements/${e.code}`, 303);
});

// ---------- Invités ----------

const CHAMPS_INVITE = "evenement_id, jeton, nom, telephone, places, numero_table, cherche";
/** L'événement et l'invité de l'adresse, désigné par son numéro ou par le jeton de son lien. */
async function monInvite(c: C, par: "id" | "jeton"): Promise<{ e: Gere; i: Invite } | null> {
	const {
		e,
		autres: [invite],
	} = await lireGere(
		c,
		db()
			.prepare(`SELECT * FROM invites WHERE ${DE_CE_CARTON} AND ${par} = ?5`)
			.bind(...cles(c), c.req.param(par) ?? ""),
	);
	const i = invite.results[0] as Invite | undefined;
	return e && i ? { e, i } : null;
}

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
				`INSERT INTO invites (${CHAMPS_INVITE}) SELECT ?, ?, ?, ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM invites WHERE evenement_id = ?) < ?`,
			)
			.bind(
				e.id,
				jeton(16),
				i.nom,
				i.telephone,
				i.places,
				i.numero_table,
				i.cherche,
				e.id,
				limites(e.formule).invites,
			)
			.run();
		if (r.meta.changes) {
			await noter(e, "ajout");
			message(c, `${i.nom} : ajouté à la liste.`);
			return c.redirect(
				`/evenements/${e.code}${texte(f, "encore") ? "/invites/ajouter" : ""}`,
				303,
			);
		}
		erreurs["nom"] = `La limite d'invités de ${laFormule(e)} est atteinte.`;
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
	const max = limites(e.formule).invites;
	if (!erreurs.length) {
		// Un seul paramètre JSON : D1 limite une requête à 100 paramètres.
		const r = await db()
			.prepare(
				`INSERT INTO invites (${CHAMPS_INVITE}) SELECT ?1, value->>'jeton', value->>'nom', value->>'telephone', value->>'places', value->>'numero_table', value->>'cherche'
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
			await noter(e, "ajout", { nombre: invites.length });
			message(c, `${invites.length} invité${invites.length > 1 ? "s ajoutés" : " ajouté"}.`);
			return c.redirect(`/evenements/${e.code}`, 303);
		}
		const reste = Math.max(0, max - (await nombreInvites(e.id)));
		erreurs.push(
			`Cette liste compte ${invites.length} invité${invites.length > 1 ? "s" : ""}, et ${laFormule(e)} n'en accepte plus${reste ? ` que ${reste}` : ""}.`,
		);
	}
	return afficher(c, <Importer e={e} brut={brut} erreurs={erreurs.slice(0, 10)} />, 422);
});

/** Empêche Excel d'exécuter un texte saisi par un invité. */
const cellule = (texteSaisi: string) => {
	const s = /^(?:[=@\t\r]|[+-](?![\d\s]+$))/.test(texteSaisi) ? `'${texteSaisi}` : texteSaisi;
	return /[";\n\r]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};
type LigneExport = [
	string,
	string,
	number,
	string,
	string,
	number | null,
	number,
	number,
	string,
	string,
];
evenements.get("/:code/invites/export.csv", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const lignes = await db()
		.prepare(
			`SELECT nom, telephone, places, numero_table, CASE reponse WHEN 'oui' THEN 'Présent' WHEN 'non' THEN 'Absent' ELSE 'En attente' END,
			repondu_le, presents, arrives, message, jeton FROM invites WHERE evenement_id = ? ORDER BY nom COLLATE NOCASE`,
		)
		.bind(e.id)
		.raw<LigneExport>();
	const lien = new URL(`/i/${e.code}/`, c.req.url).href;
	// Le suédois écrit « 2027-02-21 15:00 », qu'Excel reconnaît comme une date.
	const quand = format("sv-SE", {
		timeZone: e.fuseau,
		dateStyle: "short",
		timeStyle: "short",
	});
	let csv = "\uFEFFNom;Téléphone;Places;Table;Réponse;Répondu le;Présents;Arrivés;Message;Lien\r\n";
	for (const [
		nom,
		tel,
		places,
		table,
		reponse,
		le,
		presents,
		arrives,
		mot,
		jetonInvite,
	] of lignes) {
		csv += `${cellule(nom)};${cellule(tel)};${places};${cellule(table)};${reponse};${le ? quand.format(le) : ""};${presents};${arrives};${cellule(mot)};${lien}${jetonInvite}\r\n`;
	}
	return c.body(csv, 200, {
		"Content-Type": "text/csv; charset=utf-8",
		"Content-Disposition": `attachment; filename="invites-${e.code}.csv"`,
	});
});

evenements.get("/:code/invites/:id{[0-9]+}", async (c) => {
	const m = await monInvite(c, "id");
	return m ? afficher(c, <FicheInvite e={m.e} valeurs={m.i} id={m.i.id} />) : c.notFound();
});
evenements.post("/:code/invites/:id{[0-9]+}", async (c) => {
	const m = await monInvite(c, "id");
	if (!m) {
		return c.notFound();
	}
	const { e, i: ancien } = m;
	const f = (await c.req.parseBody()) as Formulaire;
	const { i, erreurs } = lireInvite(
		texte(f, "nom"),
		texte(f, "telephone"),
		texte(f, "places"),
		texte(f, "numero_table"),
	);
	// « attente », « non » ou le nombre de personnes présentes. Laissée telle quelle dans le formulaire, la réponse
	// reste celle de la base : l'invité a pu répondre entre-temps.
	const actuelle = String(ancien.presents || ancien.reponse),
		saisie = texte(f, "reponse"),
		choix = !saisie || saisie === texte(f, "reponse_vue") ? actuelle : saisie,
		presents = Math.max(0, Math.min(Math.trunc(Number(choix)) || 0, i.places)),
		reponse = presents ? "oui" : choix === "non" ? "non" : "attente";
	if (Object.keys(erreurs).length) {
		return afficher(
			c,
			<FicheInvite
				e={e}
				valeurs={{ ...i, reponse, presents }}
				reponseVue={actuelle}
				id={ancien.id}
				erreurs={erreurs}
			/>,
			422,
		);
	}
	await db()
		.prepare(
			`UPDATE invites SET nom = ?1, telephone = ?2, places = ?3, numero_table = ?4, cherche = ?9, arrives = MIN(arrives, ?3),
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
			i.cherche,
		)
		.run();
	await noter(e, "modif", { noms: i.nom });
	message(c, `${i.nom} : enregistré.`);
	return c.redirect(`/evenements/${e.code}`, 303);
});
evenements.post("/:code/invites/:id{[0-9]+}/supprimer", async (c) => {
	const m = await monInvite(c, "id");
	if (!m) {
		return c.notFound();
	}
	const { e, i } = m;
	await db().prepare("DELETE FROM invites WHERE id = ?").bind(i.id).run();
	await noter(e, "retrait", { noms: i.nom });
	message(c, `${i.nom} : retiré de la liste.`);
	return c.redirect(`/evenements/${e.code}`, 303);
});

/** Ouvre WhatsApp avec le message prêt ; l'organisateur l'envoie lui-même. */
evenements.post("/:code/invites/:id{[0-9]+}/envoyer", async (c) => {
	const m = await monInvite(c, "id");
	if (!m) {
		return c.notFound();
	}
	const { e, i } = m;
	if (!e.publie) {
		message(c, "Publiez d'abord le carton, sinon le lien ne s'ouvrira pas.", true);
		return c.redirect(`/evenements/${e.code}`, 303);
	}
	await db().prepare("UPDATE invites SET envoye_le = ? WHERE id = ?").bind(Date.now(), i.id).run();
	await noter(e, "envoi");
	const valeurs: Record<string, string> = {
		nom: i.nom,
		titre: titreComplet(e),
		lien: new URL(`/i/${e.code}/${i.jeton}`, c.req.url).href,
	};
	const t = e.message_envoi.replaceAll(/\{(nom|titre|lien)\}/g, (_, k: string) => valeurs[k]);
	return c.redirect(lienWhatsapp(numeroWhatsapp(i.telephone, e.indicatif), t), 303);
});

// ---------- Jour J ----------

evenements.get("/:code/entree", async (c) => {
	const q = recherche(c),
		l = await pageInvites(c, q, q ? "1" : "(reponse = 'oui' OR arrives > 0)");
	return l ? afficher(c, <Porte {...l} q={q} />) : c.notFound();
});

/** Ouverte par le QR code de l'invité, scanné avec l'appareil photo de l'organisateur. */
export const entree = new Hono<Env>();
entree.use(exigerAcces);
entree.get("/:code/:jeton", async (c) => {
	const m = await monInvite(c, "jeton");
	if (!m) {
		return c.notFound();
	}
	const { e, i } = m;
	const heure = i.arrive_le
		? format("en-GB", {
				timeZone: e.fuseau,
				hour: "2-digit",
				minute: "2-digit",
			}).format(i.arrive_le)
		: "";
	return afficher(c, <Porte e={e} scan={i} arriveA={heure && heureLongue(heure)} />);
});
entree.post("/:code/:jeton", async (c) => {
	const m = await monInvite(c, "jeton");
	if (!m) {
		return c.notFound();
	}
	const { e, i } = m;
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
	if (n > i.arrives) {
		await noter(e, "entree", { nombre: n - i.arrives });
	}
	message(
		c,
		n
			? `${i.nom} : ${n} entrée${n > 1 ? "s" : ""} enregistrée${n > 1 ? "s" : ""}.`
			: `${i.nom} : entrée annulée.`,
	);
	return c.redirect(`/evenements/${e.code}/entree`, 303);
});
