/** Couleurs d'une scène, mélangées ici et non par color-mix(), que les téléphones de 2022 ne connaissent pas. */
import { BLANC, melanger, NOIR } from "../couleur.ts";
import type { Evenement } from "../modele.ts";
import { motif } from "../premiere/motif.ts";
import { allure } from "../style.ts";
import { ANCIENS, clePremiere, imageFond, lireModele, MODELES } from "../themes.ts";
import type { Allure, Variante } from "../themes.ts";

const BRONZE = "#5a3010";

function couleurs({ theme: t, variante: v }: { theme: Allure; variante: Variante }): string {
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
const COULEURS = new Map([...MODELES, ...ANCIENS].map((m) => [m, couleurs(lireModele(m))]));
/** Celles des modèles sont prêtes d'avance ; un style propre au carton se calcule à la visite. */
export const couleursScene = (e: Pick<Evenement, "modele"> & { style?: string }) =>
	e.style ? couleurs(allure(e)) : (COULEURS.get(e.modele) ?? COULEURS.get(MODELES[0])!);
/** L'image des doublures : le fond d'un ancien modèle, ou un motif aux couleurs du carton. */
export function decorScene(
	e: Pick<Evenement, "modele"> & { style?: string },
	mini = false,
): string {
	if (!clePremiere(e.modele)) {
		return imageFond(e.modele, mini);
	}
	const { variante: v } = allure(e);
	return motif(v.velours, v.metal);
}
