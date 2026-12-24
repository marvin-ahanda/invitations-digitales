import { CHASSES, LETTRES } from "./chasses.ts";

/** « montserrat-700 » : la famille, puis la graisse quand la police en a plusieurs. */
export type Police = keyof typeof CHASSES;

const rang = new Map(Array.from(LETTRES, (l, i) => [l, i]));
const tables = new Map<Police, Array<number>>();
function table(police: Police): Array<number> {
	const t = tables.get(police) ?? CHASSES[police].split(" ").map(Number);
	tables.set(police, t);
	return t;
}

/** Largeur d'un texte, en unités du carton. */
export function mesure(texte: string, police: Police, corps: number, espace = 0): number {
	const t = table(police);
	let l = 0,
		n = 0;
	for (const lettre of texte) {
		l += t[rang.get(lettre) ?? -1] || 620;
		n++;
	}
	return (l * corps) / 1000 + espace * Math.max(n - 1, 0);
}

function remplir(mots: Array<string>, large: (s: string) => number, max: number): Array<string> {
	const lignes: Array<string> = [];
	for (const mot of mots) {
		const essai = lignes.length ? `${lignes.at(-1)} ${mot}` : mot;
		if (lignes.length && large(essai) <= max) {
			lignes[lignes.length - 1] = essai;
		} else {
			lignes.push(mot);
		}
	}
	return lignes;
}

/** Coupe un texte en lignes de longueurs voisines. */
export function couper(
	texte: string,
	police: Police,
	corps: number,
	max: number,
	espace = 0,
): Array<string> {
	const mots = texte.split(/[ \n\t]+/).filter(Boolean),
		large = (s: string) => mesure(s, police, corps, espace);
	const lignes = remplir(mots, large, max);
	if (lignes.length < 2) {
		return lignes;
	}
	let bas = max / 2,
		haut = max,
		mieux = lignes;
	for (let i = 0; i < 7; i++) {
		const milieu = (bas + haut) / 2,
			essai = remplir(mots, large, milieu);
		if (essai.length === lignes.length && essai.every((l) => large(l) <= max)) {
			mieux = essai;
			haut = milieu;
		} else {
			bas = milieu;
		}
	}
	return mieux;
}

/** Réduit le corps, au besoin, pour tenir dans la largeur et le nombre de lignes donnés. */
export function ajuster(
	texte: string,
	police: Police,
	corps: number,
	max: number,
	lignesMax = 1,
	espace = 0,
): { corps: number; lignes: Array<string> } {
	for (let c = corps; ; c *= 0.95) {
		const lignes = couper(texte, police, c, max, espace);
		if (
			c < corps * 0.3 ||
			(lignes.length <= lignesMax && lignes.every((l) => mesure(l, police, c, espace) <= max))
		) {
			return { corps: Math.round(c * 10) / 10, lignes };
		}
	}
}
