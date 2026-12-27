/** Les créations exclusives : ce qu'on propose, ce qu'on demande au client, et les étapes jusqu'à la livraison. */
import { env } from "cloudflare:workers";
import { fcfa } from "../forfaits.ts";

export type Genre = "musique" | "video";
export type Offre = Genre | "pack";
export const GENRES: Array<Genre> = ["musique", "video"];
export const OFFRES: Record<
	Offre,
	{
		nom: string;
		/** « Votre musique personnalisée est prête. » */
		votre: string;
		ma: string;
		accroche: string;
		texte: string;
		points: Array<string>;
		bouton: string;
		envoyer: string;
		genres: Array<Genre>;
	}
> = {
	musique: {
		nom: "Musique personnalisée",
		votre: "votre musique personnalisée",
		ma: "ma musique personnalisée",
		accroche: "Votre histoire mérite sa propre mélodie.",
		texte:
			"Une mélodie imaginée spécialement pour votre événement, vos émotions et votre histoire. Des paroles personnalisées, des arrangements musicaux et un univers sonore conçu pour rendre votre célébration inoubliable.",
		points: [
			"Composition musicale originale",
			"Personnalisation des paroles",
			"Choix de l'univers musical",
			"Instrumental ou interprétation vocale",
			"Arrangements et production musicale",
			"Durée adaptée au projet",
		],
		bouton: "Créer ma musique personnalisée",
		envoyer: "Envoyer ma demande de musique",
		genres: ["musique"],
	},
	video: {
		nom: "Invitation vidéo personnalisée",
		votre: "votre invitation vidéo",
		ma: "mon invitation vidéo",
		accroche: "Votre événement mérite une entrée en scène exceptionnelle.",
		texte:
			"Bien plus qu'une invitation, une véritable création audiovisuelle conçue pour raconter votre histoire, captiver vos invités et transmettre toute l'émotion de votre événement.",
		points: [
			"Motion design personnalisé",
			"Animations élégantes et transitions cinématographiques",
			"Intégration et montage de photos et vidéos",
			"Typographies et effets visuels personnalisés",
			"Musique et synchronisation audiovisuelle",
			"Voix off et sous-titres en option",
			"Plusieurs formats de diffusion",
		],
		bouton: "Créer mon invitation vidéo",
		envoyer: "Envoyer ma demande de création vidéo",
		genres: ["video"],
	},
	pack: {
		nom: "Pack Immersion",
		votre: "votre Pack Immersion",
		ma: "mon Pack Immersion",
		accroche: "La musique et l'image, imaginées ensemble.",
		texte:
			"Votre musique personnalisée et votre invitation vidéo dans une seule commande. Vous décrivez votre événement une fois, et chaque création suit son propre chemin.",
		points: [
			"Une musique personnalisée",
			"Une invitation vidéo",
			"Un seul devis, un seul paiement",
			"Deux créations suivies séparément",
		],
		bouton: "Commander le Pack Immersion",
		envoyer: "Envoyer ma demande de Pack Immersion",
		genres: ["musique", "video"],
	},
};
export const TOUTES_OFFRES = Object.keys(OFFRES) as Array<Offre>;
export const estOffre = (x: string | undefined): x is Offre =>
	x !== undefined && Object.hasOwn(OFFRES, x);
/** Dite partout où un prix de départ s'affiche. */
export const SUR_DEVIS =
	"Le prix final dépend de la durée, du niveau de personnalisation, de la complexité artistique et des options choisies. Chaque projet fait l'objet d'un devis personnalisé avant sa production.";
export const EVALUATION =
	"Votre projet nécessite une évaluation artistique personnalisée. Vous recevrez un devis adapté à vos exigences avant le début de la production.";
export const minuscule = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
export const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

// ---------- Ce que règle l'administration ----------

export type Vente = Record<Offre, { prix: number; actif: boolean }>;
const DEPART: Vente = {
	musique: { prix: 2000, actif: true },
	video: { prix: 4000, actif: true },
	pack: { prix: 5000, actif: true },
};
const CLE = "creations";
export const requeteVente = () =>
	env.DB.prepare("SELECT valeur FROM reglages WHERE cle = ?").bind(CLE);
