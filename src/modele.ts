/** Types des lignes de la base, règles métier et mise en forme. */
export interface Utilisateur {
	id: number;
	email: string;
	prenom: string;
	formule: string;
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
	modele: string;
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
	tenue: string;
	contact: string;
	limite_reponse: string;
	inscription_libre: number;
	indicatif: string;
	message_envoi: string;
	programme: string;
	publie: number;
	photo_version: string;
	modifie_le: number;
}

export interface Invite {
	id: number;
	evenement_id: number;
	jeton: string;
	nom: string;
	telephone: string;
	places: number;
	numero_table: string;
	reponse: "attente" | "oui" | "non";
	presents: number;
	message: string;
	arrives: number;
	envoye_le: number | null;
	vu_le: number | null;
	repondu_le: number | null;
	arrive_le: number | null;
}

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

export const TYPES: Record<string, { nom: string; phrase: string }> = {
	mariage: {
		nom: "Mariage",
		phrase: "ont la joie de vous convier à la célébration de leur mariage",
	},
	dot: {
		nom: "Dot, mariage coutumier",
		phrase: "vous invitent à partager la cérémonie de leur mariage coutumier",
	},
	anniversaire: { nom: "Anniversaire", phrase: "vous invite à fêter son anniversaire" },
	bapteme: {
		nom: "Baptême",
		phrase: "Nous serions heureux de vous compter parmi nous pour ce baptême",
	},
	naissance: { nom: "Naissance", phrase: "Venez fêter avec nous l'arrivée de notre bébé" },
	diplome: { nom: "Remise de diplôme", phrase: "vous invite à célébrer la remise de son diplôme" },
	soiree: { nom: "Soirée, gala", phrase: "Une soirée à vivre ensemble" },
	professionnel: {
		nom: "Événement professionnel",
		phrase: "Nous avons le plaisir de vous convier à cet événement",
	},
	hommage: {
		nom: "Hommage, obsèques",
		phrase: "La famille vous invite à vous joindre à elle pour cet hommage",
	},
	autre: { nom: "Autre", phrase: "Nous serions heureux de vous compter parmi nous" },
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

/** Date du jour (AAAA-MM-JJ) dans un fuseau, décalée de quelques jours. */
export function jour(decalage = 0, fuseau = "Africa/Douala"): string {
	return new Intl.DateTimeFormat("en-CA", {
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
			new Intl.DateTimeFormat("en-US", {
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

export function dateLongue(date: string): string {
	const s = new Intl.DateTimeFormat("fr-FR", {
		timeZone: "UTC",
		weekday: "long",
		day: "numeric",
		month: "long",
		year: "numeric",
	}).format(Date.parse(`${date}T12:00Z`));
	return s.replace(/ 1 /, " 1er ");
}

export function heureLongue(heure: string): string {
	const [h, m] = heure.split(":") as [string, string];
	return m === "00" ? `${Number(h)} h` : `${Number(h)} h ${m}`;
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

/** Événement fictif, pour les exemples et l'aperçu. */
export function exemple(champs: Partial<Evenement>): Evenement {
	return {
		id: 0,
		utilisateur_id: 0,
		code: "",
		type: "mariage",
		modele: "hibiscus-foret",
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
		contact: "",
		limite_reponse: "",
		inscription_libre: 0,
		indicatif: "237",
		message_envoi: MESSAGE_ENVOI,
		programme: "[]",
		publie: 0,
		photo_version: "",
		modifie_le: 0,
		...champs,
	};
}
