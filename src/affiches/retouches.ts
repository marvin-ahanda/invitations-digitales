/**
 * Ce que le client change sur la première page : la police de chaque information, un texte réécrit, un texte retiré. Le
 * dessin d'un modèle n'en sait rien : chaque ligne passe par « retoucher » au moment de s'écrire.
 */
import { createContext } from "hono/jsx";
import type { Donnees } from "./donnees.ts";
import { mesure } from "./texte.ts";
import type { Police } from "./texte.ts";

/** Une retouche se range sous la signature du texte d'origine : ce texte, où les informations de l'événement sont des repères. */
export type Textes = Record<string, readonly [texte: string, origine: string]>;
export interface Retouches {
	d: Donnees;
	/** La police choisie pour une information : « nom », « date », « lieu »… */
	polices: Record<string, Police>;
	textes: Textes;
	/** Les mots du grand titre, en minuscules. */
	titre: string;
	/** Ces polices sont liées : elles ne s'écrivent pas tout en capitales. */
	liee: (p: Police) => boolean;
	/** Dans le formulaire, chaque texte dit ce qu'il est : on le touche pour le changer. */
	edition: boolean;
	/** Signature et texte de ce que le client a retiré de ce dessin. */
	retires: Array<[signe: string, texte: string]>;
}
export const ContexteRetouches = createContext<Retouches | null>(null);

const norme = (t: string) => t.toLowerCase().replaceAll(/\s+/g, " ").trim();
const echapper = (t: string) => t.replaceAll(/[$()*+.?[\\\]^{|}]/g, String.raw`\$&`);
const COURTS =
	"janv. févr. mars avril mai juin juil. août sept. oct. nov. déc. jan fév mar avr mai jun jul aoû sep oct nov déc".split(
		" ",
	);
/** Les valeurs de cet événement, de la plus longue à la plus courte, et leur repère. */
const reperes = new WeakMap<Donnees, Array<[RegExp, string]>>();
function reperesDe(d: Donnees) {
	const connus = reperes.get(d);
	if (connus) {
		return connus;
	}
	const m = Number(d.numeroMois) - 1,
		nom = norme(d.e.titre),
		valeurs: Array<[string, string]> = [
			[nom, "nom"],
			...nom.split(" ").map((x, n): [string, string] => [/\p{L}{2}/u.test(x) ? x : "", `nom${n}`]),
			[norme(d.lieu), "lieu"],
			[norme(d.heure), "heure"],
			[norme(d.date), "date"],
			[d.jourSemaine, "date.s"],
			[d.mois, "date.m"],
			[COURTS[m], "date.m"],
			[COURTS[m + 12], "date.m"],
			[d.annee, "date.a"],
			[d.jour, "date.j"],
			[d.e.date.slice(8, 10), "date.j"],
			[d.numeroMois, "date.m"],
			[d.age, "age"],
			[norme(d.e.surtitre), "qui"],
			[norme(d.e.phrase), "phrase"],
		];
	const liste = valeurs
		.filter(([v]) => v)
		.toSorted((a, b) => b[0].length - a[0].length)
		.map(([v, r]): [RegExp, string] => [
			new RegExp(`(?<![\\p{L}\\p{N}{])${echapper(v)}(?![\\p{L}\\p{N}}])`, "gu"),
			`{${r}}`,
		]);
	reperes.set(d, liste);
	return liste;
}
/** « SAMEDI 19 JUIN » donne « {date.s} {date.j} {date.m} » : la retouche tient quand la date change. */
export const signer = (t: string, d: Donnees) =>
	reperesDe(d).reduce((s, [valeur, repere]) => s.replace(valeur, repere), norme(t));

const ORDRE = ["nom", "date", "heure", "lieu", "age", "qui", "phrase"];
/** Les informations que dit un texte. La première est celle qui compte. */
export function informations(t: string, signe: string, { d, titre }: Retouches): Array<string> {
	const texte = norme(t),
		trouvees = ORDRE.filter((k) => new RegExp(`\\{${k}[\\d.}]`).test(signe));
	if (trouvees.length) {
		return trouvees;
	}
	if (texte.length > 1 && titre.includes(texte)) {
		return ["titre"];
	}
	// Une initiale, ou la fin d'un nom écrite à part.
	return /\p{L}/u.test(texte) && norme(d.e.titre).includes(texte) ? ["nom"] : ["mots"];
}
/** « DOMAINE DES PALMIERS » reprend les capitales que le client a saisies : une écriture liée n'en veut pas d'autres. */
function recaser(t: string, d: Donnees) {
	let s = norme(t);
	for (const vrai of [d.e.titre, d.lieu, ...d.noms, ...d.e.titre.split(/\s+/)]) {
		if (vrai.length > 1) {
			s = s.replaceAll(norme(vrai), vrai);
		}
	}
	return s.charAt(0).toUpperCase() + s.slice(1);
}

export interface Retouche {
	t: string;
	p: Police;
	/** Le corps change avec la police, pour que le texte garde sa largeur. Un texte réécrit garde la taille de lettre de l'ancien. */
	k: number;
	attributs?: Record<string, string>;
}
/** Le texte à écrire à cette place, ou rien si le client l'a retiré. info : ce qu'il dit, quand le modèle le sait mieux. */
export function retoucher(
	x: Retouches | null,
	t: string,
	p: Police,
	info?: string,
): Retouche | null {
	if (!x || !t.trim()) {
		return { t, p, k: 1 };
	}
	const signe = signer(t, x.d),
		change = Object.hasOwn(x.textes, signe) ? x.textes[signe] : null,
		infos = info ? [info] : informations(t, signe, x);
	if (change && !change[0]) {
		if (x.edition && !x.retires.some(([s]) => s === signe)) {
			x.retires.push([signe, t]);
		}
		return null;
	}
	const attributs = x.edition ? { "data-t": t, "data-s": signe, "data-i": infos[0] } : undefined,
		police = infos.map((k) => x.polices[k]).find(Boolean) ?? p;
	// Un texte réécrit ne vaut que pour celui qu'il remplaçait : une autre date, un autre nom reprennent leur place.
	let texte = change && change[1] === t ? change[0] : t;
	if (police !== p && x.liee(police) && texte.length > 1 && texte === texte.toUpperCase()) {
		texte = recaser(texte, x.d);
	}
	const meme = texte.toLowerCase() === t.toLowerCase() ? texte : t,
		k =
			police === p
				? 1
				: Math.min(1.6, Math.max(0.55, mesure(t, p, 100) / Math.max(1, mesure(meme, police, 100))));
	return { t: texte, p: police, k, ...(attributs ? { attributs } : null) };
}
