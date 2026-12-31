/**
 * De quoi composer une première page à partir d'un modèle : un décor (public/modeles), de grands titres, et la personne
 * détourée posée entre les deux. Toutes les mesures sont dans le repère du carton : 1080 × 1920.
 */
import { useContext } from "hono/jsx";
import type { Child } from "hono/jsx";
import { CAPITALES } from "../../affiches/chasses.ts";
import type { Donnees } from "../../affiches/donnees.ts";
import {
	Cercle as CercleNu,
	Courbe as CourbeNue,
	H,
	L,
	Ligne,
	majuscule,
	polices,
} from "../../affiches/pieces.tsx";
import type { Lettrage } from "../../affiches/pieces.tsx";
import { ContexteRetouches, retoucher } from "../../affiches/retouches.ts";
import type { Retouche } from "../../affiches/retouches.ts";
import { ajuster, mesure } from "../../affiches/texte.ts";
import type { Police } from "../../affiches/texte.ts";
import type { Cadrage } from "../cadrage.ts";
import type { Mots } from "./mots.ts";

/** Une photo du client : l'image entière, la personne seule, et où elle se trouve. */
export interface Portrait {
	photo: string;
	/** Vide quand personne n'a pu être détaché du fond : la photo se montre alors dans un cadre. */
	personne: string;
	c: Cadrage;
	/** Début de ses repères : deux réponses du serveur se retrouvent parfois dans la même page. */
	id: string;
}
export interface Scene {
	d: Donnees;
	m: Mots;
	un: Portrait;
	/** La seconde photo ou, sans elle, encore la première : le modèle garde sa composition. */
	deux: Portrait;
	/** Le client a donné deux photos. */
	paire: boolean;
	/** Préfixe des dégradés et des masques, propre à ce dessin. */
	id: string;
	/** Adresse des images du décor. */
	decor: string;
}

export const arrondi = (n: number) => Math.round(n * 10) / 10;
export const cap = (p: Police) => (CAPITALES[p.replace(/-\d+$/, "")] || 700) / 1000;
/** Toute la page et un peu plus : aucun filet ne dépasse au bord quand l'écran arrondit ses pixels. */
export const PLEIN = { x: -4, y: -7, width: L + 8, height: H + 14, preserveAspectRatio: "none" };

/** Le décor du modèle, puis au besoin ce qui passe devant la personne. */
export const Decor = ({ s, avant }: { s: Scene; avant?: boolean }) => (
	<image href={`${s.decor}${avant ? "-avant" : ""}.webp`} {...PLEIN} />
);

let compte = 0;
const suivant = () => (compte = (compte + 1) % 1_000_000);

/** La personne seule, posée. Une silhouette sert de masque quand l'image n'a pas de transparence. */
function Decoupee({ p, x, y, l, h }: { p: Portrait; x: number; y: number; l: number; h: number }) {
	const place = {
		x: arrondi(x),
		y: arrondi(y),
		width: arrondi(l),
		height: arrondi(h),
		preserveAspectRatio: "none",
	};
	if (p.c.f === 1) {
		return <image href={p.personne} {...place} />;
	}
	const id = `${p.id}d${suivant()}`;
	return (
		<>
			{p.c.f !== 2 && (
				<filter id={`${id}i`} color-interpolation-filters="sRGB">
					<feColorMatrix values="-1 0 0 0 1 0 -1 0 0 1 0 0 -1 0 1 0 0 0 1 0" />
				</filter>
			)}
			<mask id={id} maskUnits="userSpaceOnUse" {...place}>
				<image href={p.personne} {...place} filter={p.c.f === 2 ? undefined : `url(#${id}i)`} />
			</mask>
			<image href={p.photo} {...place} mask={`url(#${id})`} />
		</>
	);
}

