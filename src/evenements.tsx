/** Espace de l'organisateur : cartons, invités, envois et accueil le jour J. */
import { personnaliser } from "./personnaliser.tsx";
import { changerPlan, lirePlan } from "./tables.tsx";
import { PlanTables } from "./vues/tables.tsx";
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
import { creationsDuCarton } from "./creations/base.ts";
import { changerNombre, lireDossier, recopierDroits, requeteCommande } from "./commandes.ts";
import { exigerAcces, exigerCompte } from "./comptes.tsx";
import { commencer, reprendre } from "./exemples.ts";
import { servir, taille } from "./fichiers.ts";
import { forfait } from "./forfait.tsx";
import {
	effacerInutiles,
	galerie,
	garderPhoto,
	lirePlaces,
	lireSaisie,
	permises,
	poserGalerie,
} from "./galerie.tsx";
import type { Saisie } from "./galerie.tsx";
import {
	bilan,
	DROITS,
	enApercu,
	forfaitPour,
	forfaits,
	lireGrille,
	lireNombre,
	peut,
	premierAvec,
	requeteForfaits,
} from "./forfaits.ts";
import type { Droit } from "./forfaits.ts";
import { etatLivre, livre } from "./livre.tsx";
import {
	format,
	heureLongue,
	jeton,
	jour,
	lienWhatsapp,
	limites,
	MES_IMAGES,
	numeroWhatsapp,
	PORTRAIT,
	SAISIS,
	sansAccents,
	titreComplet,
	TYPES,
} from "./modele.ts";
import type { Evenement, Invite, Ligne, Stats } from "./modele.ts";
import { lireReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import {
	changerHabit,
	lireEvenement,
	lireContacts,
	lireInvite,
	lireListe,
	texte,
} from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { detourerPourVisiteur, portraitPermis, rattacher, recevoirPortrait } from "./portrait.ts";
import { Apercu, Editeur, Pages, PAR_LOT } from "./vues/editeur.tsx";
import {
	Confirmer,
	Contacts,
	FicheInvite,
	Importer,
	PageEvenement,
	tauxDe,
	Porte,
	Tableau,
} from "./vues/gestion.tsx";
import type { Confie } from "./vues/gestion.tsx";
import { invitesDe } from "./vues/forfait.tsx";
import type { Depasse } from "./vues/forfait.tsx";
import { qrCode } from "./vues/reponse.tsx";
import { decouverte } from "./decouverte.tsx";
import { ChoixFete } from "./vues/choix.tsx";
import { FINIR } from "./vues/compte.tsx";
import { Attendre } from "./vues/decouverte.tsx";
import { validation } from "./validation.tsx";
import { noterDoublons, semblables } from "./doublons.ts";
import type { Semblable } from "./doublons.ts";
import {
	changerInvite,
	compterPersonnes,
	csvInvites,
	doublon,
	inscrire,
	lireReponse,
	nouveaux,
	SEUL,
} from "./invites.ts";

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

const COLONNES = [...SAISIS, "style", ...PORTRAIT, "modifie_le", "cherche"] as const;

/** Ceux qui comptent dans la limite du compte : à venir, et sans paiement. */
const COMPTES = `SELECT COUNT(*) FROM evenements WHERE utilisateur_id = ? AND date >= ?
	AND NOT EXISTS (SELECT 1 FROM commandes WHERE evenement_id = evenements.id AND paye > 0)`;
/**
 * Crée l'événement et sa commande, si le compte n'en a pas déjà trop (contrôle et insertion en une requête).
 * Rend son code, null si le compte est plein, ou le carton qui existe déjà pour cet événement.
 */
async function creer(
	c: C,
	e: Evenement,
	nombre: number,
	album: Saisie | null,
): Promise<string | Semblable | null> {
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
		rattacher(e, code),
		...(album ? poserGalerie(code, album) : []),
		recopierDroits(code),
	]);
	if (!r.meta.changes) {
		return null;
	}
	// Deux envois au même instant passeraient tous deux le premier contrôle : le dernier arrivé se retire.
	const id = r.meta.last_row_id,
		autres = await semblables(e, moi(c).id, { id }),
		avant = autres.find((x) => x.refus && x.id < id);
	if (avant) {
		await db().batch([
			// Ses photos reviennent au compte : le formulaire, montré de nouveau, les propose encore.
			db().prepare("DELETE FROM galerie_photos WHERE evenement_id = ?").bind(id),
			db()
				.prepare(
					"UPDATE fichiers SET evenement_id = NULL, utilisateur_id = ? WHERE evenement_id = ?",
				)
				.bind(moi(c).id, id),
			db().prepare("DELETE FROM commandes WHERE evenement_id = ?").bind(id),
			db().prepare("DELETE FROM evenements WHERE id = ?").bind(id),
		]);
		return avant;
	}
	await noterDoublons(e, moi(c).id, autres);
	return code;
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
// ---------- Ouvert à tous : un visiteur compose son carton et le voit dix secondes ----------

