/** Types des lignes de la base, règles métier et mise en forme. */
import { peut } from "./forfaits.ts";

export interface Utilisateur {
	id: number;
	email: string;
	prenom: string;
	/** Son numéro WhatsApp, au format international. Vide pour les comptes ouverts avant qu'il soit demandé. */
	telephone: string;
	formule: string;
	/** 1 pour le propriétaire du site. */
	admin: number;
	/** Réponses d'invités qu'il n'a pas encore lues. */
	nouvelles: number;
}

export interface Etape {
	heure: string;
	titre: string;
	lieu: string;
}

export interface Evenement {
	id: number;
	utilisateur_id: number;
	code: string;
	type: string;
	/** Nom donné par le client à son événement quand le type est « autre ». */
	nom_type: string;
	modele: string;
	/** Ce que l'invité touche pour découvrir son carton (src/ouvertures). */
	ouverture: string;
	surtitre: string;
	titre: string;
	phrase: string;
	date: string;
	heure: string;
	fuseau: string;
	lieu: string;
	adresse: string;
	lien_carte: string;
	mot: string;
	/** Thème dans l'esprit duquel s'habillent les invités, affiché « Thème » (theme désigne déjà les décors). */
	tenue: string;
	/** Clés de COULEURS, séparées par des virgules. */
	couleurs: string;
	/** Âge fêté ou honoré, ou années de mariage ; 0 quand le client ne le dit pas. */
	age: number;
	contact: string;
	limite_reponse: string;
	indicatif: string;
	message_envoi: string;
	programme: string;
	publie: number;
	modifie_le: number;
	cherche: string;
	/** La photo du client sur une affiche : quand elle a été demandée, puis l'image posée. */
	photo_demandee_le: number | null;
	calque_id: string | null;
	/** Le modèle pour lequel elle a été cadrée. */
	photo_modele: string;
	/** Copie de sa commande : personnes permises dans la liste, et droits du forfait (src/forfaits.ts) en JSON. */
	capacite: number;
	droits: string;
	/** La galerie : son titre, et si le client la montre à ses invités. */
	galerie_titre: string;
	galerie_active: number;
	/** Une image complète à la place de la première page, et sa taille (« 1080x1920 »). */
	couverture_id: string | null;
	couverture_taille: string;
	/** La photo choisie par le client pour la première page, sa silhouette, et où est la personne (src/premiere/cadrage.ts). */
	portrait_id: string | null;
	silhouette_id: string | null;
	cadrage: string;
	/** D'où viennent les images d'une version qui n'est pas publique. Sinon, l'adresse du carton. */
	images?: string;
	/** 1 : chaque invité présent lit sa table sur son carton. */
	tables_visibles: number;
	/** Le livre d'or ouvert par l'organisateur sans attendre le lendemain (src/livre.tsx). */
	livre_ouvert_le: number | null;
	/** Couleurs, écriture, animations et rubriques propres à ce carton (src/style.ts), en JSON. Vide : celles du modèle. */
	style: string;
}

/** Ce que le client saisit dans le formulaire de son carton. */
export const SAISIS = [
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
	"indicatif",
	"message_envoi",
	"programme",
] as const;
/** La photo de la première page, dans les mêmes tables. */
/** L'adresse des images d'un carton pour qui le prépare, même avant que ses invités puissent les voir. */
export const MES_IMAGES = "/evenements/images";
export const PORTRAIT = ["portrait_id", "silhouette_id", "cadrage"] as const;

export interface Invite {
	id: number;
	evenement_id: number;
	jeton: string;
	nom: string;
	telephone: string;
	/** Personnes prévues sur son carton. Aucune s'il s'est inscrit seul pour dire qu'il ne viendra pas. */
	places: number;
	/** 1 : inscrit par lui-même avec le lien commun. Il peut changer le nombre de personnes qu'il a annoncé. */
	libre: number;
	numero_table: string;
	cherche: string;
	reponse: "attente" | "oui" | "non";
	presents: number;
	message: string;
	arrives: number;
	envoye_le: number | null;
	vu_le: number | null;
	repondu_le: number | null;
	arrive_le: number | null;
}
/** Personnes qu'un invité inscrit par le lien commun peut annoncer. */
export const INVITES_LIBRES = 10;

