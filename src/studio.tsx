/** Studio de production : le propriétaire du site prépare les cartons de ses clients depuis son propre compte. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { courrielPret } from "./avis.ts";
import { lireDossier, noterCommande } from "./commandes.ts";
import { chercheClient, telephoneValable } from "./comptes.tsx";
import { envoiActif } from "./courriel.ts";
import { COLONNES_FICHIER, lireEnvoi, preparer, raison, servir, taille } from "./fichiers.ts";
import type { Envoi, Fichier } from "./fichiers.ts";
import { A_FAIRE, lireGrille, PRODUCTION } from "./forfaits.ts";
import {
	enlever,
	lireOrdre,
	MAX_TITRE,
	ordonner,
	placer,
	recevoirPhoto,
	TITRE_GALERIE,
} from "./galerie.tsx";
import { PORTRAIT, SAISIS, sansAccents, TYPES } from "./modele.ts";
import { lireReglages } from "./reglages.ts";
import { apercevoir, lireSaisieStyle } from "./personnaliser.tsx";
import { portraitPermis, recevoirPortrait } from "./portrait.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { changerHabit, lireEvenement, texte } from "./saisie.ts";
import { resumeStyle } from "./style.ts";
import type { Formulaire } from "./saisie.ts";
import { cleAffiche } from "./themes.ts";
import {
	abandonner,
	envoyer,
	exigerDroit,
	fondre,
	habiller,
	lireAtelier,
	modifierBrouillon,
	noterVersion,
	poserCouverture,
	prendreFichier,
	publier,
	restaurer,
	travail,
	version,
} from "./versions.ts";
import type { Atelier, Contenu } from "./versions.ts";
import { Carton } from "./vues/carton.tsx";
import { PageStyle } from "./vues/personnaliser.tsx";
import { Editeur } from "./vues/editeur.tsx";
import { FicheStudio, ListeStudio, nomsChanges, PosePhoto, RACCOURCIS } from "./vues/studio.tsx";
import type { LigneStudio } from "./vues/studio.tsx";

type C = Context<Env>;
/** Protégé par admin.tsx, qui le monte. */
export const studio = new Hono<Env>();
const qui = (c: C) => c.var.utilisateur!.prenom;
const base = (a: Atelier) => `/admin/studio/${a.e.code}`;

// ---------- Tableau ----------

/** La photo posée est cadrée pour un modèle que le client a quitté depuis. */
const A_RECADRER =
	"(modele LIKE 'affiche-%' AND couverture_id IS NULL AND calque_id IS NOT NULL AND photo_modele <> modele)";
