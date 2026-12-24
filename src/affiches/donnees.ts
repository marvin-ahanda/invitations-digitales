/** Ce qu'une affiche montre d'un événement, déjà mis en forme. */
import {
	couleursTheme,
	heureLongue,
	JOURS,
	MOIS,
	nomType,
	occasion,
	programme,
	ton,
} from "../modele.ts";
import type { Evenement } from "../modele.ts";

export interface Donnees {
	e: Evenement;
	type: string;
	/** « Mariage », « Départ à la retraite » : le nom de la fête, même quand le titre le dit déjà. */
	fete: string;
	/** Le même, seulement s'il manque au titre. */
	occasion: string;
	/** « Jean & Pauline » → ["Jean", "Pauline"] ; un autre titre reste entier. */
	noms: Array<string>;
	jourSemaine: string;
	jour: string;
	mois: string;
	numeroMois: string;
	annee: string;
	/** « samedi 19 juin 2027 ». */
	date: string;
	heure: string;
	lieu: string;
	theme: string;
	/** Teintes du thème. */
	couleurs: Array<string>;
	etapes: Array<{ heure: string; titre: string }>;
	/** « 30 », ou rien. */
	age: string;
	invite: string;
}

export function donnees(e: Evenement, invite = ""): Donnees {
	const d = new Date(`${e.date}T12:00Z`),
		n = d.getUTCDate();
	const jour = n === 1 ? "1er" : String(n),
		mois = MOIS[d.getUTCMonth()],
		annee = String(d.getUTCFullYear()),
		jourSemaine = JOURS[d.getUTCDay()];
	const noms = e.titre.split(/ (?:&|et) /);
	return {
		e,
		type: ton(e),
		fete: nomType(e),
		occasion: occasion(e),
		noms: noms.length === 2 && noms.every(Boolean) ? noms : [e.titre],
		jourSemaine,
		jour,
		mois,
		numeroMois: String(d.getUTCMonth() + 1).padStart(2, "0"),
		annee,
		date: `${jourSemaine} ${jour} ${mois} ${annee}`,
		heure: heureLongue(e.heure),
		lieu: e.lieu,
		theme: e.tenue,
		couleurs: couleursTheme(e).map((c) => c.teinte),
		etapes: programme(e).map((s) => ({
			heure: s.heure ? heureLongue(s.heure) : "",
			titre: s.titre,
		})),
		age: e.age ? String(e.age) : "",
		invite,
	};
}
