/** Tous les modèles de première page. Leurs noms, et les fêtes où ils se proposent, sont dans catalogue.ts. */
import { FETES } from "./fetes.tsx";
import { FETES2 } from "./fetes2.tsx";
import { HOMMAGES } from "./hommages.tsx";
import type { Modele } from "./moteur.tsx";
import { UNIONS } from "./unions.tsx";

export const DESSINS: Record<string, Modele> = { ...UNIONS, ...FETES, ...FETES2, ...HOMMAGES };
/** Ceux dont le bas est clair : la signature du site s'y écrit en foncé. */
export const CLAIRS = new Set([
	"ballon",
	"turquoise",
	"champagne",
	"badge",
	"satin-blanc",
	"drape-rouge",
	"coeurs-magenta",
	"echecs",
	"monochrome",
	"feuilles-or",
	"petales-roses",
	"celebration",
	"ciel-croix",
	"grands-chiffres",
	"coeur-vert",
	"cadres-or",
	"escaliers",
	"pilule-rouge",
	"ruban-or",
]);
/** La signature du site, quand elle ne se met pas au milieu, en bas : milieu, ligne de base, hauteur. */
export const SIGNATURES: Record<string, { x: number; y: number; h: number; sombre: boolean }> = {
	"toge-ciel": { x: 872, y: 92, h: 40, sombre: true },
};
