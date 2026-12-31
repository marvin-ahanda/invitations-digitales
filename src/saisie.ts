/** Lecture et contrôle des formulaires. */
import { CLES } from "./ouvertures/index.tsx";
import { lireCadrage } from "./premiere/cadrage.ts";
import { ecrireStyle, lireStyle, nettoyer } from "./style.ts";
import type { Temoignage } from "./style.ts";
import { ANCIENS, MODELES } from "./themes.ts";
import {
	COULEURS,
	exemple,
	FUSEAUX,
	MAX_COULEURS,
	numeroWhatsapp,
	sansAccents,
	ton,
	TYPES,
} from "./modele.ts";
import type { Etape, Evenement, PORTRAIT } from "./modele.ts";

export type Erreurs = Record<string, string>;
export type Formulaire = Record<string, string | File | Array<string | File>>;

export const texte = (f: Formulaire, cle: string): string => {
	const v = f[cle];
	return typeof v === "string" ? v.replaceAll("\r\n", "\n").trim() : "";
};
export const liste = (f: Formulaire, cle: string): Array<string> => {
	const v = f[cle];
	return (Array.isArray(v) ? v : v === undefined ? [] : [v]).map((x) =>
		typeof x === "string" ? x.trim() : "",
	);
};

const estDate = (s: string) =>
	/^20\d\d-\d\d-\d\d$/.test(s) &&
	!Number.isNaN(Date.parse(`${s}T00:00Z`)) &&
	new Date(`${s}T00:00Z`).toISOString().startsWith(s);
