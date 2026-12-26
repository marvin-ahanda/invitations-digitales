/** Les écritures d'un carton : le titre, et le texte qui l'accompagne. */
import type { Police } from "./affiches/texte.ts";

/** Les largeurs viennent des polices elles-mêmes. */
export interface Ecriture {
	nom: string;
	police: Police;
	corps: string;
	/** Largeur moyenne d'une lettre du titre, en em, avec un peu de marge. */
	chasse: number;
	interligne: number;
	sigle: number;
	/** Une écriture liée ne s'écrit pas tout en capitales. */
	liee?: boolean;
	/** Celle-ci est dessinée pour les capitales : les titres s'y mettent. */
	capitales?: boolean;
}
export const ECRITURES: Record<string, Ecriture> = {
	calligraphie: {
		nom: "Calligraphie",
		police: "great-vibes",
		corps: "jost",
		chasse: 0.44,
		interligne: 1.05,
		sigle: 30,
		liee: true,
	},
	plume: {
		nom: "Plume",
		police: "pinyon-script",
		corps: "eb-garamond",
		chasse: 0.42,
		interligne: 1.08,
		sigle: 38,
		liee: true,
	},
	signature: {
		nom: "Signature",
		police: "allison",
		corps: "figtree",
		chasse: 0.33,
		interligne: 0.95,
		sigle: 46,
		liee: true,
	},
	pinceau: {
		nom: "Pinceau",
		police: "kaushan",
		corps: "montserrat",
		chasse: 0.46,
		interligne: 1.14,
		sigle: 37,
		liee: true,
	},
	manuscrite: {
		nom: "Écrite à la main",
		police: "patrick-hand",
		corps: "patrick-hand",
		chasse: 0.43,
		interligne: 1.08,
		sigle: 42,
	},
	classique: {
		nom: "Classique",
		police: "gilda-display",
		corps: "eb-garamond",
		chasse: 0.53,
		interligne: 1.1,
		sigle: 34,
	},
	antique: {
		nom: "Antique",
		police: "cinzel",
		corps: "eb-garamond",
		chasse: 0.66,
		interligne: 1.14,
		sigle: 33,
	},
	elegante: {
		nom: "Élégante",
		police: "marcellus",
		corps: "jost",
		chasse: 0.56,
		interligne: 1.12,
		sigle: 36,
	},
	artdeco: {
		nom: "Art déco",
		police: "amarante",
		corps: "figtree",
		chasse: 0.49,
		interligne: 1.1,
		sigle: 40,
	},
	affirmee: {
		nom: "Affirmée",
		police: "yeseva-one",
		corps: "jost",
		chasse: 0.57,
		interligne: 1.1,
		sigle: 37,
	},
	moderne: {
		nom: "Moderne",
		police: "lexend",
		corps: "figtree",
		chasse: 0.66,
		interligne: 1.08,
		sigle: 34,
	},
	epuree: {
		nom: "Épurée",
		police: "outfit-400",
		corps: "outfit",
		chasse: 0.54,
		interligne: 1.1,
		sigle: 36,
	},
	affiche: {
		nom: "Affiche",
		police: "bebas-neue",
		corps: "montserrat",
		chasse: 0.42,
		interligne: 1,
		sigle: 46,
		capitales: true,
	},
	retro: {
		nom: "Rétro",
		police: "shrikhand",
		corps: "jost",
		chasse: 0.62,
		interligne: 1.08,
		sigle: 33,
	},
	festive: {
		nom: "Festive",
		police: "bowlby-one",
		corps: "jost",
		chasse: 0.72,
		interligne: 1.08,
		sigle: 32,
	},
	ronde: {
		nom: "Ronde",
		police: "fredoka",
		corps: "figtree",
		chasse: 0.55,
		interligne: 1.04,
		sigle: 38,
	},
	geante: {
		nom: "Géante",
		police: "league-gothic",
		corps: "figtree",
		chasse: 0.35,
		interligne: 1,
		sigle: 52,
		capitales: true,
	},
	impact: {
		nom: "Impact",
		police: "anton",
		corps: "figtree",
		chasse: 0.46,
		interligne: 1.12,
		sigle: 44,
		capitales: true,
	},
	couture: {
		nom: "Couture",
		police: "playfair-display",
		corps: "figtree",
		chasse: 0.56,
		interligne: 1.06,
		sigle: 34,
	},
	fine: {
		nom: "Toute fine",
		police: "italiana",
		corps: "eb-garamond",
		chasse: 0.52,
		interligne: 1.08,
		sigle: 36,
	},
};

/** « outfit-400 » : la famille, puis la graisse. */
const famille = (p: Police) => /^(.+?)(?:-(\d+))?$/.exec(p)!;
/** Ce que retiennent d'une écriture la page web et l'ouverture. */
export function habitDe(cle: string) {
	const { police, corps, chasse, sigle, interligne, capitales } = ECRITURES[cle],
		[, nom, graisse] = famille(police);
	return {
		police: nom,
		corps,
		chasse,
		sigle,
		interligne,
		graisse: Number(graisse) || 400,
		...(capitales ? { capitales } : null),
	};
}
/** L'écriture des textes, telle que la mesurent les dessins. */
const CORPS: Record<string, Police> = {
	jost: "jost-400",
	figtree: "figtree-400",
	"eb-garamond": "eb-garamond-500",
	montserrat: "montserrat-500",
	outfit: "outfit-400",
	"patrick-hand": "patrick-hand",
};
export const corpsDe = (cle: string): Police => CORPS[ECRITURES[cle].corps];
