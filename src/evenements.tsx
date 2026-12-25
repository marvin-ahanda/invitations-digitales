/** Espace de l'organisateur : cartons, invités, envois et accueil le jour J. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import {
	A_VALIDER,
	accesPerdu,
	acteur,
	cles,
	DE_CE_CARTON,
	JE_GERE,
	lireGere,
	modifiePar,
	monCarton,
	monEvenement,
	noter,
} from "./acces.ts";
import type { Gere } from "./acces.ts";
import { auxiliaires } from "./auxiliaires.tsx";
import { changerProduction, lireDossier, recopierDroits, requeteCommande } from "./commandes.ts";
import { exigerAcces, exigerCompte } from "./comptes.tsx";
import { lireExemple, recreer } from "./exemples.ts";
import { forfait } from "./forfait.tsx";
import { galerie } from "./galerie.tsx";
import {
	bilan,
	contenuDe,
	DROITS,
	forfaits,
	lireGrille,
	lireNombre,
	numero,
	peut,
	premierAvec,
	requeteForfaits,
} from "./forfaits.ts";
import type { Droit } from "./forfaits.ts";
import {
	exemple,
	format,
	heureLongue,
	jeton,
	jour,
	lienWhatsapp,
	limites,
	messagePhoto,
	numeroWhatsapp,
	SAISIS,
	sansAccents,
	titreComplet,
} from "./modele.ts";
import type { Evenement, Invite, Ligne, Stats } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { lireEvenement, lireInvite, lireListe, Presents, texte } from "./saisie.ts";
import type { Formulaire, SaisieInvite } from "./saisie.ts";
import { cleAffiche, nomModele } from "./themes.ts";
import { Apercu, Editeur } from "./vues/editeur.tsx";
import {
	Confirmer,
	FicheInvite,
	Importer,
	PageEvenement,
	tauxDe,
	Porte,
	Tableau,
} from "./vues/gestion.tsx";
import type { Confie } from "./vues/gestion.tsx";
import type { Depasse } from "./vues/forfait.tsx";
import { PagePhoto } from "./vues/photo.tsx";
import { qrCode } from "./vues/carton.tsx";
import { validation } from "./validation.tsx";

const db = () => env.DB;

// Rien à envoyer à qui a déjà ouvert son carton ou s'est inscrit lui-même.
const A_ENVOYER = "envoye_le IS NULL AND vu_le IS NULL AND reponse = 'attente'";
export const STATS = `COUNT(i.id) total, COALESCE(SUM(places), 0) inscrits, COALESCE(SUM(${A_ENVOYER}), 0) a_envoyer, COUNT(vu_le) vus,
	COALESCE(SUM(reponse = 'oui'), 0) oui, COALESCE(SUM(reponse = 'non'), 0) non, COALESCE(SUM(reponse = 'attente'), 0) attente,
	COALESCE(SUM(presents), 0) personnes, COALESCE(SUM(arrives), 0) arrives`;

const stats = (id: number) =>
	db().prepare(`SELECT ${STATS} FROM invites i WHERE evenement_id = ?`).bind(id);
const nombreInvites = async (id: number) => (await stats(id).first<number>("total"))!;

type C = Context<Env>;
/** Le compte connecté, sur les pages qui en demandent un. Un auxiliaire peut ne pas en avoir. */
const moi = (c: C) => c.var.utilisateur!;

const COLONNES = [...SAISIS, "modifie_le", "cherche"] as const;

/** Ceux qui comptent dans la limite du compte : à venir, et sans paiement. */
const COMPTES = `SELECT COUNT(*) FROM evenements WHERE utilisateur_id = ? AND date >= ?
	AND NOT EXISTS (SELECT 1 FROM commandes WHERE evenement_id = evenements.id AND paye > 0)`;