/** Ce que montrent les listes d'invités. */
export type Ligne = Omit<Invite, "evenement_id" | "cherche" | "repondu_le" | "arrive_le">;

export interface Stats {
	/** Lignes de la liste. */
	total: number;
	/** Personnes, accompagnateurs compris : c'est ce que compte le forfait. */
	inscrits: number;
	a_envoyer: number;
	vus: number;
	oui: number;
	non: number;
	attente: number;
	personnes: number;
	arrives: number;
}

/**
 * Événements à venir permis à un compte, sans compter ceux qui sont payés. Un compte Pro, accordé par le
 * propriétaire du site, reçoit d'office le forfait le plus complet pour chacun de ses événements, sans limite de nombre.
 */
export const FORMULES: Record<string, { nom: string; evenements: number }> = {
	decouverte: { nom: "Standard", evenements: 10 },
	pro: { nom: "Pro", evenements: 100_000 },
};
export const limites = (formule: string) => FORMULES[formule] ?? FORMULES["decouverte"];

export const TYPES: Record<string, { nom: string; phrase: string }> = {
	mariage: {
		nom: "Mariage",
		phrase: "ont la joie de vous convier à la célébration de leur mariage",
	},
	dot: {
		nom: "Dot, mariage coutumier",
		phrase: "vous invitent à partager la cérémonie de leur mariage coutumier",
	},
	anniversaire: {
		nom: "Anniversaire",
		phrase: "vous invite à fêter son anniversaire",
	},
	bapteme: {
		nom: "Baptême",
		phrase: "Nous serions heureux de vous compter parmi nous pour ce baptême",
	},
	naissance: {
		nom: "Naissance",
		phrase: "Venez fêter avec nous l'arrivée de notre bébé",
	},
	diplome: {
		nom: "Remise de diplôme",
		phrase: "vous invite à célébrer la remise de son diplôme",
	},
	soiree: {
		nom: "Soirée, gala",
		phrase: "Une soirée à vivre ensemble",
	},
	professionnel: {
		nom: "Événement professionnel",
		phrase: "Nous avons le plaisir de vous convier à cet événement",
	},
	hommage: {
		nom: "Hommage, obsèques",
		phrase: "La famille vous invite à vous joindre à elle pour cet hommage",
	},
	autre: {
		nom: "Autre",
		phrase: "Nous serions heureux de vous compter parmi nous",
	},
};

export const FUSEAUX: Record<string, string> = {
	"Africa/Douala": "Douala, Kinshasa, Libreville",
	"Africa/Abidjan": "Abidjan, Dakar, Lomé",
	"Africa/Lubumbashi": "Lubumbashi, Kigali",
	"Africa/Nairobi": "Nairobi, Antananarivo",
	"Africa/Casablanca": "Casablanca",
	"Europe/Paris": "Paris, Bruxelles, Genève",
	"America/Toronto": "Montréal, New York",
};

export const MESSAGE_ENVOI =
	"Bonjour {nom},\n\nVous êtes invité(e) : {titre}.\nOuvrez votre carton et confirmez votre présence ici :\n{lien}";

// Sans caractères ambigus (0/o, 1/l/i).
const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
export function jeton(n: number): string {
	let s = "";
	while (s.length < n) {
		// 31 × 8 = 248 : au-delà, on rejette pour garder un tirage uniforme.
		for (const o of crypto.getRandomValues(new Uint8Array(n))) {
			if (o < 248 && s.length < n) {
				s += ALPHABET[o % 31];
			}
		}
	}
	return s;
}

const formats = new Map<string, Intl.DateTimeFormat>();
/** Préparer un format de date coûte bien plus que s'en servir : chacun n'est créé qu'une fois. */
export function format(langue: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
	const cle = langue + JSON.stringify(options);
	const f = formats.get(cle) ?? new Intl.DateTimeFormat(langue, options);
	formats.set(cle, f);
	return f;
}