const dans = (etats: Array<string>) => `production IN (${etats.map((x) => `'${x}'`).join(", ")})`;
export const CONDITION_A_FAIRE = `(${dans(A_FAIRE)} OR ${A_RECADRER})`;
const CONDITIONS: Record<string, string> = {
	a_faire: CONDITION_A_FAIRE,
	photos: dans(["awaiting_assets"]),
	montages: dans(["assets_received", "in_production", "draft_ready"]),
	client: dans(["awaiting_client_approval"]),
	corrections: dans(["revision_requested"]),
	a_publier: dans(["approved"]),
};
export interface CriteresStudio {
	q?: string;
	raccourci?: string;
	type?: string;
	forfait?: string;
	statut?: string;
	page?: number;
}
const PAR_PAGE = 40;
/** Une seule recherche pour l'écran et pour les assistants : numéro de commande, référence, titre, nom, e-mail ou téléphone. */
export async function chercherProductions(r: CriteresStudio) {
	const saisi = (r.q ?? "").trim(),
		// Le message WhatsApp d'un client peut être collé en entier.
		reference = /référence\s*:\s*([a-z0-9]{10})/i.exec(saisi)?.[1],
		n = /CT-0*(\d+)/i.exec(saisi)?.[1],
		chiffres = saisi.replaceAll(/[\s().+-]/g, ""),
		q = /^\d{6,}$/.test(chiffres) ? chiffres : sansAccents((reference ?? saisi).slice(0, 60)),
		page = Math.max(1, Math.trunc(r.page ?? 1) || 1),
		priorite = r.raccourci === "a_faire";
	const { results } = await env.DB.prepare(
		`SELECT code, e.titre, e.type, nom_type, date, modele, publie, couverture_id, calque_id, photo_modele, photo_demandee_le, production,
			c.id commande, forfait_nom, nombre_invites, paiement, prenom, email, telephone, contenu LIKE '%"priorite"%' prioritaire,
			COUNT(*) OVER () trouves, ${A_RECADRER} recadrer,
			(SELECT COUNT(*) FROM galerie_photos WHERE evenement_id = e.id) photos,
			(SELECT statut FROM versions WHERE evenement_id = e.id AND statut IN ('brouillon', 'envoyee', 'acceptee') ORDER BY numero DESC LIMIT 1) version
		FROM evenements e JOIN commandes c ON c.evenement_id = e.id JOIN utilisateurs u ON u.id = e.utilisateur_id
		WHERE ${n ? "c.id = ?1" : "(instr(code || ' ' || e.cherche || ' ' || u.cherche, ?1) OR (?1 GLOB '[0-9]*' AND instr(replace(e.contact, ' ', ''), ?1)))"}
			AND (?2 = '' OR e.type = ?2) AND (?3 = '' OR forfait_code = ?3) AND (?4 = '' OR production = ?4)
			AND ${CONDITIONS[r.raccourci ?? ""] ?? "1"}
		ORDER BY ${priorite ? "prioritaire DESC, photo_demandee_le IS NULL, photo_demandee_le, e.id" : "c.id DESC"} LIMIT ${PAR_PAGE} OFFSET ?5`,
	)
		.bind(n ? Number(n) : q, r.type ?? "", r.forfait ?? "", r.statut ?? "", (page - 1) * PAR_PAGE)
		.all<LigneStudio & { trouves: number }>();
	const trouves = results[0]?.trouves ?? 0;
	return { lignes: results, trouves, page, pages: Math.max(1, Math.ceil(trouves / PAR_PAGE)) };
}
studio.get("/", async (c) => {
	const lire = (nom: string, permis: object) => {
		const x = c.req.query(nom) ?? "";
		return Object.hasOwn(permis, x) ? x : "";
	};
	const grille = await lireGrille(),
		criteres = {
			q: c.req.query("q") ?? "",
			raccourci: lire("raccourci", RACCOURCIS),
			type: lire("type", TYPES),
			forfait: lire("forfait", Object.fromEntries(grille.map((f) => [f.code, 1]))),
			statut: lire("statut", PRODUCTION),
		};
	return afficher(
		c,
		<ListeStudio
			{...await chercherProductions({ ...criteres, page: Number(c.req.query("page")) })}
			criteres={criteres}
			grille={grille}
		/>,
	);
});

// ---------- Un carton ----------

/** Lit le carton de l'adresse. Un refus s'affiche en haut de sa page, ou en réponse aux envois faits par un script. */
const avec =
	(suite: (c: C, a: Atelier, f: Formulaire) => Promise<Response | string>, script = false) =>
	async (c: C) => {
		const a = await lireAtelier(c.req.param("code") ?? "");
		if (!a) {
			return c.notFound();
		}
		try {
			const r = await suite(
				c,
				a,
				c.req.method === "POST" && !script ? ((await c.req.parseBody()) as Formulaire) : {},
			);
			if (typeof r !== "string") {
				return r;
			}
			message(c, r);
		} catch (error) {
			const phrase = raison(error);
			if (script) {
				return c.text(phrase, 422);
			}
			message(c, phrase, true);
		}
		return c.redirect(base(a), 303);
	};

studio.get(
	"/:code",
	avec(async (c, a) => {
		const [d, r, fichiers] = await Promise.all([
			lireDossier(a.e.id),
			lireReglages(),
			env.DB.prepare(
				`SELECT ${COLONNES_FICHIER} FROM fichiers WHERE origine = 'admin' AND archive_le IS NULL AND (evenement_id = ?1 OR evenement_id IS NULL)
				ORDER BY evenement_id IS NULL, cree_le DESC LIMIT 12`,
			)
				.bind(a.e.id)
				.all<Fichier>(),
		]);
		return afficher(
			c,
			<FicheStudio
				a={a}
				d={d}
				fichiers={fichiers.results}
				poidsMax={r.photo_max}
				origine={new URL(c.req.url).origin}
				courriel={envoiActif()}
			/>,
		);
	}),
);
/** Le contenu d'une version, telle qu'elle serait publiée aujourd'hui. */
const contenuDe = (a: Atelier, numero: string | undefined): Contenu =>
	numero ? fondre(version(a, Number(numero)), a.publique) : travail(a);

