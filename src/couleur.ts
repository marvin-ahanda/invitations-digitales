/** Calculs sur les couleurs « #rrggbb ». */
const lire = (couleur: string) =>
	[1, 3, 5].map((i) => Number.parseInt(couleur.slice(i, i + 2), 16));

/** Mélange a vers b. part : 0 garde a, 1 donne b. */
export function melanger(a: string, b: string, part: number): string {
	const vers = lire(b);
	return `#${lire(a)
		.map((c, i) =>
			Math.round(c + (vers[i] - c) * part)
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;
}
/** Clarté perçue, de 0 (noir) à 1 (blanc). */
export function clarte(couleur: string): number {
	const [r, v, b] = lire(couleur).map((c) => {
		const x = c / 255;
		return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
	});
	return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}
/** De 1 à 21 : ce qui sépare un texte de son fond. */
export function contraste(a: string, b: string): number {
	const [x, y] = [clarte(a), clarte(b)];
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}
export const NOIR = "#000000",
	BLANC = "#ffffff";
/** La même couleur, éclaircie ou foncée juste assez pour se lire sur ce fond. */
export function lisible(couleur: string, fond: string, min: number): string {
	const vers = contraste(BLANC, fond) > contraste(NOIR, fond) ? BLANC : NOIR;
	for (let part = 0; part < 1; part += 0.08) {
		const essai = melanger(couleur, vers, part);
		if (contraste(essai, fond) >= min) {
			return essai;
		}
	}
	return vers;
}