/** Date du jour (AAAA-MM-JJ) dans un fuseau, décalée de quelques jours. */
export function jour(decalage = 0, fuseau = "Africa/Douala"): string {
	return format("en-CA", {
		timeZone: fuseau,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	}).format(Date.now() + decalage * 86_400_000);
}

/** Heure locale d'un fuseau → instant. */
export function instant(date: string, heure: string, fuseau: string): number {
	const local = Date.parse(`${date}T${heure}Z`);
	const decalage = (t: number) => {
		const p = Object.fromEntries(
			format("en-US", {
				timeZone: fuseau,
				hourCycle: "h23",
				year: "numeric",
				month: "numeric",
				day: "numeric",
				hour: "numeric",
				minute: "numeric",
				second: "numeric",
			})
				.formatToParts(t)
				.map((x) => [x.type, Number(x.value)]),
		) as Record<string, number>;
		return Date.UTC(p["year"], p["month"] - 1, p["day"], p["hour"], p["minute"], p["second"]) - t;
	};
	// Second passage : utile quand l'heure change entre les deux instants.
	return local - decalage(local - decalage(local));
}

/** Le lendemain d'une date (AAAA-MM-JJ). */
export const jourSuivant = (date: string) =>
	new Date(Date.parse(`${date}T12:00Z`) + 86_400_000).toISOString().slice(0, 10);
export const debut = (e: Evenement) => instant(e.date, e.heure, e.fuseau);

export function reponsesOuvertes(e: Evenement): boolean {
	const fin = e.limite_reponse ? instant(e.limite_reponse, "23:59", e.fuseau) + 59_999 : Infinity;
	return Date.now() <= Math.min(fin, debut(e));
}

export const JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
export const MOIS =
	"janvier février mars avril mai juin juillet août septembre octobre novembre décembre".split(" ");
export function dateLongue(date: string): string {
	const d = new Date(`${date}T12:00Z`),
		n = d.getUTCDate();
	return `${JOURS[d.getUTCDay()]} ${n === 1 ? "1er" : n} ${MOIS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

export function heureLongue(heure: string): string {
	const [h, m] = heure.split(":") as [string, string];
	return m === "00" ? `${Number(h)} h` : `${Number(h)} h ${m}`;
}

/** Pour chercher sans tenir compte des accents ni des majuscules (SQLite ne sait pas le faire). */
/** Où Google Maps doit chercher : le point du lien donné par l'organisateur, sinon le lieu et son adresse. */
export function lieuCarte(e: Pick<Evenement, "lieu" | "adresse" | "lien_carte">) {
	const lien = URL.canParse(e.lien_carte) ? new URL(e.lien_carte) : null,
		point = /[@/](-?\d+\.\d+),(-?\d+\.\d+)/.exec(lien?.pathname ?? ""),
		ou =
			lien?.searchParams.get("query") ||
			lien?.searchParams.get("q") ||
			(point ? `${point[1]},${point[2]}` : [e.lieu, e.adresse].filter(Boolean).join(", "));
	return {
		/** La carte à montrer dans la page. */
		image: `https://www.google.com/maps?${new URLSearchParams({ q: ou, hl: "fr", z: "15", output: "embed" }).toString()}`,
		itineraire:
			e.lien_carte ||
			`https://www.google.com/maps/dir/?${new URLSearchParams({ api: "1", destination: ou }).toString()}`,
	};
}

export const sansAccents = (s: string) =>
	s.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();

/** Le type, ou le nom choisi par le client. */
export const nomType = (e: Pick<Evenement, "type" | "nom_type">) => e.nom_type || TYPES[e.type].nom;
/** Ligne ajoutée au carton d'un événement nommé par le client, sauf si le titre le dit déjà. */
export const occasion = (e: Evenement) =>
	e.nom_type && !sansAccents(e.titre).includes(sansAccents(e.nom_type)) ? e.nom_type : "";
/** « Départ à la retraite, Rose Mballa » : le titre seul ne dit pas de quelle fête il s'agit. */
export const titreComplet = (e: Evenement) => [occasion(e), e.titre].filter(Boolean).join(", ");