export interface Place {
	/** Milieu de la personne. */
	x?: number;
	/** Sommet de la tête. */
	haut: number;
	/** Où elle doit descendre au moins quand la photo la coupe, et au plus quand elle y est en pied. */
	bas?: number;
	/** Largeur de la tête : au moins, au plus. */
	tete?: [min: number, max: number];
	/** Largeur de la personne, au plus. */
	large?: number;
}
/** Agrandit la personne pour remplir sa place : un portrait serré, un buste ou une photo en pied y tiennent. */
export function placer(
	c: Cadrage,
	{ x = L / 2, haut, bas = H + 90, tete = [230, 440], large = 1180 }: Place,
) {
	const [g, h, d, b] = c.p,
		[dx, dy, zoom] = c.d,
		coupee = b >= c.h * 0.985,
		voulu = (bas - haut) / (b - h),
		min = tete[0] / c.t[1],
		max = Math.max(min, Math.min(tete[1] / c.t[1], large / (d - g))),
		// La photo coupe la personne d'un côté, ou des deux : la coupure se cache au bord du carton.
		aGauche = large >= 900 && g < c.l * 0.015,
		aDroite = large >= 900 && d > c.l * 0.985,
		couvre = aGauche && aDroite ? Math.min((L + 40) / c.l, (tete[1] * 1.35) / c.t[1]) : 0,
		k = Math.max(couvre, Math.min(max, Math.max(min, voulu))) * zoom,
		milieu = c.t[0] * 0.55 + ((g + d) / 2) * 0.45;
	let gauche = x - milieu * k;
	if (aDroite) {
		gauche += Math.min(260, Math.max(0, L + 18 - gauche - c.l * k));
	}
	if (aGauche) {
		gauche -= Math.min(260, Math.max(0, gauche + 18));
	}
	return {
		x: gauche + dx,
		y: haut - h * k + dy,
		l: c.l * k,
		h: c.h * k,
		k,
		coupee,
		/** Le bas de la personne, sur le carton. */
		bas: haut + (b - h) * k + dy,
	};
}
export function Qui({
	p,
	opacite,
	filtre,
	masque,
	...place
}: Place & { p: Portrait; opacite?: number; filtre?: string; masque?: string }) {
	const { haut, bas = H, x = L / 2, large = 800 } = place;
	if (!p.personne) {
		const l = Math.min(large, 760),
			fin = Math.min(bas, H - 330);
		return (
			<g opacity={opacite} filter={filtre} mask={masque}>
				<Cadre p={p} x={x - l / 2} y={haut} l={l} h={fin - haut} r={44} bord="#ffffff" />
			</g>
		);
	}
	const { x: px, y, l, h } = placer(p.c, place);
	return (
		<g opacity={opacite} filter={filtre} mask={masque}>
			<Decoupee p={p} x={px} y={y} l={l} h={h} />
		</g>
	);
}

/** La photo coupe la personne avant les pieds : c'est un buste. */
export const buste = (p: Portrait) => p.c.p[3] >= p.c.h * 0.985;
type Pose = Omit<Parameters<typeof Qui>[0], "p">;
/** Une personne en pied et un buste ne se posent pas au même endroit : chacun a sa place. */
export const Posee = ({ p, pied, coupe }: { p: Portrait; pied: Pose; coupe: Pose }) => (
	<Qui p={p} {...(buste(p) ? coupe : pied)} />
);

/** La photo entière, recadrée autour du visage, dans un rectangle aux coins ronds. serre : place du visage, 1 pour un buste. */
export function Cadre({
	p,
	x,
	y,
	l,
	h,
	r = 0,
	serre = 1,
	bord,
	epais = 8,
	gris,
}: {
	p: Portrait;
	x: number;
	y: number;
	l: number;
	h: number;
	r?: number;
	serre?: number;
	bord?: string;
	epais?: number;
	gris?: string;
}) {
	const id = `${p.id}c${suivant()}`,
		{ c } = p,
		[g, haut, d] = c.p,
		tete = Math.min(c.t[1], (d - g) * 0.9),
		// Le cadre montre au moins trois fois la largeur de la tête, sans sortir de la photo.
		vl = Math.min(c.l, (c.h * l) / h, (tete * 2.7) / serre),
		vh = (vl * h) / l,
		vx = Math.min(c.l - vl, Math.max(0, c.t[0] - vl / 2)),
		vy = Math.min(c.h - vh, Math.max(0, haut - vh * 0.13)),
		k = l / vl;
	return (
		<>
			<clipPath id={id}>
				<rect x={arrondi(x)} y={arrondi(y)} width={arrondi(l)} height={arrondi(h)} rx={r} />
			</clipPath>
			<g clip-path={`url(#${id})`}>
				<image
					href={p.photo}
					x={arrondi(x - vx * k)}
					y={arrondi(y - vy * k)}
					width={arrondi(c.l * k)}
					height={arrondi(c.h * k)}
					preserveAspectRatio="none"
					filter={gris}
				/>
			</g>
			{bord && (
				<rect
					x={arrondi(x)}
					y={arrondi(y)}
					width={arrondi(l)}
					height={arrondi(h)}
					rx={r}
					fill="none"
					stroke={bord}
					stroke-width={epais}
				/>
			)}
		</>
	);
}

