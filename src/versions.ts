/**
 * Les versions d'un carton. Trois états se côtoient : le carton en vigueur, que voient les invités ; le brouillon de
 * l'administration ; la version présentée au client. Un brouillon ne remplace jamais le carton de lui-même : il est
 * envoyé, accepté, puis publié. Le Studio et le serveur MCP passent tous deux par ici.
 */
import { env } from "cloudflare:workers";
import { changerProduction, noterCommande } from "./commandes.ts";
import { COLONNES_FICHIER, Refus } from "./fichiers.ts";
import type { Fichier } from "./fichiers.ts";
import type { Contenu as ContenuForfait, Paiement, Production } from "./forfaits.ts";
import { peut } from "./forfaits.ts";
import { ecrirePlaces, PLACES } from "./galerie.tsx";
import type { Places } from "./galerie.tsx";
import { PORTRAIT, SAISIS, sansAccents } from "./modele.ts";
import type { Evenement } from "./modele.ts";

const GRAPHISME = [
	"style",
	"galerie_titre",
	"galerie_active",
	"couverture_id",
	"couverture_taille",
	"calque_id",
	"photo_modele",
	...PORTRAIT,
] as const;
const COPIES = [...SAISIS, ...GRAPHISME] as const;
/** Tout ce qui fait un carton : textes, modèle, réglages et images. */
export type Contenu = Pick<Evenement, (typeof COPIES)[number]> & { galerie: Places };
export type Cle = keyof Contenu;
const CLES_CONTENU: Array<Cle> = [...COPIES, "galerie"];

export type Statut =
	| "brouillon"
	| "envoyee"
	| "correction"
	| "acceptee"
	| "publiee"
	| "remplacee"
	| "abandonnee";
export const STATUTS: Record<Statut, string> = {
	brouillon: "Brouillon",
	envoyee: "En attente du client",
	correction: "Correction demandée",
	acceptee: "Acceptée par le client",
	publiee: "Version en vigueur",
	remplacee: "Ancienne version",
	abandonnee: "Abandonnée",
};
/** Un changement fait dans une version. avant et apres : les images, quand il s'agit d'une image. */
export interface Etape {
	le: number;
	auteur: string;
	quoi: string;
	avant?: string | null;
	apres?: string | null;
}
export interface Version {
	id: number;
	numero: number;
	statut: Statut;
	contenu: Contenu;
	base: Contenu;
	auteur: string;
	motif: string;
	reponse: string;
	etapes: Array<Etape>;
	cree_le: number;
	modifie_le: number;
	envoye_le: number | null;
	repondu_le: number | null;
	publie_le: number | null;
}
/** Le carton, son client et ce que sa commande dit de la production. */
export type EnAtelier = Evenement & {
	prenom: string;
	email: string;
	telephone: string;
	commande: number;
	production: Production;
	corrections: number;
	forfait_nom: string;
	forfait: ContenuForfait;
	nombre_invites: number;
	paiement: Paiement;
	prix: number;
	paye: number;
	rembourse: number;
	version_apercu: number | null;
};
export interface Atelier {
	e: EnAtelier;
	/** Le carton en vigueur. */
	publique: Contenu;
	/** Les plus récentes d'abord. */
	versions: Array<Version>;
}

/** Une version rangée avant l'arrivée du style n'en avait pas. */
/** Une version gardée avant l'arrivée du style ou de la photo choisie par le client ne les a pas. */
const lireContenu = (json: string): Contenu => ({
	style: "",
	portrait_id: null,
	silhouette_id: null,
	cadrage: "",
	...(JSON.parse(json) as Omit<Contenu, "style" | (typeof PORTRAIT)[number]>),
});