export function vente(valeur: string | null | undefined): Vente {
	const lues = JSON.parse(valeur || "{}") as Partial<Vente>;
	return Object.fromEntries(
		TOUTES_OFFRES.map((o) => [o, { ...DEPART[o], ...lues[o] }]),
	) as unknown as Vente;
}
export const lireVente = async () => vente(await requeteVente().first<string>("valeur"));
/** Une offre se commande si elle est ouverte ; le pack, si ses deux moitiés le sont aussi. */
export const ouverte = (v: Vente, o: Offre) =>
	v[o].actif && (o !== "pack" || (v.musique.actif && v.video.actif));
export async function ecrireVente(v: Vente): Promise<Record<string, string>> {
	const erreurs = Object.fromEntries(
		TOUTES_OFFRES.filter(
			(o) => !Number.isInteger(v[o].prix) || v[o].prix < 1 || v[o].prix > MAX_PRIX,
		).map((o) => [`${o}_prix`, "Indiquez un prix en francs, sans centimes."]),
	);
	if (!Object.keys(erreurs).length) {
		await env.DB.prepare("INSERT OR REPLACE INTO reglages VALUES (?, ?)")
			.bind(CLE, JSON.stringify(v))
			.run();
	}
	return erreurs;
}
export const MAX_PRIX = 100_000_000;
export const aPartirDe = (n: number) => `À partir de ${fcfa(n)}`;

// ---------- Ce qu'on demande au client ----------

/** Une réponse possible : son nom, puis ce qui l'explique. « exigeant » : le devis demandera une étude. */
export interface Choix {
	nom: string;
	detail?: string;
	exigeant?: true;
}
export interface Question {
	nom: string;
	choix?: Record<string, Choix>;
	/** Plusieurs réponses permises. */
	plusieurs?: true;
	/** Un nombre, de zéro à ce maximum. */
	jusqua?: number;
	/** Texte libre : nombre de lignes du champ. */
	lignes?: number;
	aide?: string;
	exemple?: string;
	requis?: true;
	/** Les réponses sont montrées en images. */
	images?: true;
}
export const MAX_TEXTE = 1500;
const AUTRE: Choix = { nom: "Autre" };

export const TYPES: Record<Offre, Record<string, string>> = {
	musique: {
		mariage: "Mariage",
		dot: "Dot",
		fiancailles: "Fiançailles",
		anniversaire: "Anniversaire",
		naissance: "Naissance",
		bapteme: "Baptême",
		hommage: "Hommage",
		deuil: "Deuil",
		professionnel: "Événement professionnel",
		autre: "Autre",
	},
	video: {
		mariage: "Mariage",
		dot: "Dot",
		fiancailles: "Fiançailles",
		anniversaire: "Anniversaire",
		naissance: "Naissance",
		bapteme: "Baptême",
		deuil: "Deuil",
		hommage: "Hommage",
		retraite: "Retraite",
		inauguration: "Inauguration",
		soutenance: "Soutenance",
		professionnel: "Événement d'entreprise",
		autre: "Autre",
	},
	pack: {},
};
TYPES.pack = TYPES.video;

/** Les étapes propres à chaque prestation, entre l'événement et les coordonnées. */
export const ETAPES_BRIEF: Record<
	Genre,
	Array<{ titre: string; texte: string; questions: Record<string, Question> }>