evenements.post("/apercu", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire;
	const { e } = lireEvenement(f, texte(f, "modele")),
		code = texte(f, "code"),
		studio = c.var.utilisateur?.admin && texte(f, "studio"),
		image = (nom: string) => (/^[a-z0-9]{16}$/.test(texte(f, nom)) ? texte(f, nom) : null);
	if (!/^([a-z0-9]{10})?$/.test(code)) {
		return c.notFound();
	}
	// Les images déjà posées se voient aussi dans l'aperçu : le formulaire rappelle lesquelles.
	const x: Evenement = {
		...e,
		code,
		images: studio ? `/admin/studio/${code}/image` : MES_IMAGES,
		calque_id: image("calque_id"),
		couverture_id: image("couverture_id"),
		couverture_taille: /^\d{1,5}x\d{1,5}$/.exec(texte(f, "couverture_taille"))?.[0] ?? "9x16",
		photo_modele: texte(f, "photo_modele"),
		droits: texte(f, "droits"),
	};
	const pages = c.req.query("pages");
	return c.html(
		pages === undefined ? <Apercu e={x} /> : <Pages e={x} cles={pages.split(",", PAR_LOT)} />,
	);
});

/** L'événement choisi, donné par l'adresse. */
function typeVoulu(c: C): string | undefined {
	const type = c.req.query("type") ?? "";
	return Object.hasOwn(TYPES, type) ? type : undefined;
}
/** Avant le formulaire, le client choisit ce qu'il fête. */
const choisirFete = (c: C) =>
	afficher(
		c,
		<ChoixFete invites={lireNombre(c.req.query("invites") ?? "")} visiteur={!c.var.utilisateur} />,
	);