/** Crée l'événement et sa commande, si le compte n'en a pas déjà trop (contrôle et insertion en une requête). */
async function creer(c: C, e: Evenement, nombre: number): Promise<string | null> {
	const code = jeton(10),
		pro = moi(c).formule === "pro";
	const [r] = await db().batch([
		db()
			.prepare(
				`INSERT INTO evenements (utilisateur_id, code, ${COLONNES.join(", ")})
				SELECT ?, ?, ${COLONNES.map(() => "?").join(", ")} WHERE (${COMPTES}) < ?`,
			)
			.bind(
				moi(c).id,
				code,
				...COLONNES.map((k) => e[k]),
				moi(c).id,
				jour(),
				limites(moi(c).formule).evenements,
			),
		requeteCommande(code, nombre, pro),
		...(pro ? [recopierDroits(code)] : []),
	]);
	return r.meta.changes ? code : null;
}
const refusEvenement = (c: C) => {
	const n = limites(moi(c).formule).evenements;
	message(
		c,
		`Vous avez déjà ${n} événements à venir sans forfait payé. Supprimez-en un pour en créer un autre.`,
		true,
	);
	return c.redirect("/evenements", 303);
};

export const evenements = new Hono<Env>();
evenements.use(exigerAcces);
evenements.route("/:code/auxiliaires", auxiliaires);
evenements.route("/:code/forfait", forfait);
evenements.route("/:code/galerie", galerie);
evenements.route("/:code/validation", validation);

/** Une page que le forfait n'ouvre pas : on dit laquelle, et on mène aux forfaits. */
function reserve(c: C, e: Gere, droit: Droit): Response | null {
	if (peut(e, droit)) {
		return null;
	}
	message(c, `« ${DROITS[droit]} » n'est pas compris dans votre forfait actuel.`, true);
	return c.redirect(`/evenements/${e.code}/forfait`, 303);
}