/** Le carton entier, comme un invité le découvrira. */
studio.get(
	"/:code/apercu",
	avec(async (c, a) => {
		const contenu = contenuDe(a, c.req.query("version")),
			images = `${base(a)}/image`;
		return afficher(
			c,
			<Carton
				e={{ ...habiller(a.e, contenu, images), publie: 0 }}
				invite={null}
				origine={new URL(c.req.url).origin}
				retour={base(a)}
				ouvert
				muet
				direct={c.req.query("vu") !== undefined}
				album={
					contenu.galerie_active
						? contenu.galerie.filter((x) => x !== null).map((id) => `${images}/${id}`)
						: []
				}
			/>,
		);
	}),
);
studio.get(
	"/:code/image/:id",
	avec(async (c, a) =>
		servir(
			c,
			await env.DB.prepare(
				`SELECT ${taille(c)} image FROM fichiers WHERE id = ? AND (origine = 'admin' OR evenement_id = ?)`,
			)
				.bind(c.req.param("id"), a.e.id)
				.first<string>("image"),
			"private, max-age=86400",
		),
	),
);

/** Enregistre une image faite ailleurs : elle entre dans la bibliothèque, rattachée à ce carton. */
export async function importer(
	a: Atelier,
	envoi: Envoi,
	auteur: string,
	dossier = "",
): Promise<Fichier> {
	const { fichier, requete } = preparer(envoi, {
		origine: "admin",
		auteur,
		evenement_id: a.e.id,
		dossier,
	});
	await requete.run();
	return fichier;
}
studio.post(
	"/:code/couverture",
	avec(async (c, a) => {
		exigerDroit(a, "photo");
		const { envoi } = await lireEnvoi(c);
		await poserCouverture(a, qui(c), await importer(a, envoi, qui(c), "Couvertures"));
		message(c, "Nouvelle couverture dans le brouillon. L'ancienne reste disponible.");
		return c.body(null, 204);
	}, true),
);
/** Pose une image de la bibliothèque, ou remet une ancienne couverture. */
studio.post(
	"/:code/poser",
	avec(async (c, a, f) => {
		const couverture = texte(f, "couverture"),
			galerie = texte(f, "galerie");
		if (texte(f, "retirer")) {
			await poserCouverture(a, qui(c), null);
			return "Couverture retirée du brouillon : le modèle reprend sa place.";
		}
		if (couverture) {
			exigerDroit(a, "photo");
			await poserCouverture(a, qui(c), await prendreFichier(a, couverture));
			return "Couverture posée dans le brouillon.";
		}
		exigerDroit(a, "galerie");
		const places = travail(a).galerie;
		placer(places, "", null);
		if (places.includes(galerie)) {
			return "Cette photo est déjà dans la galerie.";
		}
		const { id } = await prendreFichier(a, galerie);
		await modifierBrouillon(
			a,
			qui(c),
			"Photo ajoutée à la galerie",
			{ galerie: placer(places, id, null) },
			{ avant: null, apres: id },
		);
		return "Photo ajoutée à la galerie du brouillon.";
	}),
);

// ---------- Galerie ----------