> = {
	musique: [
		{
			titre: "Votre musique",
			texte: "Ce que vous aimeriez entendre. Rien n'est figé : nous en reparlons avec vous.",
			questions: {
				duree: {
					nom: "Durée",
					requis: true,
					choix: {
						s30: { nom: "30 secondes" },
						m1: { nom: "1 minute" },
						m2: { nom: "2 minutes", exigeant: true },
						plus: { nom: "Plus de 2 minutes", exigeant: true },
					},
				},
				univers: {
					nom: "Univers musical",
					requis: true,
					choix: {
						afrobeat: { nom: "Afrobeat" },
						gospel: { nom: "Gospel" },
						rumba: { nom: "Rumba" },
						makossa: { nom: "Makossa" },
						acoustique: { nom: "Acoustique" },
						traditionnelle: { nom: "Musique traditionnelle" },
						fusion: { nom: "Fusion de plusieurs styles", exigeant: true },
						autre: AUTRE,
					},
				},
				ambiance: {
					nom: "Ambiance",
					requis: true,
					choix: {
						romantique: { nom: "Romantique et douce" },
						festive: { nom: "Festive et dansante" },
						emouvante: { nom: "Émouvante et sentimentale" },
						energique: { nom: "Moderne et énergique" },
						traditionnelle: { nom: "Traditionnelle" },
						solennelle: { nom: "Solennelle et sobre" },
						autre: AUTRE,
					},
				},
				paroles: {
					nom: "Paroles",
					requis: true,
					choix: {
						simples: { nom: "Simples", detail: "Prénoms, noms et courts messages" },
						personnalisees: {
							nom: "Entièrement personnalisées",
							detail: "Écrites à partir de votre histoire",
							exigeant: true,
						},
					},
				},
				production: {
					nom: "Production",
					requis: true,
					choix: {
						instrumental: { nom: "Instrumental", detail: "La musique seule" },
						vocal: { nom: "Avec interprétation vocale", detail: "Une voix chante vos paroles" },
						avancee: {
							nom: "Production avancée",
							detail: "Arrangements travaillés et chœurs",
							exigeant: true,
						},
					},
				},
			},
		},
		{
			titre: "Votre histoire",
			texte:
				"Plus vous en dites, plus la musique vous ressemble. Un message vocal sur WhatsApp convient aussi.",
			questions: {
				prenoms: {
					nom: "Prénoms et noms à intégrer",
					requis: true,
					lignes: 2,
					exemple: "Ornella et Hervé, maman Rose",
				},
				message: {
					nom: "Le message principal à transmettre",
					requis: true,
					lignes: 3,
					exemple: "Dix ans d'amour, et ce n'est qu'un début.",
				},
				histoire: {
					nom: "L'histoire ou les informations importantes",
					lignes: 5,
					exemple: "Notre rencontre à Kribi, la demande au bord de l'eau…",
				},
				expressions: { nom: "Expressions qui doivent absolument y être", lignes: 2 },
				instructions: {
					nom: "Instructions artistiques",
					lignes: 3,
					exemple: "Une voix de femme, un refrain en ewondo, pas trop rapide.",
				},
				references: {
					nom: "Musiques qui vous inspirent",
					lignes: 2,
					aide: "Facultatif : un titre, un artiste ou un lien.",
				},
			},
		},
	],
	video: [
		{
			titre: "Votre vidéo",
			texte: "La durée, le style et le niveau d'animation que vous imaginez.",
			questions: {
				duree: {
					nom: "Durée",
					requis: true,
					choix: {
						s15: { nom: "15 secondes" },
						s30: { nom: "30 secondes" },
						s45: { nom: "45 secondes" },
						m1: { nom: "1 minute", exigeant: true },
						plus: { nom: "Plus d'une minute", exigeant: true },
					},
				},
				style: {
					nom: "Style visuel",
					requis: true,
					images: true,
					choix: {
						cinematique: { nom: "Cinématique et luxueux" },
						romantique: { nom: "Élégant et romantique" },
						afrochic: { nom: "Afro-chic et traditionnel" },
						minimaliste: { nom: "Minimaliste et moderne" },
						festif: { nom: "Festif et dynamique" },
						royal: { nom: "Royal et sophistiqué" },
						artistique: { nom: "Artistique et créatif" },
						sobre: { nom: "Sobre et solennel" },
						autre: AUTRE,
					},
				},
				motion: {
					nom: "Motion design",
					requis: true,
					choix: {
						classique: {
							nom: "Animation classique",
							detail: "Textes animés, transitions simples, effets légers",
						},
						elabore: {
							nom: "Motion design élaboré",
							detail:
								"Animations graphiques personnalisées, compositions visuelles, transitions travaillées",
							exigeant: true,
						},
						cinema: {
							nom: "Réalisation cinématographique",
							detail:
								"Effets avancés, animations complexes, mise en scène, synchronisation, transitions sophistiquées",
							exigeant: true,
						},
					},
				},
			},
		},
		{
			titre: "Votre univers",
			texte: "Ce que nous devons mettre en images.",
			questions: {
				photos: { nom: "Photos à intégrer", jusqua: 200 },
				clips: { nom: "Vidéos à intégrer", jusqua: 50 },
				logo: {
					nom: "Avez-vous un logo ?",
					choix: { oui: { nom: "Oui" }, non: { nom: "Non" } },
				},
				identite: {
					nom: "Personnalisation complète de l'identité visuelle",
					choix: {
						non: { nom: "Non, le style choisi me convient" },
						oui: { nom: "Oui, une identité créée pour l'événement", exigeant: true },
					},
				},
				elements: {
					nom: "Éléments graphiques à prévoir",
					lignes: 2,
					exemple: "Un monogramme A & S, un motif ndop, des fleurs séchées.",
				},
				palette: { nom: "Couleurs souhaitées", lignes: 1, exemple: "Vert émeraude, or et ivoire" },
				references: {
					nom: "Références visuelles",
					lignes: 2,
					aide: "Facultatif : des liens vers des vidéos que vous aimez.",
				},
				vision: {
					nom: "Racontez-nous la vidéo dont vous rêvez",
					requis: true,
					lignes: 5,
					exemple:
						"Elle commence sur la mer au lever du jour, puis nos prénoms apparaissent en lettres d'or…",
				},
			},
		},
		{
			titre: "Formats et options",
			texte: "Chaque option peut faire varier le devis. Cochez seulement ce qui vous sert.",
			questions: {
				formats: {
					nom: "Formats",
					requis: true,
					plusieurs: true,
					aide: "Choisissez-en plusieurs si la vidéo doit aussi passer sur grand écran.",
					choix: {
						vertical: { nom: "Vertical 9:16", detail: "WhatsApp, statuts, TikTok" },
						horizontal: { nom: "Horizontal 16:9", detail: "Télévision, projecteur, YouTube" },
						carre: { nom: "Carré 1:1", detail: "Publications Facebook et Instagram" },
					},
				},
				options: {
					nom: "Options",
					plusieurs: true,
					choix: {
						musique_fond: { nom: "Musique de fond" },
						musique: {
							nom: "Musique personnalisée pour la vidéo",
							detail: "Composée pour vous, avec le Pack Immersion",
							exigeant: true,
						},
						voix_off: { nom: "Voix off", exigeant: true },
						sous_titres: { nom: "Sous-titres" },
						francais: { nom: "Version française" },
						anglais: { nom: "Version anglaise" },
						express: { nom: "Livraison express", exigeant: true },
					},
				},
				langues: { nom: "Autres langues", lignes: 1, exemple: "Ghomala', bassa, pidgin" },
			},
		},
	],
};
export const questionsDe = (g: Genre): Record<string, Question> =>
	Object.assign({}, ...ETAPES_BRIEF[g].map((x) => x.questions)) as Record<string, Question>;

