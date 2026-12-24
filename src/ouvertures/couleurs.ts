/** Couleurs d'une scène, mélangées ici et non par color-mix(), que les téléphones de 2022 ne connaissent pas. */
import { lireModele, MODELES } from "../themes.ts";

const lire = (couleur: string) =>
	[1, 3, 5].map((i) => Number.parseInt(couleur.slice(i, i + 2), 16));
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

const NOIR = "#000000",
	BLANC = "#ffffff",
	BRONZE = "#5a3010";

function couleurs(modele: string): string {
	const { theme: t, variante: v } = lireModele(modele);
	return Object.entries({
		fond: v.fond,
		"fond-clair": melanger(v.fond, BLANC, 0.11),
		"fond-sombre": melanger(v.fond, v.ombre, 0.3),
		sol: melanger(v.fond, NOIR, 0.16),
		pierre: melanger(v.fond, v.encre, 0.16),
		encre: v.encre,
		accent: v.accent,
		"sur-accent": v.surAccent,
		velours: v.velours,
		clair: melanger(v.velours, BLANC, 0.15),
		sombre: melanger(v.velours, NOIR, 0.32),
		nuit: melanger(v.velours, NOIR, 0.6),
		nuage: melanger(BLANC, v.velours, 0.09),
		"nuage-ombre": melanger(BLANC, v.velours, 0.38),
		metal: v.metal,
		"metal-clair": melanger(v.metal, BLANC, 0.58),
		"metal-mat": melanger(v.metal, BRONZE, 0.15),
		"metal-sombre": melanger(v.metal, BRONZE, 0.36),
		"metal-nuit": melanger(v.metal, "#2a1408", 0.7),
		titre: `'${t.police}'`,
		corps: `'${t.corps}'`,
		graisse: String(t.graisse ?? 400),
	})
		.map(([nom, valeur]) => `--${nom}:${valeur}`)
		.join(";");
}
const COULEURS = new Map(MODELES.map((m) => [m, couleurs(m)]));
export const couleursScene = (modele: string) => COULEURS.get(modele) ?? COULEURS.get(MODELES[0])!;
