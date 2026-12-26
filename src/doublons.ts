/**
 * Un événement n'a qu'un carton. Sans cela, plusieurs petits cartons remplaceraient le forfait qui correspond au nombre d'invités.
 * On compare le jour, les noms, le lieu, l'heure et le contact, sans se laisser tromper par l'ordre des mots, les
 * accents, une faute ou un nom ajouté.
 */
import { env } from "cloudflare:workers";
import { sansAccents } from "./modele.ts";
import type { Evenement } from "./modele.ts";

/** Ce qui dit de quel événement il s'agit. */
export type Identite = Pick<
	Evenement,
	| "titre"
	| "nom_type"
	| "surtitre"
	| "phrase"
	| "date"
	| "heure"
	| "lieu"
	| "adresse"
	| "contact"
	| "lien_carte"
>;
const COLONNES =
	"titre, nom_type, surtitre, phrase, date, heure, lieu, adresse, contact, lien_carte";
interface Autre extends Identite {
	id: number;
	code: string;
	utilisateur_id: number;
}

const mots = (s: string) => new Set(s.split(" "));
/** Les mots qui ne disent pas qui est fêté. */
const BANALS = mots(
	"le la les l un une des de du d et a au aux en pour avec chez sur dans the and of ce cette notre nos mon ma mes votre vos son sa ses nous vous " +
		"monsieur madame mademoiselle mr mrs mme mlle m dr docteur maitre pasteur feu famille familles " +
		"invitation carton copie bis version suite liste partie groupe officiel officielle ceremonie celebration fete soiree gala reception " +
		"mariage mariages union noces dot fiancailles civil coutumier religieux traditionnel anniversaire birthday happy ans an annee annees naissance " +
		"bapteme communion obseques funerailles hommage deuil veillee levee baby shower save date jour disent oui dit",
);
/** Ceux qui ne disent pas de quel endroit il s'agit. */
const PARTOUT = mots(
	"le la les l de du des d a au aux en chez et sur face cote derriere pres entree salle fete fetes hotel palais domicile maison residence villa espace " +
		"quartier rue avenue boulevard carrefour rond point centre ville eglise paroisse chapelle cathedrale temple mairie complexe jardin jardins " +
		"cameroun yaounde douala bafoussam garoua maroua ngaoundere bamenda buea limbe kribi bertoua ebolowa edea",
);

function decouper(s: string): Array<string> {
	const t = sansAccents(s.normalize("NFKC").replaceAll(/\p{Cf}/gu, "")).split(/[^\p{L}\p{N}]+/u),
		sortie: Array<string> = [];
	let lettres = "";
	for (const x of [...t, ""]) {
		if (x.length === 1 && /\p{L}/u.test(x)) {
			lettres += x; // « J e a n »
			continue;
		}
		if (lettres.length > 2) {
			sortie.push(lettres);
		}
		lettres = "";
		if (/\p{L}/u.test(x)) {
			// « Paul1ne »
			sortie.push(x.replaceAll("0", "o").replaceAll("1", "i").replaceAll("3", "e"));
		}
	}
	return sortie;
}
const sans = (liste: Array<string>, exclus: Set<string>) => [
	...new Set(liste.filter((m) => !exclus.has(m))),
];

/** Une lettre changée, ajoutée ou oubliée. */
function presque(a: string, b: string): boolean {
	if (Math.abs(a.length - b.length) > 1) {
		return false;
	}
	let i = 0;
	while (i < a.length && a[i] === b[i]) {
		i++;
	}
	return (
		a.slice(i + 1) === b.slice(i + 1) ||
		a.slice(i) === b.slice(i + 1) ||
		a.slice(i + 1) === b.slice(i)
	);
}
const meme = (a: string, b: string) =>
	a === b ||
	(a.length > 4 && b.length > 4 && (presque(a, b) || a.startsWith(b) || b.startsWith(a)));
/** Combien de ces mots se retrouvent dans l'autre liste. */
const communs = (a: Array<string>, b: Array<string>) =>
	a.filter((x) => b.some((y) => meme(x, y))).length;
/** Les deux tiers au moins : « Jean & Marie » n'est pas « Jean & Pauline ». */
const contenus = (a: Array<string>, b: Array<string>) =>
	a.length > 0 && communs(a, b) / a.length > 0.6;

const preparer = (e: Identite) => {
	const lieu = decouper(e.lieu),
		partout = [...lieu, ...decouper(e.adresse)];
	return {
		noms: sans(decouper(e.titre), BANALS),
		textes: sans(decouper(`${e.titre} ${e.nom_type} ${e.surtitre} ${e.phrase}`), BANALS),
		lieu: sans(lieu, PARTOUT),
		lieux: sans(partout, PARTOUT),
		brut: sans(partout, mots("de du des la le les l a au")),
		tels: (e.contact.match(/\d[\d\s().-]{6,}\d/g) ?? []).map((t) =>
			t.replaceAll(/\D/g, "").slice(-8),
		),
	};
};
type Prepare = ReturnType<typeof preparer>;

