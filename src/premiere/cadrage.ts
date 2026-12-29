/** Où est la personne sur sa photo, et où la photo se pose sur un carton de 1080 × 1920. */
import { H, L } from "../affiches/pieces.tsx";

export interface Cadrage {
	/** Taille de l'image. */
	l: number;
	h: number;
	/** La personne : gauche, haut, droite, bas. */
	p: [number, number, number, number];
	/** Milieu et largeur de sa tête. */
	t: [number, number];
	/** La plus grande place libre à côté d'elle : gauche, haut, largeur, hauteur. */
	v: [number, number, number, number];
	/** Couleurs du fond le long du bord haut, de gauche à droite : elles prolongent la photo. */
	c: Array<string>;
	/** Couleur moyenne du bas, là où vient le texte. */
	b: string;
	/**
	 * Ce que garde la seconde image. 1 : la personne seule, sur fond transparent. 2 : sa silhouette blanche sur du noir, quand le
	 * navigateur n'écrit pas la transparence. Rien : l'ancienne silhouette, noire sur du blanc.
	 */
	f?: 1 | 2;
	/** Réglage du client : décalages, en unités du carton, puis agrandissement. */
	d: [number, number, number];
	/** Une seconde photo, pour les modèles qui ont la place : ses images et son propre cadrage. */
	deux?: Seconde;
}
export interface Seconde {
	p: string;
	/** Vide quand personne n'a pu être détaché du fond. */
	s: string;
	c: Cadrage;
}

const TEINTE = /^#[\da-f]{6}$/;
const nombres = (x: unknown, n: number, max: number) =>
	Array.isArray(x) &&
	x.length === n &&
	(x as Array<unknown>).every((v) => typeof v === "number" && Math.abs(v) <= max);
/** Le numéro d'une image rangée, ou le nom de celle d'un exemple. */
const IMAGE = /^[a-z\d][a-z\d.-]{3,60}$/;
/** Le navigateur mesure la photo, le serveur ne croit que des nombres raisonnables. */
export function lireCadrage(texte: string): Cadrage | null {
	if (!texte) {
		return null;
	}
	try {
		return verifier(JSON.parse(texte) as Cadrage);
	} catch {
		return null;
	}
}
function verifier(x: Cadrage): Cadrage | null {
	const juste =
		nombres([x.l, x.h], 2, 6000) &&
		Math.min(x.l, x.h) >= 100 &&
		nombres(x.p, 4, 6000) &&
		x.p[2] > x.p[0] &&
		x.p[3] > x.p[1] &&
		nombres(x.t, 2, 6000) &&
		x.t[1] > 0 &&
		nombres(x.v, 4, 6000) &&
		Array.isArray(x.c) &&
		x.c.length === 5 &&
		[...x.c, x.b].every((c) => TEINTE.test(c)) &&
		nombres(x.d, 3, 3000) &&
		x.d[2] >= 0.4 &&
		x.d[2] <= 4;
	if (!juste) {
		return null;
	}
	const deux = x.deux && seconde(x.deux);
	return {
		l: x.l,
		h: x.h,
		p: x.p,
		t: x.t,
		v: x.v,
		c: x.c,
		b: x.b,
		...(x.f === 1 || x.f === 2 ? { f: x.f } : null),
		d: x.d,
		...(deux ? { deux } : null),
	};
}
function seconde({ p, s, c }: Seconde): Seconde | null {
	const juste = IMAGE.test(p) && (s === "" || IMAGE.test(s)) ? verifier(c) : null;
	if (!juste) {
		return null;
	}
	delete juste.deux;
	return { p, s, c: juste };
}

export interface Pose {
	x: number;
	y: number;
	l: number;
	h: number;
	/** Tête de la personne sur le carton : milieu, sommet, largeur. */
	tete: { x: number; y: number; l: number };
	/** Place libre à côté d'elle, dans les limites du carton. */
	libre: { x: number; y: number; l: number; h: number };
}
/**
 * Pose la photo : la personne remplit le carton sans en sortir, et le sommet de sa tête arrive à la hauteur voulue.
 * Entre deux hauteurs permises, la photo garde sa place d'origine.
 */
export function poser(c: Cadrage, sommet: number | [min: number, max: number], large = 960): Pose {
	const [g, haut, d, bas] = c.p,
		[dx, dy, zoom] = c.d;
	const k =
		Math.min(
			2.4 * (L / c.l),
			Math.max(
				L / c.l,
				// Une photo couchée remplit au moins les deux tiers du carton.
				(H * 0.68) / (c.h - haut),
				Math.min(large / (d - g), (H * 0.86) / (bas - haut)),
			),
		) * zoom;
	const milieu = (g + d) / 2,
		l = c.l * k,
		x = l >= L ? Math.min(0, Math.max(L - l, L / 2 - milieu * k + dx)) : (L - l) / 2 + dx,
		voulu =
			typeof sommet === "number" ? sommet : Math.min(sommet[1], Math.max(sommet[0], haut * k)),
		y = voulu - haut * k + dy;
	const [vx, vy, vl, vh] = c.v,
		bord = 48,
		gauche = Math.max(bord, x + vx * k),
		dessus = y + vy * k;
	return {
		x,
		y,
		l,
		h: c.h * k,
		tete: { x: x + c.t[0] * k, y: y + haut * k, l: c.t[1] * k },
		libre: {
			x: gauche,
			y: dessus,
			l: Math.max(0, Math.min(L - bord, x + (vx + vl) * k) - gauche),
			h: vh * k,
		},
	};
}