const DEUIL =
	/\b(obseques|funerailles|funeraires?|funebres?|deuil|enterrement|inhumation|hommage|requiem|veillee mortuaire|in memoriam)\b/;
const UNION = /\b(fiancailles|mariage|noces)\b/;
/** Type dont l'événement prend le ton et le symbole : des « Funérailles » saisies sous « Autre » restent sobres. */
export function ton(e: Evenement): string {
	const nom = sansAccents(e.nom_type);
	return DEUIL.test(nom) ? "hommage" : UNION.test(nom) ? "mariage" : e.type;
}
/** Ni « avec joie » ni « hélas » : un hommage ou un événement professionnel. */
export const sobre = (e: Evenement) => ton(e) === "hommage" || e.type === "professionnel";

export const programme = (e: Pick<Evenement, "programme">) =>
	JSON.parse(e.programme) as Array<Etape>;

// Pays où le 0 initial disparaît au format international (pas la Côte d'Ivoire, ni le Congo).
const SANS_ZERO = new Set([
	"31",
	"32",
	"33",
	"41",
	"44",
	"49",
	"212",
	"213",
	"243",
	"250",
	"254",
	"256",
	"261",
]);

/** Numéro au format attendu par WhatsApp (international, sans +), ou chaîne vide. */
export function numeroWhatsapp(telephone: string, indicatif: string): string {
	const n = telephone.replaceAll(/\D/g, "");
	if (!n || telephone.trim().startsWith("+")) {
		return n;
	}
	if (n.startsWith("00")) {
		return n.slice(2);
	}
	if (n.startsWith(indicatif) && n.length >= indicatif.length + 8) {
		return n;
	} // indicatif saisi sans le +
	return indicatif + (SANS_ZERO.has(indicatif) ? n.replace(/^0/, "") : n);
}

/** Le numéro d'un client au format international (+237655443322), ou null s'il ne peut pas être juste. */
export function lireWhatsapp(saisie: string): string | null {
	const n = /^\+?[\d\s().-]{6,30}$/.test(saisie) ? numeroWhatsapp(saisie, "237") : "";
	return /^237[26]\d{8}$|^(?!237)[1-9]\d{7,14}$/.test(n) ? `+${n}` : null;
}
/** « +237 6 55 44 33 22 » : les numéros du Cameroun, comme on les écrit. */
export const numeroLisible = (telephone: string) =>
	telephone.replace(/^\+237(\d)(\d\d)(\d\d)(\d\d)(\d\d)$/, "+237 $1 $2 $3 $4 $5");

export const lienWhatsapp = (numero: string, texte: string) =>
	`https://wa.me/${numero}?text=${encodeURIComponent(texte)}`;

/** Où en est la photo du client : rien, demandée, posée, ou à replacer parce qu'il a changé de modèle. */
export type EtatPhoto = "" | "demandee" | "posee" | "a_replacer";
export function etatPhoto(
	e: Pick<Evenement, "modele" | "photo_demandee_le" | "calque_id" | "photo_modele">,
): EtatPhoto {
	if (e.calque_id) {
		return e.photo_modele === e.modele ? "posee" : "a_replacer";
	}
	return e.photo_demandee_le ? "demandee" : "";
}

/** Une image complète remplace-t-elle la première page ? Seulement si le forfait la comprend. */
export const aCouverture = (e: Pick<Evenement, "couverture_id" | "droits">) =>
	!!e.couverture_id && peut(e, "photo");

/** De quel événement parle un message : le propriétaire du site le retrouve par sa commande ou sa référence. */
const rappel = (e: Evenement, commande: string) => [
	`Commande : ${commande}`,
	e.titre,
	nomType(e),
	`${dateLongue(e.date)}, ${heureLongue(e.heure)}`,
	e.lieu,
	`Référence : ${e.code}`,
];
/** Message du client au sujet de sa commande : la première ligne change, le rappel reste. */
export const messageCommande = (e: Evenement, commande: string, debutMessage: string) =>
	[`Bonjour, ${debutMessage}`, "", ...rappel(e, commande)].join("\n");