export async function lireAtelier(
	valeur: string | number,
	par: "code" | "id" = "code",
): Promise<Atelier | null> {
	const L = `(SELECT id FROM evenements WHERE ${par} = ?1)`;
	const [evenement, galerie, versions] = await env.DB.batch([
		env.DB.prepare(
			`SELECT e.*, prenom, email, telephone, c.id commande, production, corrections, forfait_nom, contenu forfait,
			nombre_invites, paiement, prix, paye, rembourse, (SELECT version FROM apercus WHERE evenement_id = e.id) version_apercu
			FROM evenements e JOIN utilisateurs u ON u.id = e.utilisateur_id JOIN commandes c ON c.evenement_id = e.id WHERE e.${par} = ?1`,
		).bind(valeur),
		env.DB.prepare(
			`SELECT position, fichier_id FROM galerie_photos WHERE evenement_id = ${L}`,
		).bind(valeur),
		env.DB.prepare(
			`SELECT * FROM versions WHERE evenement_id = ${L} ORDER BY numero DESC LIMIT 60`,
		).bind(valeur),
	]);
	const e = evenement.results[0] as (EnAtelier & { forfait: unknown }) | undefined;
	if (!e) {
		return null;
	}
	e.forfait = JSON.parse(String(e.forfait)) as ContenuForfait;
	const places: Places = Array.from({ length: PLACES }, () => null);
	for (const x of galerie.results as Array<{ position: number; fichier_id: string }>) {
		places[x.position - 1] = x.fichier_id;
	}
	return {
		e,
		publique: {
			...(Object.fromEntries(COPIES.map((k) => [k, e[k]])) as unknown as Contenu),
			galerie: places,
		},
		versions: (
			versions.results as Array<Record<"contenu" | "base" | "etapes", string> & Version>
		).map((v) => ({
			...v,
			contenu: lireContenu(v.contenu as unknown as string),
			base: lireContenu(v.base as unknown as string),
			etapes: JSON.parse(v.etapes as unknown as string) as Array<Etape>,
		})),
	};
}

const pareil = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export const differences = (a: Contenu, b: Contenu): Array<Cle> =>
	CLES_CONTENU.filter((k) => !pareil(a[k], b[k]));
/** La version telle qu'elle serait aujourd'hui : ce qu'elle change, et pour le reste le carton en vigueur. */
export function fondre(v: Pick<Version, "contenu" | "base">, publique: Contenu): Contenu {
	const changes = new Set<string>(differences(v.base, v.contenu));
	return Object.fromEntries(
		CLES_CONTENU.map((k) => [k, changes.has(k) ? v.contenu[k] : publique[k]]),
	) as unknown as Contenu;
}
/** Ce que la version et le client ont changé chacun de leur côté : la version l'emporterait. */
export const conflits = (v: Pick<Version, "contenu" | "base">, publique: Contenu): Array<Cle> =>
	differences(v.base, v.contenu).filter(
		(k) => !pareil(v.base[k], publique[k]) && !pareil(v.contenu[k], publique[k]),
	);

const parStatut =
	(...statuts: Array<Statut>) =>
	(a: Atelier) =>
		a.versions.find((v) => statuts.includes(v.statut));
export const brouillonDe = parStatut("brouillon");
/** Celle que le client a sous les yeux. */
export const presenteeDe = parStatut("envoyee", "acceptee");
const enVigueur = parStatut("publiee");
/** D'où part un nouveau brouillon : la dernière version montrée au client et pas encore publiée. */
const sourceDe = (a: Atelier) =>
	a.versions.find(
		(v) =>
			["envoyee", "acceptee", "correction"].includes(v.statut) &&
			v.numero > (enVigueur(a)?.numero ?? 0),
	);
/** Ce sur quoi on travaille : le brouillon, sinon ce dont il partirait. */
export function travail(a: Atelier): Contenu {
	const v = brouillonDe(a) ?? sourceDe(a);
	return v ? fondre(v, a.publique) : a.publique;
}
export const version = (a: Atelier, numero: number): Version => {
	const v = a.versions.find((x) => x.numero === numero);
	if (!v) {
		throw new Refus("Cette version n'existe pas.");
	}
	return v;
};
/** Un carton habillé d'une version. images : l'adresse privée de ses images. */
export const habiller = <T extends Evenement>(e: T, contenu: Contenu, images: string): T => ({
	...e,
	...contenu,
	images,
});