/** Une réponse : une clé de choix, plusieurs, un nombre ou un texte. « univers_autre » accompagne le choix « autre ». */
export type Brief = Record<string, string | Array<string> | number>;
/** Ce que le client a demandé, question par question, sans les réponses vides. */
export function resume(genre: Genre, b: Brief): Array<[nom: string, valeur: string]> {
	return Object.entries(questionsDe(genre)).flatMap(([cle, q]) => {
		const v = b[cle],
			libre = b[`${cle}_autre`],
			dire = (x: string) =>
				x === "autre" && libre ? `Autre : ${String(libre)}` : (q.choix?.[x]?.nom ?? x),
			dit = Array.isArray(v)
				? v.map(dire).join(", ")
				: typeof v === "number"
					? v
						? String(v)
						: ""
					: v
						? dire(v)
						: "";
		return dit ? [[q.nom, dit] as [string, string]] : [];
	});
}
/** Combien de choix demandent une vraie étude. Plus de dix images en est un. */
export function exigences(genre: Genre, b: Brief): number {
	const choisis = Object.entries(questionsDe(genre)).flatMap(([cle, q]) => {
		const v = b[cle];
		return (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).filter(
			(x) => q.choix?.[x]?.exigeant,
		);
	});
	return (
		choisis.length +
		(Array.isArray(b["formats"]) && b["formats"].length > 1 ? 1 : 0) +
		(Number(b["photos"] ?? 0) + Number(b["clips"] ?? 0) > 10 ? 1 : 0)
	);
}
export const COMPLEXITES = { simple: "Simple", moyenne: "Moyenne", elevee: "Élevée" };
export const complexiteDe = (n: number): keyof typeof COMPLEXITES =>
	n > 3 ? "elevee" : n > 0 ? "moyenne" : "simple";