/** Couleurs proposées pour le thème : nom affiché et teinte de la pastille. */
export const COULEURS: Record<string, { nom: string; teinte: string }> = {
	blanc: { nom: "Blanc", teinte: "#ffffff" },
	ivoire: { nom: "Ivoire", teinte: "#f6ecd2" },
	beige: { nom: "Beige", teinte: "#d8bf9b" },
	or: { nom: "Doré", teinte: "#c9a13b" },
	argent: { nom: "Argenté", teinte: "#b9bec5" },
	jaune: { nom: "Jaune", teinte: "#f6c926" },
	orange: { nom: "Orange", teinte: "#ec7a1c" },
	corail: { nom: "Corail", teinte: "#f4785f" },
	rouge: { nom: "Rouge", teinte: "#c8202f" },
	bordeaux: { nom: "Bordeaux", teinte: "#6d1530" },
	rose: { nom: "Rose", teinte: "#f3a9bd" },
	fuchsia: { nom: "Fuchsia", teinte: "#d0217c" },
	violet: { nom: "Violet", teinte: "#6b3fa0" },
	ciel: { nom: "Bleu ciel", teinte: "#93c6e8" },
	bleu: { nom: "Bleu roi", teinte: "#1f46b0" },
	turquoise: { nom: "Turquoise", teinte: "#1fa9a5" },
	sauge: { nom: "Vert sauge", teinte: "#9caf88" },
	vert: { nom: "Vert", teinte: "#1f7a45" },
	marron: { nom: "Marron", teinte: "#6b4228" },
	noir: { nom: "Noir", teinte: "#161616" },
};
export const MAX_COULEURS = 4;
export const couleursTheme = (e: Pick<Evenement, "couleurs">) =>
	e.couleurs.split(",").flatMap((c) => (Object.hasOwn(COULEURS, c) ? [COULEURS[c]] : []));

/** Thèmes à toucher dans le formulaire. Les sobres restent proposés pour un hommage. */
export const IDEES_THEME: Array<{ nom: string; couleurs: string; sobre?: boolean }> = [
	{ nom: "Blanc et or", couleurs: "blanc,or" },
	{ nom: "Tout en blanc", couleurs: "blanc", sobre: true },
	{ nom: "Noir et blanc", couleurs: "noir,blanc", sobre: true },
	{ nom: "Wax et couleurs vives", couleurs: "bleu,orange,jaune" },
	{ nom: "Champêtre", couleurs: "beige,sauge,ivoire" },
	{ nom: "Tropical chic", couleurs: "vert,corail,jaune" },
	{ nom: "Bordeaux et rose", couleurs: "bordeaux,rose" },
	{ nom: "Années 80", couleurs: "fuchsia,violet,turquoise" },
];

/** Événement fictif, pour les exemples et l'aperçu. */
export function exemple(champs: Partial<Evenement>): Evenement {
	return {
		id: 0,
		utilisateur_id: 0,
		code: "",
		type: "mariage",
		nom_type: "",
		modele: "photo-nom",
		ouverture: "porte",
		surtitre: "",
		titre: "Vos noms",
		phrase: TYPES["mariage"].phrase,
		date: jour(60),
		heure: "15:00",
		fuseau: "Africa/Douala",
		lieu: "Votre lieu",
		adresse: "",
		lien_carte: "",
		mot: "",
		tenue: "",
		couleurs: "",
		age: 0,
		photo_demandee_le: null,
		calque_id: null,
		couverture_id: null,
		couverture_taille: "",
		portrait_id: null,
		silhouette_id: null,
		cadrage: "",
		tables_visibles: 1,
		livre_ouvert_le: null,
		style: "",
		photo_modele: "",
		capacite: 0,
		droits: "[]",
		galerie_titre: "Notre galerie",
		galerie_active: 0,
		contact: "",
		limite_reponse: "",
		indicatif: "237",
		message_envoi: MESSAGE_ENVOI,
		programme: "[]",
		publie: 0,
		modifie_le: 0,
		cherche: "",
		...champs,
	};
}