export type Verdict = { refus: boolean; raison: string } | null;
/** Ces deux cartons annoncent-ils le même événement ? Le jour est supposé le même. */
export function comparer(
	a: Identite,
	b: Identite,
	memeCompte: boolean,
	pa: Prepare = preparer(a),
): Verdict {
	const pb = preparer(b),
		noms =
			contenus(pa.noms, pb.textes) ||
			contenus(pb.noms, pa.textes) ||
			// « JeanPauline »
			(pa.noms.length > 0 && pa.noms.join("") === pb.noms.join("")),
		lieu = contenus(pa.lieu, pb.lieux) || contenus(pb.lieu, pa.lieux),
		heure = a.heure === b.heure,
		contact = pa.tels.some((t) => pb.tels.includes(t)),
		carte = !!a.lien_carte && a.lien_carte === b.lien_carte;
	const memes = [
		noms && "mêmes noms",
		(lieu || carte) && "même lieu",
		heure && "même heure",
		contact && "même contact",
		memeCompte && "même compte",
	].filter(Boolean);
	const raison = `Même jour, ${memes.join(", ")}`;
	if (noms) {
		// Deux prénoms, la même ville et la même heure suffisent. Un seul prénom ne suffit pas.
		const ville =
			heure &&
			contenus(pa.brut, pb.brut) &&
			Math.max(communs(pa.noms, pb.textes), communs(pb.noms, pa.textes)) > 1;
		if (memeCompte || lieu || carte || contact || ville) {
			return { refus: true, raison };
		}
		return null;
	}
	const anonyme = !pa.noms.length || !pb.noms.length;
	if ((lieu || carte) && (heure || memeCompte || contact)) {
		// Des noms différents au même endroit : deux salles, ou une ruse. Le même compte à la même heure ne laisse pas de doute.
		return { refus: heure && (memeCompte || contact || anonyme), raison };
	}
	return anonyme && memeCompte && heure ? { refus: true, raison } : null;
}

export interface Semblable {
	id: number;
	code: string;
	titre: string;
	memeCompte: boolean;
	refus: boolean;
	raison: string;
}
/**
 * Les cartons du même jour qui ressemblent à celui-ci. `avant` : le carton tel qu'il était, quand on le modifie.
 * Une ressemblance qui existait déjà ne bloque pas : on ne ferme pas un carton déjà créé.
 */
export async function semblables(
	e: Identite,
	compte: number,
	{ id = 0, avant }: { id?: number; avant?: Identite } = {},
): Promise<Array<Semblable>> {
	if (
		avant &&
		(["titre", "date", "heure", "lieu", "adresse"] as const).every((k) => avant[k] === e[k])
	) {
		return [];
	}
	const { results } = await env.DB.prepare(
		`SELECT id, code, utilisateur_id, ${COLONNES} FROM evenements WHERE date = ?1 AND id <> ?2
		AND id NOT IN (SELECT autre_id FROM doublons WHERE utilisateur_id = ?3 AND statut = 'autorise') ORDER BY id LIMIT 400`,
	)
		.bind(e.date, id, compte)
		.all<Autre>();
	const prepare = preparer(e);
	return results.flatMap((b) => {
		const memeCompte = b.utilisateur_id === compte,
			v = comparer(e, b, memeCompte, prepare);
		if (!v || (avant?.date === e.date && comparer(avant, b, memeCompte)?.refus)) {
			return [];
		}
		return [{ id: b.id, code: b.code, titre: b.titre, memeCompte, ...v }];
	});
}

/** Garde la trace de l'essai, pour le propriétaire du site. */
export const noterDoublons = async (e: Identite, compte: number, liste: Array<Semblable>) => {
	if (liste.length) {
		await env.DB.batch(
			liste.slice(0, 5).map((x) =>
				env.DB.prepare(
					`INSERT INTO doublons (utilisateur_id, autre_id, titre, date, heure, lieu, raison, statut, le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT DO UPDATE SET titre = excluded.titre, date = excluded.date, heure = excluded.heure, lieu = excluded.lieu,
					raison = excluded.raison, le = excluded.le, essais = essais + 1, statut = iif(statut = 'autorise', statut, excluded.statut)`,
				).bind(
					compte,
					x.id,
					e.titre,
					e.date,
					e.heure,
					e.lieu,
					x.raison,
					x.refus ? "refuse" : "suspect",
					Date.now(),
				),
			),
		);
	}
};

export interface LigneDoublon {
	id: number;
	utilisateur_id: number;
	prenom: string;
	email: string;
	titre: string;
	date: string;
	heure: string;
	lieu: string;
	raison: string;
	statut: "refuse" | "suspect" | "autorise" | "vu";
	essais: number;
	le: number;
	autre_titre: string;
	autre_code: string;
	autre_heure: string;
	autre_lieu: string;
	autre_compte: number;
	autre_prenom: string;
	autre_email: string;
	trouves: number;
}
/** Les derniers essais. `statuts` : une liste de statuts, tous s'il est vide. `seul` : un seul essai. */
export const lireDoublons = async (
	statuts: Array<string>,
	page: number,
	parPage: number,
	seul = 0,
) =>
	(
		await env.DB.prepare(
			`SELECT d.*, u.prenom, u.email, e.titre autre_titre, e.code autre_code, e.heure autre_heure, e.lieu autre_lieu,
			v.id autre_compte, v.prenom autre_prenom, v.email autre_email, COUNT(*) OVER () trouves
			FROM doublons d JOIN utilisateurs u ON u.id = d.utilisateur_id JOIN evenements e ON e.id = autre_id JOIN utilisateurs v ON v.id = e.utilisateur_id
			WHERE (?1 = '[]' OR statut IN (SELECT value FROM json_each(?1))) AND ?4 IN (0, d.id) ORDER BY d.le DESC LIMIT ?2 OFFSET ?3`,
		)
			.bind(JSON.stringify(statuts), parPage, (page - 1) * parPage, seul)
			.all<LigneDoublon>()
	).results;
/** Autorise ce compte à créer le carton refusé, ou revient sur cet accord. */
export const trancherDoublon = async (id: number, statut: "autorise" | "refuse" | "vu") =>
	!!(await env.DB.prepare("UPDATE doublons SET statut = ? WHERE id = ?").bind(statut, id).run())
		.meta.changes;