type Ancre = "start" | "middle" | "end";
/** Une ligne, réduite au besoin pour tenir dans l. Les autres attributs (contour, ombre…) passent au texte. */
export function Texte({
	x,
	y,
	p,
	c,
	f,
	e = 0,
	a = "middle",
	l = 1000,
	tourne,
	info,
	children,
	...reste
}: Lettrage & {
	x: number;
	y: number;
	l?: number;
	a?: Ancre;
	tourne?: number;
	/** Ce que dit ce texte, quand il ne se devine pas. */
	info?: string;
	children: string;
	[cle: string]: unknown;
}) {
	const retouches = useContext(ContexteRetouches),
		sien = children && retoucher(retouches, children, p, info);
	if (!sien) {
		return null;
	}
	const { t, k } = sien,
		corps = c * k,
		ecart = sien.p === p ? e : 0,
		r = Math.min(1, l / Math.max(1, mesure(t, sien.p, corps, ecart))),
		espace = ecart * r;
	return (
		<text
			{...polices[sien.p]}
			x={arrondi(a === "start" ? x : x + (a === "middle" ? espace / 2 : espace))}
			y={arrondi(y)}
			font-size={arrondi(corps * r)}
			fill={f}
			letter-spacing={arrondi(espace) || undefined}
			text-anchor={a === "start" ? undefined : a}
			transform={tourne ? `rotate(${tourne} ${x} ${y})` : undefined}
			{...sien.attributs}
			{...reste}
		>
			{t}
		</text>
	);
}
/** Un texte fait de plusieurs pièces : le client le touche et le change d'un seul tenant. */
export const Tenant = ({ r, children }: { r: Retouche; children: Child }) => (
	<g {...r.attributs}>
		<ContexteRetouches.Provider value={null}>{children}</ContexteRetouches.Provider>
	</g>
);
/** Le fond d'un ou plusieurs textes : une pastille ne reste pas vide quand le client les a tous retirés. */
export function Support({ t, children }: { t: Array<string>; children: Child }) {
	const x = useContext(ContexteRetouches);
	return t.some((s) => retoucher(x, s, "jost-400")) ? <>{children}</> : null;
}
/** Un texte en rond, puis un texte sur une courbe. */
export function Cercle({ children, ...s }: Parameters<typeof CercleNu>[0]) {
	const r = retoucher(useContext(ContexteRetouches), children, s.p);
	return (
		r && (
			<g {...r.attributs}>
				<CercleNu {...s} p={r.p} c={s.c * r.k}>
					{r.t}
				</CercleNu>
			</g>
		)
	);
}
export function Courbe({ children, ...s }: Parameters<typeof CourbeNue>[0]) {
	const r = retoucher(useContext(ContexteRetouches), children, s.p);
	return (
		r && (
			<g {...r.attributs}>
				<CourbeNue {...s} p={r.p} c={s.c * r.k} e={r.p === s.p ? (s.e ?? 0) : 0}>
					{r.t}
				</CourbeNue>
			</g>
		)
	);
}
export const useRetouche = (t: string, p: Police, info: string) =>
	retoucher(useContext(ContexteRetouches), t, p, info);
/** Un contour sous les lettres : elles restent lisibles sur la personne. */
export const contour = (c: string, n: number) => ({
	stroke: c,
	"stroke-width": n,
	"stroke-linejoin": "round",
	"paint-order": "stroke",
});
/** Un petit objet du décor : alliances, cœur, fleur… (public/modeles/objets). */
export const Objet = ({
	n,
	x,
	y,
	l,
	h,
	tourne,
	miroir,
	...reste
}: {
	n: string;
	/** Son milieu. */
	x: number;
	y: number;
	l: number;
	h: number;
	tourne?: number;
	miroir?: boolean;
	[cle: string]: unknown;
}) => (
	<image
		href={`/modeles/objets/${n}.webp`}
		x={-l / 2}
		y={-h / 2}
		width={l}
		height={h}
		transform={`translate(${x} ${y})${tourne ? ` rotate(${tourne})` : ""}${miroir ? " scale(-1 1)" : ""}`}
		{...reste}
	/>
);
/** Le corps d'une ligne qui doit remplir une largeur, sans dépasser un maximum. */
export const corpsPour = (t: string, p: Police, l: number, max: number) =>
	arrondi(Math.min(max, (l / Math.max(1, mesure(t, p, 100))) * 100));