/** Des photos, des vidéos ou un logo à envoyer sur WhatsApp ? */
export const avecFichiers = (b: Brief) =>
	Number(b["photos"] ?? 0) + Number(b["clips"] ?? 0) > 0 || b["logo"] === "oui";
export const FORMATS_ACCEPTES =
	"Photos en JPEG ou PNG, vidéos en MP4 ou MOV, logo en PNG. Envoyez-les en « Document » : WhatsApp garde alors leur qualité.";

// ---------- Où en est une création ----------

export const ETAPES = {
	new_request: "Demande reçue",
	under_review: "À l'étude",
	quote_sent: "Devis envoyé",
	quote_accepted: "Devis accepté",
	payment_pending: "Paiement en attente",
	paid: "Payée, à commencer",
	awaiting_assets: "Fichiers attendus",
	assets_received: "Fichiers reçus",
	in_production: "En création",
	preview_ready: "Aperçu prêt",
	awaiting_client_approval: "Aperçu à valider",
	revision_requested: "Correction demandée",
	final_version_ready: "Version finale en préparation",
	delivered: "Livrée",
	completed: "Terminée",
	cancelled: "Annulée",
} as const;
export type Etape = keyof typeof ETAPES;
/** Avant tout accord sur un prix. */
export const AVANT_DEVIS: ReadonlyArray<Etape> = ["new_request", "under_review", "quote_sent"];
/** Rien n'est encore payé. */
export const AVANT_PAIEMENT: ReadonlyArray<Etape> = [
	...AVANT_DEVIS,
	"quote_accepted",
	"payment_pending",
];
/** Celles que l'administration pose elle-même, une fois la commande payée ou offerte. Les autres se posent toutes seules. */
export const MANUELLES: ReadonlyArray<Etape> = [
	"awaiting_assets",
	"assets_received",
	"in_production",
	"preview_ready",
	"final_version_ready",
	"completed",
];
export const FINIES: ReadonlyArray<Etape> = ["delivered", "completed", "cancelled"];
/** Les cinq moments que le client suit, et le numéro du dernier atteint. */
export const JALONS = ["Demande", "Devis", "Paiement", "Création", "Livraison"];
export const jalon = (e: Etape): number =>
	e === "cancelled"
		? 0
		: e === "new_request" || e === "under_review"
			? 1
			: e === "quote_sent"
				? 2
				: e === "quote_accepted" || e === "payment_pending"
					? 3
					: e === "delivered" || e === "completed"
						? 5
						: 4;

export const FICHIERS = {
	inutiles: "Aucun fichier attendu",
	attendus: "Fichiers à envoyer",
	annonces: "Envoyés par le client, à vérifier",
	incomplets: "Il en manque",
	recus: "Fichiers reçus",
};
export type EtatFichiers = keyof typeof FICHIERS;
export const CORRECTIONS = {
	mineure: {
		nom: "Correction mineure",
		detail: "Une faute, un prénom, une couleur, un réglage du son.",
	},
	brief: {
		nom: "Modification de la demande",
		detail: "Vous changez une idée de départ : le style, les paroles, une séquence.",
	},
	nouvelle: {
		nom: "Nouvelle production",
		detail: "Vous repartez sur autre chose. Cela demande un nouveau devis.",
	},
};
export type TypeCorrection = keyof typeof CORRECTIONS;
export const ETATS_CORRECTION = {
	demandee: "À étudier",
	acceptee: "Acceptée, en cours",
	devis: "Un devis est proposé",
	refusee: "Non retenue",
	faite: "Faite",
};
export const FORMATS_LIVRES: Record<Genre, Array<string>> = {
	musique: ["MP3", "WAV"],
	video: ["MP4 vertical 9:16", "MP4 horizontal 16:9", "MP4 carré 1:1", "MOV"],
};
