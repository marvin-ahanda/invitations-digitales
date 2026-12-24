/** Types des lignes de la base, règles métier et mise en forme. */
export interface Utilisateur {
	id: number;
	email: string;
	prenom: string;
	formule: string;
	/** 1 pour le propriétaire du site. */
	admin: number;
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
	inscription_libre: number;
	indicatif: string;
	message_envoi: string;
	programme: string;
	publie: number;
	modifie_le: number;
	cherche: string;
	/** La photo du client sur une affiche, option payante : quand elle a été demandée, payée, puis posée. */
	photo_demandee_le: number | null;
	photo_payee_le: number | null;
	photo_posee_le: number | null;
	/** Le modèle pour lequel elle a été cadrée. */
	photo_modele: string;
	/** Version du carton que montre l'image pour WhatsApp (page de l'événement seulement). */
	version_apercu?: number | null;
}

export interface Invite {
	id: number;
	evenement_id: number;
	jeton: string;
	nom: string;
	telephone: string;
	places: number;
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

/** Ce que montrent les listes d'invités. */
export type Ligne = Omit<Invite, "evenement_id" | "cherche" | "repondu_le" | "arrive_le">;

export interface Stats {
	total: number;
	a_envoyer: number;
	vus: number;
	oui: number;
	non: number;
	attente: number;
	personnes: number;
	arrives: number;
}

/** Limites de chaque formule. */
export const FORMULES: Record<string, { nom: string; evenements: number; invites: number }> = {
	decouverte: { nom: "Découverte", evenements: 1, invites: 50 },
	pro: { nom: "Pro", evenements: 100, invites: 2000 },
};
export const limites = (formule: string) => FORMULES[formule] ?? FORMULES["decouverte"];

const VIDEO = "Une courte vidéo pour inviter vos proches";
/** idees : deux photos et une vidéo à envoyer pour créer le carton. L'événement n'a pas eu lieu : rien qui date du jour même. */
export const TYPES: Record<
	string,
	{ nom: string; phrase: string; idees: [string, string, string] }
> = {
	mariage: {
		nom: "Mariage",
		phrase: "ont la joie de vous convier à la célébration de leur mariage",
		idees: ["Une belle photo de vous deux", "Un souvenir de votre histoire", VIDEO],
	},
	dot: {
		nom: "Dot, mariage coutumier",
		phrase: "vous invitent à partager la cérémonie de leur mariage coutumier",
		idees: ["Une belle photo de vous deux", "Une photo de vos familles", VIDEO],
	},
	anniversaire: {
		nom: "Anniversaire",
		phrase: "vous invite à fêter son anniversaire",
		idees: ["Une belle photo de la personne fêtée", "Une photo d'enfance", VIDEO],
	},
	bapteme: {
		nom: "Baptême",
		phrase: "Nous serions heureux de vous compter parmi nous pour ce baptême",
		idees: ["Une belle photo de la personne baptisée", "Une photo de famille", VIDEO],
	},
	naissance: {
		nom: "Naissance",
		phrase: "Venez fêter avec nous l'arrivée de notre bébé",
		idees: ["Une photo de bébé ou des parents", "Une photo de famille", VIDEO],
	},
	diplome: {
		nom: "Remise de diplôme",
		phrase: "vous invite à célébrer la remise de son diplôme",
		idees: ["Une belle photo de la personne diplômée", "Un souvenir de ses études", VIDEO],
	},
	soiree: {
		nom: "Soirée, gala",
		phrase: "Une soirée à vivre ensemble",
		idees: [
			"Le logo ou l'affiche de la soirée",
			"Une photo du lieu ou des artistes",
			"Une courte vidéo d'ambiance",
		],
	},
	professionnel: {
		nom: "Événement professionnel",
		phrase: "Nous avons le plaisir de vous convier à cet événement",
		idees: [
			"Le logo de votre organisation",
			"Une photo du lieu ou des intervenants",
			"Une courte vidéo de présentation",
		],
	},
	hommage: {
		nom: "Hommage, obsèques",
		phrase: "La famille vous invite à vous joindre à elle pour cet hommage",
		idees: [
			"Une photo de la personne à qui vous rendez hommage",
			"Un souvenir de famille",
			"Une courte vidéo souvenir",
		],
	},
	autre: {
		nom: "Autre",
		phrase: "Nous serions heureux de vous compter parmi nous",
		idees: ["Une photo des personnes à l'honneur", "Une photo du lieu", VIDEO],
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
export const sansAccents = (s: string) =>
	s.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();

/** Le type, ou le nom choisi par le client. */
export const nomType = (e: Evenement) => e.nom_type || TYPES[e.type].nom;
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

export const programme = (e: Evenement) => JSON.parse(e.programme) as Array<Etape>;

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

export const lienWhatsapp = (numero: string, texte: string) =>
	`https://wa.me/${numero}?text=${encodeURIComponent(texte)}`;

/** Où en est la photo du client : rien, demandée, payée, posée, ou à replacer parce qu'il a changé de modèle. */
export type EtatPhoto = "" | "demandee" | "payee" | "posee" | "a_replacer";
export function etatPhoto(
	e: Pick<
		Evenement,
		"modele" | "photo_demandee_le" | "photo_payee_le" | "photo_posee_le" | "photo_modele"
	>,
): EtatPhoto {
	if (e.photo_posee_le) {
		return e.photo_modele === e.modele ? "posee" : "a_replacer";
	}
	return e.photo_payee_le ? "payee" : e.photo_demandee_le ? "demandee" : "";
}

/** De quel événement parle un message : le propriétaire du site le retrouve par sa référence. */
const rappel = (e: Evenement) => [
	e.titre,
	nomType(e),
	`${dateLongue(e.date)}, ${heureLongue(e.heure)}`,
	e.lieu,
	`Référence : ${e.code}`,
];
/** Message du client qui nous envoie de quoi créer son carton : il dit de quel événement il s'agit. */
export const messageFichiers = (e: Evenement) =>
	[
		"Bonjour, je vous envoie les photos et les vidéos pour créer mon carton d'invitation :",
		"",
		...rappel(e),
	].join("\n");
/** Message du client au sujet de sa photo, selon où elle en est. Sans prix affiché sur le site, il le demande. */
export function messagePhoto(e: Evenement, modele: string, prix: string): string {
	const etat = etatPhoto(e),
		demande = !etat || etat === "demandee";
	return [
		demande
			? "Bonjour, je veux ma photo sur mon carton d'invitation :"
			: etat === "a_replacer"
				? "Bonjour, j'ai changé de modèle. Pouvez-vous replacer ma photo sur mon carton d'invitation ?"
				: "Bonjour, je vous écris au sujet de la photo de mon carton d'invitation :",
		"",
		...rappel(e),
		`Modèle : ${modele}`,
		...(demande
			? [
					"",
					prix
						? `J'envoie ici ma photo et la preuve de mon paiement (${prix}).`
						: "J'envoie ma photo ici. Quel est le prix, et comment payer ?",
				]
			: []),
	].join("\n");
}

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
export const couleursTheme = (e: Evenement) =>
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
		modele: "affiche-ocre",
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
		photo_payee_le: null,
		photo_posee_le: null,
		photo_modele: "",
		contact: "",
		limite_reponse: "",
		inscription_libre: 0,
		indicatif: "237",
		message_envoi: MESSAGE_ENVOI,
		programme: "[]",
		publie: 0,
		modifie_le: 0,
		cherche: "",
		...champs,
	};
}