/** Un mot étiré pour remplir sa boîte : l de large, h de haut pour ses capitales. y est sa ligne de base. */
export function Bloc({
	t,
	p,
	x = L / 2,
	y,
	l,
	h,
	f,
	min = 0.55,
	max = 1.7,
	a = "middle",
	info,
	...reste
}: {
	t: string;
	p: Police;
	info?: string;
	x?: number;
	y: number;
	l: number;
	h: number;
	f: string;
	min?: number;
	max?: number;
	a?: Ancre;
	[cle: string]: unknown;
}) {
	const sien = retoucher(useContext(ContexteRetouches), t, p, info);
	if (!sien) {
		return null;
	}
	let c = h / cap(sien.p),
		k = l / Math.max(1, mesure(sien.t, sien.p, c));
	if (k < min) {
		c *= k / min;
		k = min;
	}
	k = Math.min(k, max);
	return (
		<text
			{...polices[sien.p]}
			font-size={arrondi(c)}
			fill={f}
			text-anchor={a === "start" ? undefined : a}
			transform={`translate(${arrondi(x)} ${arrondi(y)}) scale(${k.toFixed(3)} 1)`}
			{...sien.attributs}
			{...reste}
		>
			{sien.t}
		</text>
	);
}

/** Un texte court coupé en lignes, réduites pour tenir. y est la première ligne de base. */
export function Paragraphe({
	t,
	l,
	n = 2,
	i = 1.3,
	...s
}: Lettrage & {
	t: string;
	x: number;
	y: number;
	l: number;
	/** Nombre de lignes, au plus. */
	n?: number;
	i?: number;
	a?: Ancre;
}) {
	const sien = retoucher(useContext(ContexteRetouches), t, s.p);
	if (!sien) {
		return null;
	}
	const e = sien.p === s.p ? s.e : 0,
		{ corps, lignes } = ajuster(sien.t, sien.p, s.c * sien.k, l, n, e);
	return (
		<g {...sien.attributs}>
			{lignes.map((x, k) => (
				<Ligne {...s} p={sien.p} e={e ?? 0} c={corps} y={arrondi(s.y + k * corps * i)}>
					{x}
				</Ligne>
			))}
		</g>
	);
}

/** Une étiquette : un texte sur un fond à sa mesure. x en est le milieu, le début ou la fin ; y, le milieu en hauteur. */
export function Etiquette({
	x,
	y,
	a = "middle",
	fond,
	r = 0,
	h,
	marge,
	l = 900,
	tourne,
	bord,
	children,
	...s
}: Lettrage & {
	x: number;
	y: number;
	a?: Ancre;
	fond: string;
	r?: number;
	h: number;
	marge?: number;
	l?: number;
	tourne?: number;
	bord?: string;
	children: string;
}) {
	const sien = retoucher(useContext(ContexteRetouches), children, s.p);
	if (!sien) {
		return null;
	}
	const { t, p } = sien,
		espace = p === s.p ? (s.e ?? 0) : 0,
		m = marge ?? h * 0.42,
		k = Math.min(1, (l - m * 2) / Math.max(1, mesure(t, p, s.c * sien.k, espace))),
		c = arrondi(s.c * sien.k * k),
		e = arrondi(espace * k),
		large = mesure(t, p, c, e) + m * 2,
		g = a === "start" ? x : a === "end" ? x - large : x - large / 2;
	return (
		<g {...sien.attributs} transform={tourne ? `rotate(${tourne} ${x} ${y})` : undefined}>
			<rect
				x={arrondi(g)}
				y={arrondi(y - h / 2)}
				width={arrondi(large)}
				height={h}
				rx={r}
				fill={fond}
				stroke={bord}
				stroke-width={bord ? 3 : undefined}
			/>
			<Ligne {...s} p={p} c={c} e={e} x={arrondi(g + large / 2)} y={arrondi(y + (c * cap(p)) / 2)}>
				{t}
			</Ligne>
		</g>
	);
}