/** Le formulaire s'ouvre sans compte. Reprendre un ancien carton, ou enregistrer le nouveau, en demande un. */
evenements.get("/nouveau", async (c, next) => {
	c.header("Cache-Control", "private, no-store");
	const finir = c.req.query("finir") !== undefined;
	if (c.var.utilisateur || c.req.query("copie") !== undefined) {
		return next();
	}
	if (finir) {
		return c.redirect(`/compte/inscription?suite=${encodeURIComponent(FINIR)}`);
	}
	if (!typeVoulu(c) && c.req.query("reprendre") === undefined) {
		return choisirFete(c);
	}
	const [grille, { photo_max: poidsMax }] = await Promise.all([lireGrille(), lireReglages()]),
		nombre = lireNombre(c.req.query("invites") ?? "");
	return afficher(
		c,
		<Editeur
			e={commencer(typeVoulu(c))}
			grille={grille}
			nombre={nombre ?? undefined}
			album={{ places: [], avant: "", poidsMax }}
			visiteur
		/>,
	);
});
evenements.get("/nouveau", exigerCompte, async (c) => {
	const [[aVenir, regles], { photo_max: poidsMax }] = await Promise.all([
		db().batch([db().prepare(`SELECT (${COMPTES}) n`).bind(moi(c).id, jour()), requeteForfaits()]),
		lireReglages(),
	]);
	if ((aVenir.results[0] as { n: number }).n >= limites(moi(c).formule).evenements) {
		return refusEvenement(c);
	}
	if (c.req.query("finir") !== undefined) {
		return afficher(c, <Attendre script="finir" />);
	}
	// « Réutiliser ce carton » : tout le style et les textes, pour un autre événement.
	const copie = c.req.query("copie"),
		source = copie
			? await db()
					.prepare("SELECT * FROM evenements WHERE code = ? AND utilisateur_id = ?")
					.bind(copie, moi(c).id)
					.first<Evenement>()
			: null;
	if (copie && !source) {
		return c.notFound();
	}
	if (!source && !typeVoulu(c)) {
		return choisirFete(c);
	}
	return afficher(
		c,
		<Editeur
			e={source ? reprendre(source) : commencer(typeVoulu(c))}
			grille={forfaits(regles)}
			nombre={lireNombre(c.req.query("invites") ?? "") ?? undefined}
			reprise={source?.titre}
			album={{ places: [], avant: "", poidsMax }}
		/>,
	);
});
/** Contrôle le carton d'un visiteur avant de le lui montrer. Rien n'est gardé. */
evenements.post("/verifier", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire,
		{ erreurs } = lireEvenement(f);
	return c.json({ erreurs });
});
evenements.post("/detourer", detourerPourVisiteur);
evenements.route("/decouvrir", decouverte);

// ---------- La suite demande un compte, ou un lien d'auxiliaire ----------

evenements.use(exigerAcces);
evenements.route("/:code/auxiliaires", auxiliaires);
evenements.route("/:code/forfait", forfait);
evenements.route("/:code/galerie", galerie);
/** L'ancienne page « Musique et vidéo » d'un carton. */
evenements.get("/:code/musique-video", async (c) => {
	const e = await monEvenement(c);
	return e ? c.redirect(`/creations?carton=${e.code}`) : c.notFound();
});
evenements.route("/:code/style", personnaliser);
evenements.route("/:code/livre-d-or", livre);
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

/** Une photo choisie avant que le carton existe : elle attend dans le compte. */
evenements.post("/portrait", exigerCompte, (c) =>
	recevoirPortrait(c, {
		auteur: moi(c).prenom,
		evenement_id: null,
		utilisateur_id: moi(c).id,
	}),
);
/** De même pour les photos de la galerie. */
evenements.post("/galerie", exigerCompte, (c) =>
	garderPhoto(c, {
		auteur: moi(c).prenom,
		evenement_id: null,
		utilisateur_id: moi(c).id,
	}),
);
evenements.post("/:code/portrait", async (c) => {
	const e = await monEvenement(c);
	return e ? recevoirPortrait(c, { auteur: acteur(e), evenement_id: e.id }) : c.notFound();
});
/** Les images de la première page, pour qui la prépare. Ses invités passent par l'adresse du carton. */
evenements.get("/images/:id", async (c) =>
	servir(
		c,
		await db()
			.prepare(
				`SELECT ${taille(c)} image FROM fichiers f WHERE id = ?1 AND (f.utilisateur_id = ?2 OR EXISTS (SELECT 1 FROM evenements
				WHERE ${JE_GERE} AND (?1 IN (couverture_id, calque_id)
					OR ?1 IN (SELECT fichier_id FROM galerie_photos WHERE evenement_id = evenements.id) OR (evenements.id = f.evenement_id AND f.origine = 'client'))))`,
			)
			.bind(c.req.param("id"), ...cles(c).slice(1))
			.first<string>("image"),
		"private, max-age=86400",
	),
);