studio.post(
	"/:code/galerie/photos",
	avec(async (c, a) => {
		exigerDroit(a, "galerie");
		return recevoirPhoto(c, travail(a).galerie, async (envoi, mettre) => {
			const f = await importer(a, envoi, qui(c), "Galeries"),
				galerie = mettre(f.id),
				avant = travail(a).galerie[galerie.indexOf(f.id)];
			await modifierBrouillon(
				a,
				qui(c),
				avant ? "Photo de galerie remplacée" : "Photo ajoutée à la galerie",
				{ galerie },
				{ avant, apres: f.id },
			);
			return f.id;
		});
	}, true),
);
studio.post(
	"/:code/galerie/ordre",
	avec(async (c, a) => {
		const ordre = lireOrdre((await c.req.parseBody()) as Formulaire);
		await modifierBrouillon(a, qui(c), "Ordre de la galerie", {
			galerie: ordonner(travail(a).galerie, ordre),
		});
		return c.body(null, 204);
	}, true),
);
studio.post(
	"/:code/galerie/retirer",
	avec(async (c, a, f) => {
		const id = texte(f, "photo");
		await modifierBrouillon(
			a,
			qui(c),
			"Photo retirée de la galerie",
			{ galerie: enlever(travail(a).galerie, id) },
			{ avant: id, apres: null },
		);
		return "Photo retirée du brouillon.";
	}),
);
studio.post(
	"/:code/galerie",
	avec(async (c, a, f) => {
		exigerDroit(a, "galerie");
		await modifierBrouillon(a, qui(c), "Réglages de la galerie", {
			galerie_titre: (texte(f, "titre") || TITRE_GALERIE).slice(0, MAX_TITRE),
			galerie_active: texte(f, "active") ? 1 : 0,
		});
		return "Réglages de la galerie enregistrés dans le brouillon.";
	}),
);

// ---------- Textes et modèle ----------

studio.get(
	"/:code/modifier",
	avec(async (c, a) =>
		afficher(
			c,
			<Editeur e={habiller(a.e, travail(a), `${base(a)}/image`)} grille={[]} studio={base(a)} />,
		),
	),
);
studio.post(
	"/:code/modifier",
	avec(async (c, a, f) => {
		const avant = travail(a),
			{ e, erreurs } = lireEvenement(f, avant.modele),
			saisie = {
				...Object.fromEntries([...SAISIS, ...PORTRAIT].map((k) => [k, e[k]])),
				style: changerHabit(avant.style, f),
			} as Partial<Contenu>;
		if (!(await portraitPermis(e, 0, a.e.id))) {
			erreurs["portrait"] = "Choisissez de nouveau la photo.";
			Object.assign(saisie, { portrait_id: null, silhouette_id: null, cadrage: "" });
		}
		if (Object.keys(erreurs).length) {
			return afficher(
				c,
				<Editeur
					e={habiller(a.e, { ...avant, ...saisie }, `${base(a)}/image`)}
					grille={[]}
					studio={base(a)}
					erreurs={erreurs}
				/>,
				422,
			);
		}
		const noms = nomsChanges(avant, { ...avant, ...saisie });
		if (!noms.length) {
			return "Rien n'a changé.";
		}
		await modifierBrouillon(a, qui(c), `Modifié : ${noms.join(", ")}`, saisie);
		return "Changements enregistrés dans le brouillon. Le carton en ligne n'a pas bougé.";
	}),
);

// ---------- Style ----------

studio.get(
	"/:code/style",
	avec(async (c, a) => {
		const x = travail(a);
		return afficher(
			c,
			<PageStyle
				e={habiller(a.e, x, `${base(a)}/image`)}
				base={base(a)}
				photos={x.galerie.filter(Boolean).length}
				studio
			/>,
		);
	}),
);
studio.post(
	"/:code/style/apercu",
	avec(async (c, a, f) => {
		const images = `${base(a)}/image`,
			x = { ...travail(a), style: lireSaisieStyle(f) };
		return apercevoir(
			c,
			habiller(a.e, x, images),
			x.galerie.flatMap((id) => (id ? [`${images}/${id}`] : [])),
		);
	}),
);
studio.post(
	"/:code/style",
	avec(async (c, a, f) => {
		const style = lireSaisieStyle(f);
		if (style === travail(a).style) {
			return "Rien n'a changé.";
		}
		await modifierBrouillon(a, qui(c), `Style : ${resumeStyle({ style })}`, { style });
		return "Style enregistré dans le brouillon. Le carton en ligne n'a pas bougé.";
	}),
);

// ---------- Photo posée dans un modèle ----------