const inserer = (
	a: Atelier,
	v: { statut: Statut; contenu: Contenu; auteur: string; motif?: string; etapes?: Array<Etape> },
	decalage = 0,
) =>
	env.DB.prepare(
		`INSERT INTO versions (evenement_id, numero, statut, contenu, base, auteur, motif, etapes, cree_le, modifie_le, publie_le)
		SELECT ?1, COALESCE(MAX(numero), 0) + 1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?8, iif(?2 IN ('publiee', 'remplacee'), ?8, NULL)
		FROM versions WHERE evenement_id = ?1 ON CONFLICT DO NOTHING`,
	).bind(
		a.e.id,
		v.statut,
		JSON.stringify(v.contenu),
		JSON.stringify(a.publique),
		v.auteur,
		v.motif ?? "",
		JSON.stringify(v.etapes ?? []),
		Date.now() + decalage,
	);
/** La toute première version garde le carton tel que le client l'a fait. */
const origine = (a: Atelier) =>
	a.versions.length
		? []
		: [
				inserer(a, {
					statut: "publiee",
					contenu: a.publique,
					auteur: a.e.prenom,
					motif: "Carton d'origine",
				}),
			];
const BOUGE = "Ce carton vient de changer. Rechargez la page, puis recommencez.";
async function executer(requetes: Array<D1PreparedStatement>, attendue: number): Promise<void> {
	const r = await env.DB.batch(requetes);
	if (!r[attendue].meta.changes) {
		throw new Refus(BOUGE);
	}
}

/** Réserve une version avant d'y toucher : de deux gestes au même instant, un seul passe. */
async function retenir(v: Version, colonne: "modifie_le" | "publie_le", n: number): Promise<void> {
	await executer(
		[
			env.DB.prepare(
				`UPDATE versions SET ${colonne} = ? WHERE id = ? AND statut = ? AND ${colonne} IS ?`,
			).bind(n, v.id, v.statut, v[colonne]),
		],
		0,
	);
}

/** Écrit des changements dans le brouillon, créé au besoin. Le carton en vigueur ne bouge pas. */
export async function modifierBrouillon(
	a: Atelier,
	auteur: string,
	quoi: string,
	changement: Partial<Contenu>,
	image?: { avant: string | null; apres: string | null },
): Promise<void> {
	const v = brouillonDe(a),
		contenu = { ...travail(a), ...changement },
		etape: Etape = { le: Date.now(), auteur, quoi, ...image },
		// Le client examine une version : son avis reste attendu tant que la suivante n'est pas envoyée.
		suite: Production | null =
			a.e.production === "awaiting_client_approval" || a.e.production === "draft_ready"
				? null
				: image?.apres
					? "draft_ready"
					: a.e.production === "in_production"
						? null
						: "in_production",
		avance = suite ? changerProduction(a.e.commande, suite, auteur) : [];
	if (v) {
		await executer(
			[
				env.DB.prepare(
					"UPDATE versions SET contenu = ?, base = ?, etapes = ?, modifie_le = ? WHERE id = ? AND statut = 'brouillon' AND modifie_le = ?",
				).bind(
					JSON.stringify(contenu),
					JSON.stringify(a.publique),
					JSON.stringify([...v.etapes, etape].slice(-60)),
					Math.max(etape.le, v.modifie_le + 1),
					v.id,
					v.modifie_le,
				),
				...avance,
			],
			0,
		);
		return;
	}
	const premieres = origine(a);
	await executer(
		[
			...premieres,
			inserer(a, { statut: "brouillon", contenu, auteur, etapes: [etape] }),
			...avance,
		],
		premieres.length,
	);
}

/** Repart d'une ancienne version. Le brouillon du moment est gardé, comme abandonné. */
export async function restaurer(a: Atelier, numero: number, auteur: string): Promise<void> {
	const v = version(a, numero);
	if (v.statut === "brouillon") {
		throw new Refus("Cette version est déjà votre brouillon.");
	}
	const quoi = `Version ${numero} reprise`;
	await executer(
		[
			fermerBrouillon(a),
			inserer(a, {
				statut: "brouillon",
				contenu: v.contenu,
				auteur,
				motif: quoi,
				etapes: [
					{
						le: Date.now(),
						auteur,
						quoi,
						avant: travail(a).couverture_id,
						apres: v.contenu.couverture_id,
					},
				],
			}),
		],
		1,
	);
}
const fermerBrouillon = (a: Atelier) =>
	env.DB.prepare(
		"UPDATE versions SET statut = 'abandonnee', modifie_le = ? WHERE evenement_id = ? AND statut = 'brouillon'",
	).bind(Date.now(), a.e.id);