evenements.post("/nouveau", exigerCompte, (c) => enregistrer(c, null));
evenements.get("/:code/modifier", async (c) => {
	const {
		e,
		autres: [regles],
	} = await lireGere(c, requeteForfaits());
	if (!e) {
		return c.notFound();
	}
	const [places, { photo_max: poidsMax }] = await Promise.all([lirePlaces(e.id), lireReglages()]);
	return afficher(
		c,
		<Editeur
			e={{ ...e, images: MES_IMAGES }}
			grille={forfaits(regles)}
			album={{ places, avant: places.join(), poidsMax }}
		/>,
	);
});
evenements.post("/:code/modifier", async (c) => {
	const e = await monEvenement(c);
	return e ? enregistrer(c, e) : c.notFound();
});

async function enregistrer(c: C, ancien: Gere | null) {
	const f = (await c.req.parseBody()) as Formulaire;
	const { e, erreurs } = lireEvenement(f, ancien?.modele);
	e.images = MES_IMAGES;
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
			style: changerHabit(ancien.style, f),
			capacite: ancien.capacite,
			droits: ancien.droits,
			modifie_le: Number(texte(f, "version")) || ancien.modifie_le,
		});
	}
	if (!(await portraitPermis(e, c.var.utilisateur?.id ?? 0, ancien?.id))) {
		Object.assign(e, { portrait_id: null, silhouette_id: null, cadrage: "" });
		erreurs["portrait"] = "Choisissez de nouveau votre photo : elle a attendu trop longtemps.";
	}
	const album = lireSaisie(f);
	if (album) {
		e.galerie_titre = album.titre;
		if (album.places.some(Boolean)) {
			const { places } = album;
			album.places = await permises(places, c.var.utilisateur?.id ?? 0, ancien?.id);
			if (album.places.join() !== places.join()) {
				erreurs["galerie"] =
					"Une photo de la galerie n'est plus disponible : ajoutez-la de nouveau, ou enregistrez sans elle.";
			}
		}
	}
	const offert = !ancien && moi(c).formule === "pro",
		// Le client veut que ses invités voient sa photo, réservée aux forfaits payants.
		veut = !!e.portrait_id && texte(f, "photo") === "1",
		nombre = lireNombre(texte(f, "nombre"));
	/** Le formulaire revient tel que le client l'a rempli. */
	const montrer = async (props: Partial<Parameters<typeof Editeur>[0]>, statut: 409 | 422) => {
		const [grille, { photo_max: poidsMax }] = await Promise.all([lireGrille(), lireReglages()]);
		return afficher(
			c,
			<Editeur
				e={e}
				grille={grille}
				nombre={nombre ?? undefined}
				album={album ? { ...album, poidsMax } : undefined}
				{...props}
			/>,
			statut,
		);
	};
	if (Object.keys(erreurs).length) {
		return montrer({ erreurs }, 422);
	}
	// À plusieurs, le dernier enregistrement effacerait sans le dire celui d'un autre : on prévient, puis on laisse choisir.
	const autre = ancien?.equipe ? await modifiePar(ancien, e.modifie_le) : null;
	if (ancien && autre !== null) {
		e.modifie_le = ancien.modifie_le;
		return montrer({ autre: autre || ancien.createur }, 409);
	}
	const compte = ancien?.utilisateur_id ?? moi(c).id;
	const dejaPris = async (doublon: Semblable) => {
		if (ancien) {
			e.modifie_le = ancien.modifie_le;
		}
		return montrer(
			{ doublon: { ...doublon, ouvrir: doublon.memeCompte && !ancien?.auxiliaire_id } },
			409,
		);
	};
	const proches = await semblables(e, compte, ancien ? { id: ancien.id, avant: ancien } : {}),
		doublon = proches.find((x) => x.refus);
	if (doublon) {
		await noterDoublons(
			e,
			compte,
			proches.filter((x) => x.refus),
		);
		return dejaPris(doublon);
	}
	e.modifie_le = Date.now();
	let gratuit = false,
		/** Aucun forfait gratuit : le carton naît en aperçu, et son auteur le découvre aussitôt. */
		decouvrir = false;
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
			return montrer({ erreurs: { date } }, 422);
		}
		await noterDoublons(e, compte, proches);
		await noter(ancien, "carton", { le: e.modifie_le });
		await db().batch([...(album ? poserGalerie(ancien.code, album) : []), effacerInutiles(e.id)]);
	} else {
		// La photo peut demander un autre forfait : le nombre d'invités monte au minimum du premier qui la comprend.
		const grille = await lireGrille(),
			premier = veut ? premierAvec(grille, "photo") : null,
			[petit] = grille,
			// Le formulaire ne demande pas combien de personnes viennent : on part du plus petit forfait.
			invites = nombre ?? (petit ? invitesDe(petit) : 1),
			code = await creer(c, e, offert ? 1 : Math.max(invites, premier ? premier.min : 1), album);
		if (!code) {
			return refusEvenement(c);
		}
		if (typeof code !== "string") {
			return dejaPris(code);
		}
		e.code = code;
		gratuit = !veut && forfaitPour(grille, invites)?.prix === 0;
		decouvrir = !offert && !grille.some((f) => f.prix === 0);
	}
	if (decouvrir) {
		return c.redirect(`/i/${e.code}`, 303);
	}
	message(c, "Carton enregistré.");
	if (!ancien && !offert) {
		// La commande vient avant tout le reste, sauf si un forfait gratuit suffit.
		return c.redirect(`/evenements/${e.code}${gratuit ? "" : "/forfait"}`, 303);
	}
	if (ancien && veut && !peut(ancien, "photo")) {
		const d = await lireDossier(ancien.id),
			premier = premierAvec(d.grille, "photo");
		if (premier && d.commande.nombre_invites < premier.min) {
			await changerNombre(d.commande, premier.min, d.inscrits, acteur(ancien));
		}
		return c.redirect(`/evenements/${e.code}/forfait`, 303);
	}
	return c.redirect(`/evenements/${e.code}`, 303);
}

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
	const [l, creations] = await Promise.all([
		pageInvites(c, q, FILTRES.get(filtre) ?? "1"),
		creationsDuCarton(c.req.param("code")),
	]);
	// Les prix ne sont lus que pour proposer de montrer aux invités une photo qu'ils ne voient pas encore.
	const offre =
		l?.e.portrait_id && !peut(l.e, "photo") ? premierAvec(await lireGrille(), "photo") : null;
	return l
		? afficher(
				c,
				<PageEvenement
					{...l}
					offre={offre}
					creations={creations}
					q={q}
					filtre={filtre}
					origine={new URL(c.req.url).origin}
					reste={l.e.capacite - l.s.inscrits}
					livre={peut(l.e, "livre_or") ? etatLivre(l.e) : null}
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
	if (!e.publie && enApercu(e)) {
		message(c, "Votre carton est prêt. Prenez votre forfait pour l'ouvrir à vos invités.");
		return c.redirect(`/evenements/${e.code}/forfait`, 303);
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

evenements.get("/:code/supprimer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const [{ commande }, creations] = await Promise.all([
		lireDossier(e.id),
		creationsDuCarton(e.code),
	]);
	return afficher(
		c,
		<Confirmer
			e={e}
			invites={await nombreInvites(e.id)}
			paye={commande.paye > 0}
			creations={creations.some((x) => !x.finie)}
		/>,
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
			.prepare(
				"UPDATE evenements SET couverture_id = NULL, calque_id = NULL, portrait_id = NULL, silhouette_id = NULL WHERE id = ?",
			)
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

/** Ce qu'il faudrait pour accueillir ce nombre de personnes : le forfait suivant et son complément. */
async function depassement(e: Gere, personnes: number): Promise<Depasse> {
	const d = await lireDossier(e.id);
	return {
		commande: d.commande,
		personnes,
		bilan: bilan({ ...d.commande, nombre_invites: personnes }, d.grille, d.r.acompte),
	};
}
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
		if (await inscrire(e.id, [i])) {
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

evenements.get("/:code/tables", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	return (
		reserve(c, e, "gestion_avancee") ??
		afficher(c, <PlanTables e={e} plan={await lirePlan(e.id)} />)
	);
});
evenements.post("/:code/tables/:action{[a-z]+}", async (c) => {
	const e = await monEvenement(c);
	return e ? (reserve(c, e, "gestion_avancee") ?? (await changerPlan(c, e))) : c.notFound();
});

/** « 12 invités ajoutés. 2 doublons laissés de côté. » */
const bilanAjout = (ajoutes: number, doubles: number) =>
	`${ajoutes} invité${ajoutes > 1 ? "s ajoutés" : " ajouté"}.${
		doubles
			? ` ${doubles} doublon${doubles > 1 ? "s" : ""} laissé${doubles > 1 ? "s" : ""} de côté.`
			: ""
	}`;

/** Les contacts du téléphone, ou d'un fichier : public/js/contacts.js n'envoie que ceux qui sont cochés. */
evenements.get("/:code/invites/contacts", async (c) => {
	const { e, autres } = await lireGere(
		c,
		db()
			.prepare(`SELECT ${STATS} FROM invites i WHERE ${DE_CE_CARTON}`)
			.bind(...cles(c)),
	);
	if (!e) {
		return c.notFound();
	}
	const reste = e.capacite - (autres[0].results[0] as Stats).inscrits;
	return reserve(c, e, "liste") ?? afficher(c, <Contacts e={e} reste={reste} />);
});
evenements.post("/:code/invites/contacts", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const refus = reserve(c, e, "liste");
	if (refus) {
		return refus;
	}
	const brut = texte((await c.req.parseBody()) as Formulaire, "contacts").slice(0, 200_000),
		lus = lireContacts(brut, e.indicatif),
		invites = await nouveaux(e.id, lus);
	if (!invites.length) {
		message(
			c,
			lus.length ? "Tous ces contacts sont déjà dans la liste." : "Choisissez au moins un contact.",
			!lus.length,
		);
		return c.redirect(`/evenements/${e.code}${lus.length ? "" : "/invites/contacts"}`, 303);
	}
	if (await inscrire(e.id, invites)) {
		await noter(e, "ajout", { nombre: invites.length });
		message(c, bilanAjout(invites.length, lus.length - invites.length));
		return c.redirect(`/evenements/${e.code}`, 303);
	}
	const inscrits = (await stats(e.id).first<number>("inscrits"))!;
	return afficher(
		c,
		<Contacts
			e={e}
			reste={e.capacite - inscrits}
			choisis={invites.map((i) => [i.nom, i.telephone])}
			trop={await depassement(e, inscrits + invites.length)}
		/>,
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
		const invites = await nouveaux(e.id, lus),
			personnes = compterPersonnes(invites);
		if (!invites.length) {
			message(c, `Tous ces invités sont déjà dans la liste.`);
			return c.redirect(`/evenements/${e.code}`, 303);
		}
		if (await inscrire(e.id, invites)) {
			await noter(e, "ajout", { nombre: invites.length });
			message(c, bilanAjout(invites.length, lus.length - invites.length));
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

evenements.get("/:code/invites/export.csv", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const refus = reserve(c, e, "import_export");
	if (refus) {
		return refus;
	}
	const csv = await csvInvites(e, new URL(c.req.url).origin);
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
		lue = lireReponse(choix, i.places);
	const refuser = () =>
		afficher(
			c,
			<FicheInvite
				e={e}
				valeurs={{ ...i, ...lue }}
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
	if (!(await changerInvite(ancien, i, lue))) {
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