/** Un dégradé, de haut en bas ou de gauche à droite. Chaque couleur a sa place, de 0 à 1. */
export const Degrade = ({
	id,
	c,
	sens = "bas",
	unite,
}: {
	id: string;
	c: Array<string | [couleur: string, place: number, opacite?: number]>;
	sens?: "bas" | "droite" | "biais";
	/** Dans le repère de la page, entre deux hauteurs ou deux largeurs. */
	unite?: [number, number];
}) => {
	const [a, b] = unite ?? [0, 1];
	return (
		<linearGradient
			id={id}
			gradientUnits={unite ? "userSpaceOnUse" : undefined}
			x1={sens === "bas" ? 0 : a}
			y1={sens === "droite" ? 0 : a}
			x2={sens === "bas" ? 0 : b}
			y2={sens === "droite" ? 0 : b}
		>
			{c.map((x, n) =>
				typeof x === "string" ? (
					<stop offset={arrondi((n / (c.length - 1)) * 100) / 100} stop-color={x} />
				) : (
					<stop offset={x[1]} stop-color={x[0]} stop-opacity={x[2]} />
				),
			)}
		</linearGradient>
	);
};
/** Le bas de la page se fond dans une couleur : le texte s'y lit, et la personne s'y perd doucement. */
export const Voile = ({
	id,
	c,
	y,
	fin = H,
	o = 1,
	haut,
}: {
	id: string;
	c: string;
	/** Où le voile commence, et où il est entier. */
	y: number;
	fin?: number;
	o?: number;
	/** Depuis le haut de la page. */
	haut?: boolean;
}) => (
	<>
		<Degrade
			id={id}
			unite={[y, fin]}
			c={[
				[c, 0, 0],
				[c, 0.35, o * 0.42],
				[c, 0.7, o * 0.86],
				[c, 1, o],
			]}
		/>
		<rect
			x="-4"
			y={haut ? -7 : y}
			width={L + 8}
			height={haut ? y + 7 : H - y + 7}
			fill={`url(#${id})`}
		/>
	</>
);
/** Un masque : tout se voit jusqu'à y, puis s'efface jusqu'à fin. À donner en masque à une personne. */
export const Fonte = ({ id, y, fin }: { id: string; y: number; fin: number }) => (
	<>
		<Degrade id={`${id}d`} unite={[y, fin]} c={["#ffffff", "#000000"]} />
		<mask id={id} maskUnits="userSpaceOnUse" x="-200" y="-200" width="1480" height="2320">
			<rect x="-200" y="-200" width="1480" height="2320" fill={`url(#${id}d)`} />
		</mask>
	</>
);
/** Une ombre portée ou une lueur, à donner en filter. */
export const Ombre = ({
	id,
	x = 0,
	y = 0,
	r = 10,
	c = "#000000",
	o = 0.5,
}: {
	id: string;
	x?: number;
	y?: number;
	r?: number;
	c?: string;
	o?: number;
}) => (
	<filter id={id} x="-20%" y="-30%" width="140%" height="160%" color-interpolation-filters="sRGB">
		<feDropShadow dx={x} dy={y} stdDeviation={r} flood-color={c} flood-opacity={o} />
	</filter>
);
/** Une image en noir et blanc. */
export const Gris = ({ id }: { id: string }) => (
	<filter id={id} color-interpolation-filters="sRGB">
		<feColorMatrix type="saturate" values="0" />
	</filter>
);

// ---------- Les mots du carton ----------

const COURTS = [
	"janv.",
	"févr.",
	"mars",
	"avril",
	"mai",
	"juin",
	"juil.",
	"août",
	"sept.",
	"oct.",
	"nov.",
	"déc.",
];
export const maj = (t: string) => t.toUpperCase();
/** « juil. », et « juin » en entier. */
export const moisCourt = (d: Donnees) => COURTS[Number(d.numeroMois) - 1];
/** « 04.09.27 ». */
export const chiffres = (d: Donnees, sep = ".", long = false) =>
	[d.e.date.slice(8, 10), d.numeroMois, long ? d.annee : d.annee.slice(2)].join(sep);
export const jourMois = (d: Donnees) => `${d.jour} ${d.mois}`;
/** L'heure et le lieu, sur une ligne. */
export const rendezVous = (d: Donnees) => [d.heure, d.lieu].filter(Boolean).join(" · ");
/** Le premier nom, puis le reste : « Marc Anthony » donne deux lignes, un couple aussi. */
export function deuxNoms(d: Donnees): [string, string] {
	if (d.noms.length === 2) {
		return [d.noms[0], d.noms[1]];
	}
	const mots = d.noms[0].trim().split(/\s+/);
	return mots.length < 2 ? [mots[0], ""] : [mots[0], mots.slice(1).join(" ")];
}
/** Les mêmes, avec le signe qui relie deux personnes. */
export function appel(d: Donnees): [string, string] {
	const [a, b] = deuxNoms(d);
	return [a, b && d.noms.length === 2 ? `& ${b}` : b];
}
export const nomEntier = (d: Donnees) => appel(d).filter(Boolean).join(" ");
/** « 14 h » ne se coupe pas en fin de ligne. */
export const heureTenue = (d: Donnees) => d.heure.replaceAll(" ", "\u00A0");
/** « Samedi 19 juin 2027 à 14 h, Domaine des Palmiers, Kribi ». */
export const convier = (d: Donnees) =>
	[majuscule(d.date) + (d.heure ? ` à ${heureTenue(d)}` : ""), d.lieu].filter(Boolean).join(", ");