export async function abandonner(a: Atelier): Promise<void> {
	await executer([fermerBrouillon(a)], 0);
}

export const MAX_MOT = 1000;
/** Présente le brouillon au client. motif : ce que l'administration lui dit du changement. */
export async function envoyer(a: Atelier, auteur: string, motif: string): Promise<Version> {
	const v = brouillonDe(a);
	if (!v) {
		throw new Refus("Il n'y a pas de brouillon à envoyer.");
	}
	const contenu = travail(a);
	if (!differences(a.publique, contenu).length) {
		throw new Refus("Ce brouillon est identique au carton en vigueur : il n'y a rien à valider.");
	}
	const n = Math.max(Date.now(), v.modifie_le + 1);
	await retenir(v, "modifie_le", n);
	await executer(
		[
			env.DB.prepare(
				"UPDATE versions SET statut = 'abandonnee' WHERE evenement_id = ? AND statut IN ('envoyee', 'acceptee')",
			).bind(a.e.id),
			env.DB.prepare(
				"UPDATE versions SET statut = 'envoyee', contenu = ?, base = ?, motif = ?, envoye_le = ? WHERE id = ? AND modifie_le = ? AND statut = 'brouillon'",
			).bind(
				JSON.stringify(contenu),
				JSON.stringify(a.publique),
				motif.trim().slice(0, MAX_MOT),
				n,
				v.id,
				n,
			),
			...changerProduction(a.e.commande, "awaiting_client_approval", auteur, {
				detail: `Version ${v.numero}`,
			}),
		],
		1,
	);
	return v;
}

/** L'avis du client. Une correction compte dans son forfait ; signaler une erreur de notre part, non. */
export async function repondre(
	a: Atelier,
	auteur: string,
	choix: "accepter" | "corriger" | "signaler",
	mot = "",
): Promise<void> {
	const v = presenteeDe(a),
		texte = mot.trim();
	if (v?.statut !== "envoyee") {
		throw new Refus("Aucune version n'attend votre avis pour l'instant.");
	}
	if (choix !== "accepter" && (!texte || texte.length > MAX_MOT)) {
		throw new Refus("Décrivez ce qu'il faut changer, en 1 000 caractères au maximum.");
	}
	if (choix === "corriger") {
		const prise = await env.DB.prepare(
			"UPDATE commandes SET corrections = corrections + 1 WHERE id = ? AND production = 'awaiting_client_approval' AND corrections < ?",
		)
			.bind(a.e.commande, a.e.forfait.corrections)
			.run();
		if (!prise.meta.changes) {
			throw new Refus("Toutes les corrections de votre forfait sont utilisées.");
		}
	}
	const accepte = choix === "accepter";
	await executer(
		[
			env.DB.prepare(
				"UPDATE versions SET statut = ?, reponse = ?, repondu_le = ? WHERE id = ? AND statut = 'envoyee'",
			).bind(accepte ? "acceptee" : "correction", texte, Date.now(), v.id),
			...changerProduction(a.e.commande, accepte ? "approved" : "revision_requested", auteur, {
				detail: accepte
					? `Version ${v.numero}`
					: `${choix === "corriger" ? "Correction demandée" : "Erreur signalée"} : ${texte}`,
			}),
		],
		0,
	);
}

/**
 * Met la version acceptée en vigueur. accord : l'administration affirme avoir reçu l'accord du client autrement, par
 * exemple sur WhatsApp. Le carton d'avant reste dans les versions.
 */