const estHeure = (s: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Les événements où l'on dit un âge, ou un nombre d'années. */
const AVEC_AGE = new Set(["anniversaire", "hommage", "autre"]);

const LONGUEURS: Partial<Record<keyof Evenement, number>> = {
	nom_type: 40,
	surtitre: 90,
	titre: 60,
	phrase: 160,
	lieu: 80,
	adresse: 160,
	lien_carte: 500,
	mot: 1500,
	tenue: 120,
	contact: 120,
	message_envoi: 800,
};

/** « Autre » : le client écrit lui-même le lien de parenté. */
export const AUTRE_LIEN = "autre";
/** Les témoignages du formulaire, une ligne par proche. */
function lireTemoins(f: Formulaire): Array<Temoignage> {
	const [noms, liens, autres] = ["temoin_nom[]", "temoin_lien[]", "temoin_autre[]"].map((k) =>
		liste(f, k),
	);
	return liste(f, "temoin_texte[]").map((t, n) => ({
		nom: noms[n] ?? "",
		lien: (liens[n] === AUTRE_LIEN ? autres[n] : liens[n]) ?? "",
		texte: t.replaceAll("\r\n", "\n"),
	}));
}
/** Polices et textes changés sur la première page : un champ que remplit public/js/retouches.js. */
function lirePremiere(f: Formulaire): { polices?: unknown; retouches?: unknown } {
	try {
		const x: unknown = JSON.parse(texte(f, "premiere"));
		return typeof x === "object" && x !== null ? x : {};
	} catch {
		return {};
	}
}

/** Le style d'un carton avec les couleurs et l'écriture choisies dans son formulaire. Le reste vient de « Personnaliser ». */
export function changerHabit(style: string, f: Formulaire): string {
	const s = { ...lireStyle({ style }) },
		palette = texte(f, "palette");
	if (f["premiere"]) {
		const { polices, retouches } = lirePremiere(f);
		Object.assign(s, nettoyer({ ...s, polices, retouches }));
	}
	if (f["grand_titre"] !== undefined) {
		Object.assign(s, nettoyer({ ...s, grandTitre: texte(f, "grand_titre") }));
	}
	if (f["temoin_texte[]"] !== undefined) {
		Object.assign(s, nettoyer({ ...s, temoignages: lireTemoins(f) }));
	}
	return ecrireStyle(
		f["palette"] === undefined
			? s
			: nettoyer({
					...s,
					ecriture: texte(f, "ecriture"),
					langue: f["langue"] === undefined ? s.langue : texte(f, "langue"),
					// Deux palettes tirées de la photo : le navigateur a rempli les trois couleurs libres.
					palette: palette === "fonce" || palette === "clair" ? "libre" : palette,
					couleurs: Object.fromEntries(
						["fond", "encre", "accent"].map((k) => [k, texte(f, `couleur_${k}`)]),
					),
				}),
	);
}

/** La photo choisie pour la première page : le numéro de ses fichiers, et où est la personne. */
function lirePortrait(f: Formulaire): Pick<Evenement, (typeof PORTRAIT)[number]> {
	const image = (cle: string) => (/^[a-z0-9]{16}$/.test(texte(f, cle)) ? texte(f, cle) : null),
		cadrage = lireCadrage(texte(f, "cadrage")),
		portrait = cadrage && image("portrait_id");
	return {
		portrait_id: portrait,
		silhouette_id: portrait && image("silhouette_id"),
		cadrage: portrait ? JSON.stringify(cadrage) : "",
	};
}

/**
 * Renvoie toujours un événement affichable, même quand la saisie est incomplète. Un ancien modèle ne se choisit plus : seul
 * le carton qui l'a déjà, donné par « actuel », le garde.
 */
export function lireEvenement(f: Formulaire, actuel = ""): { e: Evenement; erreurs: Erreurs } {
	const erreurs: Erreurs = {};
	const e = exemple({ titre: "", lieu: "" });
	for (const [cle, max] of Object.entries(LONGUEURS) as Array<[keyof Evenement, number]>) {
		const s = texte(f, cle);
		if (s.length > max) {
			erreurs[cle] = `${max} caractères au maximum.`;
		}
		(e as unknown as Record<string, string>)[cle] = s.slice(0, max);
	}
	const choisir = (cle: "type" | "modele" | "ouverture" | "fuseau", permis: Array<string>) => {
		const s = texte(f, cle);
		if (permis.includes(s)) {
			e[cle] = s;
		} else {
			erreurs[cle] = "Choisissez une option de la liste.";
		}
	};
	choisir("type", Object.keys(TYPES));
	if (e.type !== "autre") {
		e.nom_type = "";
		delete erreurs["nom_type"];
	} else if (!e.nom_type && f["nom_type"] !== undefined) {
		// Absent d'un formulaire ouvert avant l'arrivée de ce champ.
		erreurs["nom_type"] = "Donnez un nom à votre événement.";
	}
	choisir("modele", ANCIENS.includes(actuel) ? [...MODELES, actuel] : MODELES);
	if (erreurs["modele"]) {
		erreurs["modele"] =
			"Cette première page ne se propose plus. Ajoutez votre photo, ou enregistrez de nouveau.";
	}
	// Sans ce champ, l'ouverture d'un carton neuf reste.
	if (f["ouverture"] !== undefined) {
		choisir("ouverture", CLES);
	}
	choisir("fuseau", Object.keys(FUSEAUX));
	// « Aïcha&Samuel » : le carton met chaque nom sur sa ligne, il lui faut les espaces. « R&B » reste entier.
	e.titre = e.titre.replaceAll(/(?<=\p{L}{2})\s*&\s*(?=\p{L}{2})/gu, " & ").slice(0, 60);
	if (!e.titre) {
		erreurs["titre"] = "Indiquez les noms ou le titre.";
	}
	if (!e.lieu) {
		erreurs["lieu"] = "Indiquez le lieu.";
	}
	// Le formulaire ne montre ce champ que pour ces événements.
	e.age = AVEC_AGE.has(e.type) ? Number(texte(f, "age") || "0") : 0;
	if (!Number.isInteger(e.age) || e.age < 0 || e.age > 999) {
		erreurs["age"] = "Un nombre d'années, par exemple 30.";
		e.age = 0;
	}
	if (estDate(texte(f, "date"))) {
		e.date = texte(f, "date");
	} else {
		erreurs["date"] = "Indiquez une date valide.";
	}
	const heure = texte(f, "heure").slice(0, 5);
	if (estHeure(heure)) {
		e.heure = heure;
	} else {
		erreurs["heure"] = "Indiquez une heure valide.";
	}
	const limite = texte(f, "limite_reponse");
	if (limite && !estDate(limite)) {
		erreurs["limite_reponse"] = "Indiquez une date valide.";
	} else if (limite > e.date) {
		erreurs["limite_reponse"] = "Cette date tombe après l'événement.";
	} else {
		e.limite_reponse = limite;
	}
	if (e.lien_carte && !(/^https?:\/\//i.test(e.lien_carte) && URL.canParse(e.lien_carte))) {
		erreurs["lien_carte"] = "Le lien doit commencer par https://";
	}
	e.indicatif = texte(f, "indicatif").replace(/^\+/, "");
	if (!/^\d{1,4}$/.test(e.indicatif)) {
		erreurs["indicatif"] = "Chiffres uniquement, par exemple 237.";
	}
	if (!e.message_envoi.includes("{lien}")) {
		erreurs["message_envoi"] =
			"Gardez {lien} dans le message, sinon l'invité ne recevra pas son carton.";
	}

	const envoyees = new Set(liste(f, "couleurs[]"));
	const couleurs = Object.keys(COULEURS).filter((c) => envoyees.has(c));
	if (couleurs.length > MAX_COULEURS) {
		erreurs["couleurs"] = `${MAX_COULEURS} couleurs au maximum.`;
	}
	e.couleurs = couleurs.join(",");

	const heures = liste(f, "etape_heure[]"),
		titres = liste(f, "etape_titre[]"),
		lieux = liste(f, "etape_lieu[]");
	const etapes: Array<Etape> = titres
		.map((t, i) => ({
			heure: (heures[i] ?? "").slice(0, 5),
			titre: t.slice(0, 80),
			lieu: (lieux[i] ?? "").slice(0, 120),
		}))
		.filter((x) => x.titre || x.heure || x.lieu)
		.slice(0, 20);
	if (etapes.some((x) => !x.titre || !estHeure(x.heure))) {
		erreurs["programme"] = "Chaque étape a besoin d'une heure et d'un titre.";
	}
	e.programme = JSON.stringify(etapes);
	// Couleurs et écriture se choisissent ici, le reste du style dans « Personnaliser » : le formulaire le transporte.
	e.style = changerHabit(texte(f, "style"), f);
	if (
		ton(e) === "hommage" &&
		lireTemoins(f).some((t) => (t.nom || t.texte) && !(t.nom && t.lien && t.texte))
	) {
		erreurs["temoignages"] =
			"Chaque témoignage porte un texte, le nom de son auteur et son lien avec la personne honorée.";
	}
	Object.assign(e, lirePortrait(f));
	e.cherche = sansAccents(`${e.titre} ${e.lieu} ${e.nom_type}`);
	return { e, erreurs };
}

export interface SaisieInvite {
	nom: string;
	telephone: string;
	places: number;
	numero_table: string;
	cherche: string;
	/** Nom et numéro sous une forme comparable : ils disent si deux lignes sont la même personne. */
	cle_nom: string;
	cle_tel: string;
}
export const cleNom = (nom: string) =>
	sansAccents(nom)
		.replaceAll(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

export function lireInvite(
	nom: string,
	telephone: string,
	places: string,
	table: string,
	indicatif: string,
): { i: SaisieInvite; erreurs: Erreurs } {
	const erreurs: Erreurs = {};
	const i = {
		nom: nom.trim(),
		telephone: telephone.trim(),
		places: Number(places.trim() || "1"),
		numero_table: table.trim(),
		cherche: sansAccents(`${nom.trim()} ${telephone.trim()} ${table.trim()}`),
		cle_nom: cleNom(nom),
		cle_tel: numeroWhatsapp(telephone, indicatif),
	};
	if (!i.nom) {
		erreurs["nom"] = "Indiquez le nom.";
	} else if (i.nom.length > 100) {
		erreurs["nom"] = "100 caractères au maximum.";
	}
	if (i.telephone && !/^\+?[\d\s().-]{6,30}$/.test(i.telephone)) {
		erreurs["telephone"] = "Ce numéro n'est pas valide.";
	}
	if (!Number.isInteger(i.places) || i.places < 1 || i.places > 20) {
		erreurs["places"] = "Entre 1 et 20 places.";
	}
	if (i.numero_table.length > 40) {
		erreurs["numero_table"] = "40 caractères au maximum.";
	}
	return { i, erreurs };
}

/**
 * Dit si une personne est déjà dans la liste : même numéro, ou même nom quand l'un des deux n'a pas de numéro.
 * Deux homonymes qui ont chacun leur numéro restent deux invités.
 */
export class Presents {
	private readonly tels = new Set<string>();
	/** Pour chaque nom : est-il connu sans numéro ? */
	private readonly noms = new Map<string, boolean>();

	ajouter({ cle_nom: nom, cle_tel: tel }: Pick<SaisieInvite, "cle_nom" | "cle_tel">) {
		if (tel) {
			this.tels.add(tel);
		}
		this.noms.set(nom, !tel || !!this.noms.get(nom));
	}
	connait({ cle_nom: nom, cle_tel: tel }: Pick<SaisieInvite, "cle_nom" | "cle_tel">): boolean {
		return this.tels.has(tel) || (this.noms.has(nom) && (!tel || !!this.noms.get(nom)));
	}
}

/** Une ligne par invité : nom ; téléphone ; places ; table. Accepte aussi un copier-coller d'Excel. */
export function lireListe(
	brut: string,
	indicatif: string,
): { invites: Array<SaisieInvite>; erreurs: Array<string> } {
	const sep = brut.includes("\t") ? "\t" : brut.includes(";") ? ";" : ",";
	const invites: Array<SaisieInvite> = [],
		erreurs: Array<string> = [];
	brut.split(/\r?\n/).forEach((ligne, n) => {
		const c = ligne.split(sep).map((x) =>
			x
				.trim()
				.replace(/^"(.*)"$/, "$1")
				.replaceAll('""', '"'),
		);
		if (!c.some(Boolean) || (n === 0 && /^(noms?|invité\(?e?\)?s?)$/i.test(c[0] ?? ""))) {
			return;
		}
		const { i, erreurs: er } = lireInvite(
			c[0] ?? "",
			c[1] ?? "",
			c[2] ?? "",
			c[3] ?? "",
			indicatif,
		);
		const messages = Object.values(er);
		if (messages.length) {
			erreurs.push(`Ligne ${n + 1} : ${messages.join(" ")}`);
		} else {
			invites.push(i);
		}
	});
	if (!invites.length && !erreurs.length) {
		erreurs.push("Aucun invité trouvé dans cette liste.");
	}
	return { invites, erreurs };
}

export const MAX_CONTACTS = 500;
/** Les contacts choisis dans un répertoire : [[nom, numéro], …]. Un numéro illisible ne fait pas perdre le nom. */
export function lireContacts(brut: string, indicatif: string): Array<SaisieInvite> {
	let lus: unknown = null;
	try {
		lus = JSON.parse(brut);
	} catch {
		// envoi abîmé : aucun contact
	}
	return (Array.isArray(lus) ? lus : []).slice(0, MAX_CONTACTS).flatMap((x: unknown) => {
		const [nom = "", tel = ""] = (Array.isArray(x) ? x : []).map((y) =>
			typeof y === "string" ? y : "",
		);
		const lu = lireInvite(nom, tel, "1", "", indicatif),
			{ i, erreurs } = lu.erreurs["telephone"] ? lireInvite(nom, "", "1", "", indicatif) : lu;
		return Object.keys(erreurs).length ? [] : [i];
	});
}