const COUPES: Record<string, [string, string]> = {
	Birthday: ["Birth", "day"],
	Anniversaire: ["Anni", "versaire"],
	Baptism: ["Bap", "tism"],
	Baptême: ["Bap", "tême"],
	Graduate: ["Gra", "duate"],
	Diplôme: ["Di", "plôme"],
	Soirée: ["Soi", "rée"],
	Invitation: ["Invi", "tation"],
	Officielle: ["Offi", "cielle"],
	Retraite: ["Re", "traite"],
};
/** « Birth » et « day », l'un sous l'autre. Un mot qui ne se coupe pas laisse la première ligne au mot d'avant. */
export const moities = (m: Mots): [string, string] => COUPES[m.b] ?? [m.a, m.b];
/** Vrai quand les deux lignes de moities ne disent pas déjà le premier mot. */
export const coupable = (m: Mots) => m.b in COUPES;
/** Une ligne parallèle à l'axe des lettres : des italiques pour les polices qui n'en ont pas. */
export const Penche = ({
	x,
	y,
	de = -9,
	children,
}: {
	x: number;
	y: number;
	de?: number;
	children: Child;
}) => <g transform={`translate(${x} ${y}) skewX(${de}) translate(${-x} ${-y})`}>{children}</g>;
/** Une seule ligne brisée : le bord d'un coup de pinceau. */
export const Pinceau = ({
	x,
	y,
	l,
	h,
	f,
	tourne = 0,
	graine = 1,
}: {
	x: number;
	y: number;
	l: number;
	h: number;
	f: string;
	tourne?: number;
	graine?: number;
}) => {
	const n = 9,
		alea = (k: number) => {
			const v = Math.sin(k * 12.9898 + graine * 78.233) * 43_758.5453;
			return v - Math.floor(v);
		},
		droite = Array.from({ length: n }, (_, k) => [l - alea(k) * l * 0.13, ((k + 0.5) / n) * h]),
		gauche = Array.from({ length: n }, (_, k) => [
			alea(k + 40) * l * 0.13,
			h - ((k + 0.5) / n) * h,
		]);
	return (
		<path
			transform={`translate(${x} ${y})${tourne ? ` rotate(${tourne})` : ""}`}
			fill={f}
			d={`M${[[l * 0.06, 0], [l * 0.95, h * 0.02], ...droite, [l * 0.93, h], [l * 0.05, h * 0.98], ...gauche].map((q) => q.map(Math.round).join(" ")).join("L")}Z`}
		/>
	);
};
/** Une date dans un rond : le jour en grand, le mois dessous. */
export function Rond({
	d,
	x,
	y,
	r,
	fond,
	bord,
	epais = 8,
	p,
	f,
	long,
}: {
	d: Donnees;
	x: number;
	y: number;
	r: number;
	fond: string;
	bord?: string;
	epais?: number;
	p: Police;
	f: string;
	/** Le mois en entier. */
	long?: boolean;
}) {
	const h = cap(p);
	return (
		<>
			<Support t={[d.jour, maj(long ? d.mois : moisCourt(d))]}>
				<circle cx={x} cy={y} r={r} fill={fond} stroke={bord} stroke-width={bord && epais} />
			</Support>
			<Texte x={x} y={y + r * 0.12} p={p} c={(r * 0.72) / h} f={f} l={r * 1.35} info="date">
				{d.jour}
			</Texte>
			<Texte x={x} y={y + r * 0.58} p={p} c={(r * 0.3) / h} f={f} l={r * 1.4} info="date">
				{maj(long ? d.mois : moisCourt(d))}
			</Texte>
		</>
	);
}
/** La photo d'un de nos exemples, montrée avec sa composition d'origine : « alissa », ou rien. */
export const exempleDe = (s: Scene) => /^\/premieres\/([a-z-]+)\.webp$/.exec(s.un.photo)?.[1] ?? "";
export type Modele = (p: { s: Scene }) => Child;