/** Les cartons de ce compte, et ceux qu'on a confiés à cet appareil. */
evenements.get("/", async (c) => {
	const { results } = await db()
		.prepare(
			`SELECT evenements.*, ${STATS}, ${A_VALIDER},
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
	const { e } = lireEvenement(f),
		code = texte(f, "code"),
		studio = c.var.utilisateur?.admin && texte(f, "studio"),
		image = (nom: string) => (/^[a-z0-9]{16}$/.test(texte(f, nom)) ? texte(f, nom) : null);
	if (!/^([a-z0-9]{10})?$/.test(code)) {
		return c.notFound();
	}
	// Les images déjà posées se voient aussi dans l'aperçu : le formulaire rappelle lesquelles.
	return c.html(
		<Apercu
			e={{
				...e,
				code,
				...(studio ? { images: `/admin/studio/${code}/image` } : null),
				calque_id: image("calque_id"),
				couverture_id: image("couverture_id"),
				couverture_taille: /^\d{1,5}x\d{1,5}$/.exec(texte(f, "couverture_taille"))?.[0] ?? "9x16",
				photo_modele: texte(f, "photo_modele"),
				droits: texte(f, "droits"),
			}}
		/>,
	);
});

evenements.get("/nouveau", exigerCompte, async (c) => {
	const [aVenir, regles] = await db().batch([
		db().prepare(`SELECT (${COMPTES}) n`).bind(moi(c).id, jour()),
		requeteForfaits(),
	]);
	if ((aVenir.results[0] as { n: number }).n >= limites(moi(c).formule).evenements) {
		return refusEvenement(c);
	}
	const modele = lireExemple(c.req.query("comme")),
		grille = forfaits(regles),
		nombre = lireNombre(c.req.query("invites") ?? "") ?? undefined,
		offert = moi(c).formule === "pro";
	return afficher(
		c,
		modele ? (
			<Editeur
				e={recreer(modele)}
				grille={grille}
				nombre={nombre}
				offert={offert}
				modele={modele}
			/>
		) : (
			<Editeur
				e={exemple({ titre: "", lieu: "" })}
				grille={grille}
				nombre={nombre}
				offert={offert}
			/>
		),
	);
});
evenements.post("/nouveau", exigerCompte, (c) => enregistrer(c, null));
evenements.get("/:code/modifier", async (c) => {
	const {
		e,
		autres: [regles],
	} = await lireGere(c, requeteForfaits());
	return e ? afficher(c, <Editeur e={e} grille={forfaits(regles)} />) : c.notFound();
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
			calque_id: ancien.calque_id,
			couverture_id: ancien.couverture_id,
			couverture_taille: ancien.couverture_taille,
			photo_modele: ancien.photo_modele,
			capacite: ancien.capacite,
			droits: ancien.droits,
			modifie_le: Number(texte(f, "version")) || ancien.modifie_le,
		});
	}
	const offert = !ancien && moi(c).formule === "pro",
		nombre = ancien || offert ? 1 : lireNombre(texte(f, "nombre"));
	if (!nombre) {
		erreurs["nombre"] = "Indiquez combien de personnes vous invitez, vous pourrez le changer.";
	}
	if (Object.keys(erreurs).length) {
		return afficher(
			c,
			<Editeur
				e={e}
				grille={await lireGrille()}
				nombre={nombre ?? undefined}
				offert={offert}
				erreurs={erreurs}
				photo={!!texte(f, "photo")}
			/>,
			422,
		);
	}
	// À plusieurs, le dernier enregistrement effacerait sans le dire celui d'un autre : on prévient, puis on laisse choisir.
	const autre = ancien?.equipe ? await modifiePar(ancien, e.modifie_le) : null;
	if (ancien && autre !== null) {
		e.modifie_le = ancien.modifie_le;
		return afficher(
			c,
			<Editeur e={e} grille={await lireGrille()} autre={autre || ancien.createur} />,
			409,
		);
	}
	e.modifie_le = Date.now();
	if (ancien) {
		// Repousser un événement passé le fait compter de nouveau dans la limite du compte.
		const max = limites(ancien.formule).evenements;
		const r = await db()
			.prepare(
				`UPDATE evenements SET ${COLONNES.map((k) => `${k} = ?`).join(", ")} WHERE id = ? AND (date >= ? OR ? < ?
				OR (${COMPTES}) < ?)`,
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
			const date = `Limite atteinte : ${max} événements à venir sans forfait payé.`;
			return afficher(c, <Editeur e={e} grille={await lireGrille()} erreurs={{ date }} />, 422);
		}
		await noter(ancien, "carton", { le: e.modifie_le });
	} else {
		// La photo demande un forfait payant : le nombre d'invités monte au minimum du premier qui la comprend.
		const premier = texte(f, "photo") ? premierAvec(await lireGrille(), "photo") : null,
			code = await creer(c, e, Math.max(nombre!, premier && !offert ? premier.min : 1));
		if (!code) {
			return refusEvenement(c);
		}
		e.code = code;
	}
	message(c, "Carton enregistré.");
	if (!ancien && !offert) {
		// La commande vient avant tout le reste, sauf si le forfait gratuit suffit.
		const gratuit = nombre! <= e.capacite && !texte(f, "photo");
		return c.redirect(`/evenements/${e.code}${gratuit ? "" : "/forfait"}`, 303);
	}
	return c.redirect(`/evenements/${e.code}${texte(f, "photo") ? "/fichiers" : ""}`, 303);
}

/** Ce qui sert à créer le carton. Aucun fichier de client ne passe par le site : il les envoie sur WhatsApp. */
evenements.get("/:code/fichiers", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	return reserve(c, e, "photo") ?? afficher(c, <PagePhoto e={e} d={await lireDossier(e.id)} />);
});

/** La photo du client : sa demande est notée pour l'administration, puis WhatsApp s'ouvre avec le message prêt. */
evenements.post("/:code/photo", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const refus = reserve(c, e, "photo");
	if (refus) {
		return refus;
	}
	const { commande } = await lireDossier(e.id);
	if (!e.photo_demandee_le || commande.production === "received") {
		await db().batch([
			db()
				.prepare(
					"UPDATE evenements SET photo_demandee_le = COALESCE(photo_demandee_le, ?) WHERE id = ?",
				)
				.bind(Date.now(), e.id),
			...(commande.production === "received"
				? changerProduction(commande.id, "awaiting_assets", acteur(e))
				: []),
		]);
		await noter(e, "photo");
	}
	const texteMessage = messagePhoto(
		e,
		numero(commande),
		cleAffiche(e.modele) ? nomModele(e.modele) : "",
		contenuDe(commande).photos,
	);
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
	// Les forfaits ne sont lus que si la fenêtre qui les présente peut s'ouvrir.
	const offre = l && cleAffiche(l.e.modele) && !peut(l.e, "photo") ? await lireGrille() : null;
	return l
		? afficher(
				c,
				<PageEvenement
					{...l}
					offre={offre}
					q={q}
					filtre={filtre}
					origine={new URL(c.req.url).origin}
					reste={l.e.capacite - l.s.inscrits}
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
	const { commande } = await lireDossier(e.id);
	const copie = await creer(
		c,
		{ ...e, titre: `${e.titre.slice(0, 51)} (copie)`, modifie_le: Date.now() },
		commande.nombre_invites,
	);
	if (!copie) {
		return refusEvenement(c);
	}
	message(c, "Copie créée, sans les invités ni le forfait payé.");
	return c.redirect(`/evenements/${copie}/modifier`, 303);
});

evenements.get("/:code/supprimer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const { commande } = await lireDossier(e.id);
	return afficher(
		c,
		<Confirmer e={e} invites={await nombreInvites(e.id)} paye={commande.paye > 0} />,
	);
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
	await db().batch([
		// La commande reste, avec ses paiements : c'est la trace comptable. Elle garde le titre.
		db().prepare("UPDATE commandes SET titre = ? WHERE evenement_id = ?").bind(e.titre, e.id),
		db()
			.prepare("UPDATE evenements SET couverture_id = NULL, calque_id = NULL WHERE id = ?")
			.bind(e.id),
		...["versions", "apercus", "photos", "galerie_photos", "invites", "auxiliaires", "journal"].map(
			(t) => db().prepare(`DELETE FROM ${t} WHERE evenement_id = ?`).bind(e.id),
		),
		// Ses photos partent avec lui. Les fichiers du propriétaire du site restent dans sa bibliothèque.
		db().prepare("DELETE FROM fichiers WHERE evenement_id = ? AND origine = 'client'").bind(e.id),
		db().prepare("DELETE FROM evenements WHERE id = ?").bind(e.id),
	]);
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

const CHAMPS_INVITE =
	"evenement_id, jeton, nom, telephone, places, numero_table, cherche, cle_nom, cle_tel";

/** Le nom de qui, dans la liste, est la même personne : même numéro, ou même nom quand l'un des deux n'a pas de numéro. */
export const doublon = (id: number, i: Pick<SaisieInvite, "cle_nom" | "cle_tel">, sauf = 0) =>
	db()
		.prepare(
			`SELECT nom FROM invites WHERE evenement_id = ?1 AND id <> ?4 AND ((?3 <> '' AND cle_tel = ?3)
			OR (cle_nom = ?2 AND (cle_tel = '' OR ?3 = ''))) LIMIT 1`,
		)
		.bind(id, i.cle_nom, i.cle_tel, sauf)
		.first<string>("nom");

/** Ce qu'il faudrait pour accueillir ce nombre de personnes : le forfait suivant et son complément. */
async function depassement(e: Gere, personnes: number): Promise<Depasse> {
	const d = await lireDossier(e.id);
	return {
		commande: d.commande,
		personnes,
		bilan: bilan({ ...d.commande, nombre_invites: personnes }, d.grille, d.r.acompte),
	};
}
/** Les accompagnateurs sur une même invitation sont réservés au forfait qui les gère. */
const SEUL =
	"Votre forfait prévoit une personne par invitation : ajoutez chaque accompagnateur à part.";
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
	return e ? (reserve(c, e, "liste") ?? afficher(c, <FicheInvite e={e} />)) : c.notFound();
});
evenements.post("/:code/invites/ajouter", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const refus = reserve(c, e, "liste");
	if (refus) {
		return refus;
	}
	const f = (await c.req.parseBody()) as Formulaire;
	const { i, erreurs } = lireInvite(
		texte(f, "nom"),
		texte(f, "telephone"),
		texte(f, "places"),
		texte(f, "numero_table"),
		e.indicatif,
	);
	let trop: Depasse | undefined;
	if (i.places > 1 && !peut(e, "accompagnateurs")) {
		erreurs["places"] = SEUL;
	}
	if (!Object.keys(erreurs).length) {
		const deja = await doublon(e.id, i);
		if (deja) {
			erreurs["nom"] = `Cette personne est déjà dans la liste : ${deja}.`;
		}
	}
	if (!Object.keys(erreurs).length) {
		const r = await db()
			.prepare(
				`INSERT INTO invites (${CHAMPS_INVITE}) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9
				WHERE (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?1) + ?5
					<= (SELECT capacite FROM evenements WHERE id = ?1)`,
			)
			.bind(
				e.id,
				jeton(16),
				i.nom,
				i.telephone,
				i.places,
				i.numero_table,
				i.cherche,
				i.cle_nom,
				i.cle_tel,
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
		trop = await depassement(e, (await stats(e.id).first<number>("inscrits"))! + i.places);
	}
	return afficher(
		c,
		<FicheInvite e={e} valeurs={i} erreurs={erreurs} {...(trop ? { trop } : {})} />,
		422,
	);
});

evenements.get("/:code/invites/importer", async (c) => {
	const e = await monEvenement(c);
	return e ? (reserve(c, e, "import_export") ?? afficher(c, <Importer e={e} />)) : c.notFound();
});
evenements.post("/:code/invites/importer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const refus = reserve(c, e, "import_export");
	if (refus) {
		return refus;
	}
	const brut = String((await c.req.parseBody())["liste"] ?? "").slice(0, 200_000);
	const { invites: lus, erreurs } = lireListe(brut, e.indicatif);
	if (!peut(e, "accompagnateurs") && lus.some((i) => i.places > 1)) {
		erreurs.push(SEUL);
	}
	let trop: Depasse | undefined;
	if (!erreurs.length) {
		// Une personne déjà dans la liste, ou écrite deux fois, n'est ajoutée qu'une fois.
		const presents = new Presents();
		const { results: deja } = await db()
			.prepare("SELECT cle_nom, cle_tel FROM invites WHERE evenement_id = ?")
			.bind(e.id)
			.all<Pick<SaisieInvite, "cle_nom" | "cle_tel">>();
		for (const i of deja) {
			presents.ajouter(i);
		}
		const invites = lus.filter((i) => {
				const nouveau = !presents.connait(i);
				presents.ajouter(i);
				return nouveau;
			}),
			personnes = invites.reduce((n, i) => n + i.places, 0),
			doubles = lus.length - invites.length,
			ecartes = doubles
				? ` ${doubles} doublon${doubles > 1 ? "s" : ""} laissé${doubles > 1 ? "s" : ""} de côté.`
				: "";
		if (!invites.length) {
			message(c, `Tous ces invités sont déjà dans la liste.`);
			return c.redirect(`/evenements/${e.code}`, 303);
		}
		// Un seul paramètre JSON : D1 limite une requête à 100 paramètres.
		const r = await db()
			.prepare(
				`INSERT INTO invites (${CHAMPS_INVITE}) SELECT ?1, value->>'jeton', value->>'nom', value->>'telephone', value->>'places', value->>'numero_table', value->>'cherche', value->>'cle_nom', value->>'cle_tel'
				FROM json_each(?2) WHERE (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?1) + ?3
					<= (SELECT capacite FROM evenements WHERE id = ?1)`,
			)
			.bind(e.id, JSON.stringify(invites.map((i) => ({ ...i, jeton: jeton(16) }))), personnes)
			.run();
		if (r.meta.changes) {
			await noter(e, "ajout", { nombre: invites.length });
			message(
				c,
				`${invites.length} invité${invites.length > 1 ? "s ajoutés" : " ajouté"}.${ecartes}`,
			);
			return c.redirect(`/evenements/${e.code}`, 303);
		}
		trop = await depassement(e, (await stats(e.id).first<number>("inscrits"))! + personnes);
	}
	return afficher(
		c,
		<Importer e={e} brut={brut} erreurs={erreurs.slice(0, 10)} {...(trop ? { trop } : {})} />,
		422,
	);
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
	const refus = reserve(c, e, "import_export");
	if (refus) {
		return refus;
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

evenements.get("/:code/statistiques.csv", async (c) => {
	const { e, autres } = await lireGere(
		c,
		db()
			.prepare(`SELECT ${STATS} FROM invites i WHERE ${DE_CE_CARTON}`)
			.bind(...cles(c)),
	);
	if (!e) {
		return c.notFound();
	}
	const refus = reserve(c, e, "statistiques");
	if (refus) {
		return refus;
	}
	const lignes = tauxDe(autres[0].results[0] as Stats).map(
		([nom, n, sur]) => `${nom};${n};${sur};${sur ? Math.round((n / sur) * 100) : 0}`,
	);
	return c.body(`\uFEFFMesure;Nombre;Sur;Pourcentage\r\n${lignes.join("\r\n")}\r\n`, 200, {
		"Content-Type": "text/csv; charset=utf-8",
		"Content-Disposition": `attachment; filename="statistiques-${e.code}.csv"`,
	});
});

/** Le QR code de l'événement, à imprimer ou à afficher : il ouvre le carton commun. */
evenements.get("/:code/qr.svg", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	return (
		reserve(c, e, "qr_evenement") ??
		c.body(qrCode(new URL(`/i/${e.code}`, c.req.url).href), 200, {
			"Content-Type": "image/svg+xml",
			"Cache-Control": "private, max-age=3600",
			...(c.req.query("telecharger") === undefined
				? null
				: { "Content-Disposition": `attachment; filename="qr-${e.code}.svg"` }),
		})
	);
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
		e.indicatif,
	);
	let trop: Depasse | undefined;
	if (i.places > Math.max(1, ancien.places) && !peut(e, "accompagnateurs")) {
		erreurs["places"] = SEUL;
	}
	if (i.nom !== ancien.nom || i.telephone !== ancien.telephone) {
		const deja = await doublon(e.id, i, ancien.id);
		if (deja) {
			erreurs["nom"] ??= `Cette personne est déjà dans la liste : ${deja}.`;
		}
	}
	// « attente », « non » ou le nombre de personnes présentes. Laissée telle quelle dans le formulaire, la réponse
	// reste celle de la base : l'invité a pu répondre entre-temps.
	const actuelle = String(ancien.presents || ancien.reponse),
		saisie = texte(f, "reponse"),
		choix = !saisie || saisie === texte(f, "reponse_vue") ? actuelle : saisie,
		presents = Math.max(0, Math.min(Math.trunc(Number(choix)) || 0, i.places)),
		reponse = presents ? "oui" : choix === "non" ? "non" : "attente";
	const refuser = () =>
		afficher(
			c,
			<FicheInvite
				e={e}
				valeurs={{ ...i, reponse, presents }}
				reponseVue={actuelle}
				id={ancien.id}
				erreurs={erreurs}
				{...(trop ? { trop } : {})}
			/>,
			422,
		);
	if (Object.keys(erreurs).length) {
		return refuser();
	}
	const r = await db()
		.prepare(
			`UPDATE invites SET nom = ?1, telephone = ?2, places = ?3, numero_table = ?4, cherche = ?9, arrives = MIN(arrives, ?3),
			repondu_le = CASE WHEN reponse = ?5 AND presents = ?6 THEN repondu_le ELSE ?7 END, reponse = ?5, presents = ?6,
			cle_nom = ?10, cle_tel = ?11 WHERE id = ?8 AND (?3 <= places OR ?3 +
			(SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = ?12 AND id <> ?8) <= (SELECT capacite FROM evenements WHERE id = ?12))`,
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
			i.cle_nom,
			i.cle_tel,
			e.id,
		)
		.run();
	if (!r.meta.changes) {
		const inscrits = (await stats(e.id).first<number>("inscrits"))!;
		trop = await depassement(e, inscrits - ancien.places + i.places);
		return refuser();
	}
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
	return l ? (reserve(c, l.e, "entree") ?? afficher(c, <Porte {...l} q={q} />)) : c.notFound();
});

/** Ouverte par le QR code de l'invité, scanné avec l'appareil photo de l'organisateur. */
export const entree = new Hono<Env>();
entree.use(exigerAcces);
entree.get("/:code/:jeton", async (c) => {
	const m = await monInvite(c, "jeton");
	if (!m) {
		return c.notFound();
	}
	const refus = reserve(c, m.e, "entree");
	if (refus) {
		return refus;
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
	const refus = reserve(c, m.e, "entree");
	if (refus) {
		return refus;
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