export async function publier(a: Atelier, auteur: string, accord = false): Promise<Version> {
	const v = presenteeDe(a);
	if (!v) {
		throw new Refus("Aucune version n'est prête : envoyez d'abord le brouillon au client.");
	}
	if (v.statut !== "acceptee" && !accord) {
		throw new Refus("Le client n'a pas encore accepté cette version.");
	}
	const contenu = fondre(v, a.publique),
		derniere = enVigueur(a),
		n = Date.now();
	await retenir(v, "publie_le", n);
	await executer(
		[
			env.DB.prepare(
				"UPDATE versions SET statut = 'remplacee' WHERE evenement_id = ? AND statut = 'publiee'",
			).bind(a.e.id),
			env.DB.prepare(
				"UPDATE versions SET statut = 'publiee', contenu = ?1, publie_le = ?2, repondu_le = COALESCE(repondu_le, ?2) WHERE id = ?3",
			).bind(JSON.stringify(contenu), n, v.id),
			// Le client a retouché son carton depuis la dernière version : on en garde aussi la trace.
			...(derniere && differences(derniere.contenu, a.publique).length
				? [
						inserer(a, {
							statut: "remplacee",
							contenu: a.publique,
							auteur: a.e.prenom,
							motif: `Carton du client avant la version ${v.numero}`,
						}),
					]
				: []),
			env.DB.prepare(
				`UPDATE evenements SET ${COPIES.map((k) => `${k} = ?`).join(", ")}, cherche = ?, modifie_le = MAX(modifie_le + 1, ?) WHERE id = ?`,
			).bind(
				...COPIES.map((k) => contenu[k]),
				sansAccents(`${contenu.titre} ${contenu.lieu} ${contenu.nom_type}`),
				n,
				a.e.id,
			),
			...ecrirePlaces(a.e.id, contenu.galerie),
			...changerProduction(a.e.commande, "published", auteur, { detail: `Version ${v.numero}` }),
			...(v.statut === "acceptee"
				? []
				: [noterCommande(a.e.commande, auteur, "Accord du client reçu hors du site")]),
		],
		1,
	);
	return v;
}

/** Garde une trace dans une version, par exemple l'envoi d'un e-mail. */
export const noterVersion = (id: number, auteur: string, quoi: string) =>
	env.DB.prepare("UPDATE versions SET etapes = json_insert(etapes, '$[#]', json(?)) WHERE id = ?")
		.bind(JSON.stringify({ le: Date.now(), auteur, quoi }), id)
		.run();

// ---------- Images ----------

/** Une image pour ce carton : de la bibliothèque, ou déjà à lui. Libre, elle lui est rattachée. */
export async function prendreFichier(a: Atelier, id: string): Promise<Fichier> {
	const f = await env.DB.prepare(`SELECT ${COLONNES_FICHIER} FROM fichiers WHERE id = ?`)
		.bind(id)
		.first<Fichier>();
	if (!f || (f.origine === "client" && f.evenement_id !== a.e.id)) {
		throw new Refus("Ce fichier n'est pas dans la bibliothèque.");
	}
	if (f.archive_le) {
		throw new Refus("Ce fichier est archivé. Sortez-le d'abord des archives.");
	}
	if (f.evenement_id !== null && f.evenement_id !== a.e.id) {
		throw new Refus("Ce fichier est rattaché à une autre commande.");
	}
	if (f.evenement_id === null) {
		await env.DB.prepare(
			"UPDATE fichiers SET evenement_id = ? WHERE id = ? AND evenement_id IS NULL",
		)
			.bind(a.e.id, id)
			.run();
	}
	return f;
}
export function exigerDroit(a: Atelier, droit: "photo" | "galerie"): void {
	if (!peut(a.e, droit)) {
		throw new Refus(
			`Le forfait ${a.e.forfait_nom} ne comprend pas ${droit === "photo" ? "la personnalisation de la couverture" : "la galerie photos"}.`,
		);
	}
}
/** Remplace la première page par une image complète. null : le modèle reprend sa place. */
export async function poserCouverture(
	a: Atelier,
	auteur: string,
	f: Pick<Fichier, "id" | "largeur" | "hauteur"> | null,
): Promise<void> {
	if (f) {
		exigerDroit(a, "photo");
		const forme = f.largeur / f.hauteur;
		if (forme < 0.4 || forme > 1.25) {
			throw new Refus(
				`Une couverture se tient en hauteur, au mieux en 1080 × 1920. Celle-ci mesure ${f.largeur} × ${f.hauteur}.`,
			);
		}
	}
	const avant = travail(a).couverture_id;
	await modifierBrouillon(
		a,
		auteur,
		f ? "Nouvelle couverture" : "Couverture retirée",
		{ couverture_id: f?.id ?? null, couverture_taille: f ? `${f.largeur}x${f.hauteur}` : "" },
		{ avant, apres: f?.id ?? null },
	);
}
