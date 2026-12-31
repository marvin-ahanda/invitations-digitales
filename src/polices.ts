/** Les polices que le client choisit, information par information. Toutes sont libres : public/polices/LICENCES.txt. */
import type { Police } from "./affiches/texte.ts";

const dire = (liste: string): Array<[Police, string]> =>
	liste
		.trim()
		.split(/\s*,\s*/)
		.map((x) => {
			const [cle, ...nom] = x.split(" ");
			return [cle as Police, nom.join(" ")];
		});
export const FAMILLES: Array<{ cle: string; nom: string; polices: Array<[Police, string]> }> = [
	{
		cle: "calligraphie",
		nom: "Calligraphies",
		polices: dire(
			`great-vibes Great Vibes, alex-brush Alex Brush, pinyon-script Pinyon Script, parisienne Parisienne, italianno Italianno,
			allison Allison, tangerine Tangerine, petit-formal-script Petit Formal, rouge-script Rouge Script, style-script Style Script,
			monsieur-la-doulaise Monsieur La Doulaise, ballet Ballet, imperial-script Imperial Script, luxurious-script Luxurious Script,
			ephesis Ephesis, carattere Carattere, birthstone Birthstone, mea-culpa Mea Culpa, corinthia Corinthia,
			herr-von-muellerhoff Herr Von Muellerhoff, mrs-saint-delafield Mrs Saint Delafield, mr-de-haviland Mr De Haviland,
			bilbo-swash-caps Bilbo Swash, niconne Niconne, arizonia Arizonia, euphoria-script Euphoria, lovers-quarrel Lovers Quarrel,
			clicker-script Clicker Script, windsong WindSong, whisper Whisper, fondamento Fondamento, quintessential Quintessential`,
		),
	},
	{
		cle: "main",
		nom: "Écrites à la main",
		polices: dire(
			`dancing-script-600 Dancing Script, sacramento Sacramento, satisfy Satisfy, cookie Cookie, kaushan Kaushan, courgette Courgette,
			pacifico Pacifico, lobster Lobster, yellowtail Yellowtail, damion Damion, mr-dafoe Mr Dafoe, grand-hotel Grand Hotel,
			playball Playball, leckerli-one Leckerli One, la-belle-aurore La Belle Aurore, homemade-apple Homemade Apple,
			nothing-you-could-do Nothing You Could Do, oooh-baby Oooh Baby, square-peg Square Peg, water-brush Water Brush,
			caveat-600 Caveat, shadows-into-light Shadows Into Light, indie-flower Indie Flower, patrick-hand Patrick Hand,
			caveat-brush Caveat Brush`,
		),
	},
	{
		cle: "elegante",
		nom: "Élégantes",
		polices: dire(
			`playfair-display Playfair Display, cormorant-garamond-500 Cormorant Garamond, cinzel Cinzel, cinzel-decorative Cinzel Decorative,
			bodoni-moda Bodoni Moda, dm-serif-display DM Serif Display, abril-fatface Abril Fatface, gilda-display Gilda Display,
			marcellus Marcellus, italiana Italiana, forum Forum, bellefair Bellefair, prata Prata, instrument-serif Instrument Serif,
			libre-caslon-display Libre Caslon, cormorant-upright Cormorant Upright, playfair-display-sc Playfair Capitales, gloock Gloock,
			yeseva-one Yeseva One, fraunces Fraunces, lora Lora, eb-garamond-500 EB Garamond, libre-baskerville Libre Baskerville,
			elsie-900 Elsie, amarante Amarante, federo Federo, rokkitt Rokkitt`,
		),
	},
	{
		cle: "moderne",
		nom: "Modernes",
		polices: dire(
			`montserrat-500 Montserrat, montserrat-700 Montserrat gras, poppins-500 Poppins, raleway Raleway, lato Lato, jost-400 Jost, outfit-500 Outfit,
			quicksand Quicksand, josefin-sans Josefin Sans, tenor-sans Tenor Sans, urbanist Urbanist, dm-sans DM Sans, nunito Nunito,
			figtree-600 Figtree, manrope Manrope, open-sans Open Sans, source-sans Source Sans, ubuntu-700 Ubuntu gras, comfortaa Comfortaa,
			poiret-one Poiret One, gruppo Gruppo, syncopate Syncopate, michroma Michroma, oswald-500 Oswald`,
		),
	},
	{
		cle: "titre",
		nom: "Grands titres",
		polices: dire(
			`anton Anton, bebas-neue Bebas Neue, league-gothic League Gothic, antonio-700 Antonio, archivo-black Archivo Black, fjalla-one Fjalla One,
			six-caps Six Caps, rozha-one Rozha One, bowlby-one Bowlby One, alfa-slab-one Alfa Slab One, ultra Ultra, shrikhand Shrikhand,
			titan-one Titan One, chango Chango, lexend Lexend, unbounded-800 Unbounded, krona-one Krona One, passion-one Passion One,
			fredoka Fredoka, luckiest-guy Luckiest Guy, bangers Bangers, righteous Righteous, limelight Limelight, monoton Monoton,
			bungee Bungee, orbitron Orbitron, audiowide Audiowide`,
		),
	},
];
const NOMS = new Map(FAMILLES.flatMap((f) => f.polices));
export const nomPolice = (p: string) => NOMS.get(p as Police) ?? "";
/** Ces écritures lient leurs lettres : tout en capitales, elles ne se lisent plus. */
const LIEES = new Set<Police>(
	FAMILLES.slice(0, 2)
		.flatMap((f) => f.polices.map(([p]) => p))
		.filter((p) => !["fondamento", "patrick-hand", "caveat-brush"].includes(p)),
);
export const estLiee = (p: Police) => LIEES.has(p);

/** Les informations d'un carton, dans l'ordre où elles se lisent. */
export const INFORMATIONS: Record<string, string> = {
	titre: "Grand titre",
	nom: "Noms",
	age: "Âge",
	mots: "Petits mots de la première page",
	qui: "Qui invite",
	phrase: "Phrase d'invitation",
	date: "Date",
	heure: "Heure",
	lieu: "Lieu",
	mot: "Mot aux invités",
	programme: "Programme",
	tenue: "Thème",
	contact: "Contact",
	temoignages: "Témoignages",
	rubriques: "Titres des rubriques",
};
/** « font-family: … » pour un texte de la page, ou rien s'il garde la police du carton. */
export function stylePolice(polices: Record<string, Police>, info: string): string | undefined {
	const p = polices[info];
	if (!p) {
		return undefined;
	}
	const [, famille, graisse] = /^(.+?)(?:-(\d+))?$/.exec(p)!;
	return `font-family:'${famille}';font-weight:${graisse ?? 400}${estLiee(p) ? ";text-transform:none;letter-spacing:0;font-variant:normal" : ""}`;
}
/** Une des polices proposées, et rien d'autre. */
export const estPolice = (x: unknown): x is Police => typeof x === "string" && nomPolice(x) !== "";