studio.get(
	"/:code/photo",
	avec(async (c, a) => {
		const e = habiller(a.e, travail(a), `${base(a)}/image`);
		return cleAffiche(e.modele) ? afficher(c, <PosePhoto e={e} base={base(a)} />) : c.notFound();
	}),
);
/** La photo de la première page, choisie depuis le formulaire du Studio. */
studio.post(
	"/:code/portrait",
	avec(async (c, a) => recevoirPortrait(c, { auteur: qui(c), evenement_id: a.e.id }), true),
);
/** Le calque terminé, dessiné par le navigateur (public/js/pose.js) : la photo à sa place, sur fond transparent. */
studio.post(
	"/:code/photo",
	avec(async (c, a) => {
		exigerDroit(a, "photo");
		const { envoi, champs } = await lireEnvoi(c),
			{ modele, calque_id: avant } = travail(a);
		if (champs.get("modele") !== modele) {
			return c.text("Le modèle vient de changer. Rechargez la page.", 409);
		}
		const f = await importer(a, { ...envoi, nom: `Photo posée, ${a.e.titre}` }, qui(c), "Calques");
		await modifierBrouillon(
			a,
			qui(c),
			"Photo posée dans le modèle",
			{ calque_id: f.id, photo_modele: modele },
			{ avant, apres: f.id },
		);
		message(c, "La photo est dans le brouillon.");
		return c.body(null, 204);
	}, true),
);
studio.post(
	"/:code/photo/retirer",
	avec(async (c, a) => {
		await modifierBrouillon(
			a,
			qui(c),
			"Photo retirée du modèle",
			{ calque_id: null, photo_modele: "" },
			{ avant: travail(a).calque_id, apres: null },
		);
		return "Photo retirée du brouillon.";
	}),
);

// ---------- Versions ----------

studio.post(
	"/:code/restaurer",
	avec(async (c, a, f) => {
		const n = Number(texte(f, "version"));
		await restaurer(a, n, qui(c));
		return `La version ${n} est reprise dans un nouveau brouillon.`;
	}),
);
studio.post(
	"/:code/abandonner",
	avec(async (_c, a) => {
		await abandonner(a);
		return "Brouillon abandonné. Il reste dans la liste des versions.";
	}),
);
/** Présente le brouillon au client et le prévient. Partagé avec les assistants. */
export async function presenter(a: Atelier, auteur: string, motif: string, origine: string) {
	const v = await envoyer(a, auteur, motif),
		courriel = await courrielPret(a.e, origine);
	if (courriel) {
		await noterVersion(v.id, auteur, "E-mail envoyé au client");
	}
	return { numero: v.numero, courriel };
}
studio.post(
	"/:code/envoyer",
	avec(async (c, a, f) => {
		const r = await presenter(a, qui(c), texte(f, "motif"), new URL(c.req.url).origin);
		return `Version ${r.numero} envoyée. Le client la voit dans son espace${r.courriel ? " et reçoit un e-mail" : ""}.`;
	}),
);
studio.post(
	"/:code/publier",
	avec(async (c, a, f) => {
		const v = await publier(a, qui(c), !!texte(f, "accord"));
		return a.e.publie
			? `Version ${v.numero} publiée : les invités la voient.`
			: `Version ${v.numero} en vigueur. Le client peut maintenant mettre son carton en ligne.`;
	}),
);

/** Le téléphone du client, pour le prévenir et pour le retrouver. */
export async function noterTelephone(client: number, saisie: string): Promise<boolean> {
	const t = saisie.trim();
	if (!telephoneValable(t)) {
		return false;
	}
	const u = await env.DB.prepare("SELECT prenom, email FROM utilisateurs WHERE id = ?")
		.bind(client)
		.first<{ prenom: string; email: string }>();
	if (!u) {
		return false;
	}
	await env.DB.prepare("UPDATE utilisateurs SET telephone = ?, cherche = ? WHERE id = ?")
		.bind(t, chercheClient(u.prenom, u.email, t), client)
		.run();
	return true;
}
studio.post(
	"/:code/telephone",
	avec(async (c, a, f) => {
		if (!(await noterTelephone(a.e.utilisateur_id, texte(f, "telephone")))) {
			message(c, "Ce numéro n'est pas valable.", true);
			return c.redirect(base(a), 303);
		}
		await noterCommande(a.e.commande, qui(c), "Téléphone du client modifié").run();
		return "Numéro enregistré.";
	}),
);
