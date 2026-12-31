/** Pièces communes aux affiches. Toutes les mesures sont dans le repère du carton : 1080 × 1920. */
import { createContext, useContext } from "hono/jsx";
import type { Child, FC } from "hono/jsx";
import { clarte } from "../couleur.ts";
import type { StyleNom } from "../style.ts";
import { CHASSES } from "./chasses.ts";
import type { Donnees } from "./donnees.ts";
import { ajuster, couper, mesure } from "./texte.ts";
import type { Police } from "./texte.ts";

export const L = 1080,
	H = 1920;

/** La famille et la graisse d'une police, telles que les attend un texte SVG. */
export const polices = Object.fromEntries(
	Object.keys(CHASSES).map((p) => {
		const [, famille, graisse] = /^(.+?)(?:-(\d+))?$/.exec(p)!;
		return [p, { "font-family": famille, "font-weight": graisse }];
	}),
) as Record<Police, { "font-family": string; "font-weight": string | undefined }>;

/** Une autre écriture ou une autre couleur pour les noms, choisies par le client. */
export const ContexteNom = createContext<StyleNom | null>(null);
/** Un nom garde sa largeur quand il change d'écriture. */
const largeurs = (a: number, b: number) => Math.min(1.5, Math.max(0.35, a / b));
/** Le lettrage d'un texte : celui de l'affiche ou, si le texte vient du titre du carton, celui du client. */
export function nommer<T extends Lettrage>(
	nom: StyleNom | null,
	l: T,
	texte: string,
): { l: T; t: string } {
	const cherche = texte.trim().toLowerCase(),
		n = nom ? nom.titre.toLowerCase().indexOf(cherche.replace(/ &$/, "")) : -1;
	if (!nom || n < 0 || !/\p{L}{2}/u.test(cherche)) {
		return { l, t: texte };
	}
	const sien = { ...l },
		// Une écriture liée n'est pas faite pour les capitales : le nom reprend celles que le client a saisies.
		t = nom.liee && texte === texte.toUpperCase() ? nom.titre.slice(n, n + cherche.length) : texte;
	if (nom.police) {
		sien.p = nom.police;
		sien.c =
			l.c * largeurs(mesure(texte, l.p, 100, ((l.e ?? 0) * 100) / l.c), mesure(t, nom.police, 100));
		sien.e = 0;
	}
	// Derrière le nom, l'image est sombre ou claire : une couleur qui s'y perdrait est laissée de côté.
	if (nom.couleur && (l.f.startsWith("#") ? clarte(l.f) > 0.3 : true)) {
		sien.f = clarte(nom.couleur) > 0.3 ? nom.couleur : l.f;
	} else if (nom.couleur && clarte(nom.couleur) < 0.2) {
		sien.f = nom.couleur;
	}
	return { l: sien, t };
}

type Ancre = "start" | "middle" | "end";
export interface Lettrage {
	/** Police. */
	p: Police;
	/** Corps. */
	c: number;
	/** Couleur. */
	f: string;
	/** Espace entre les lettres. */
	e?: number;
}

export interface Contenu {
	d: Donnees;
	/** Image de la personne, à la taille du carton. Sans elle, une silhouette. */
	photo?: string;
	/** Une seconde photo, sur les cartons montrés en exemple qui ont la place. */
	photo2?: string;
}
export type Dessin = FC<Contenu>;

/** Un calque de public/affiches, à la taille du carton. */
export const Image = ({ src }: { src: string }) => (
	<image href={`/affiches/${src}.webp`} width={L} height={H} preserveAspectRatio="none" />
);
/** La photo du client ou, tant qu'il ne l'a pas, la silhouette donnée en contenu. */
export const Personne = ({ photo, children }: { photo?: string; children: Child }) =>
	photo ? (
		<image class="personne" href={photo} width={L} height={H} preserveAspectRatio="none" />
	) : (
		<g class="personne">{children}</g>
	);

/** Une ligne de texte. L'espace que le navigateur ajoute après la dernière lettre est repris pour centrer juste. */
export const Ligne = ({
	x,
	y,
	p,
	c,
	f,
	e = 0,
	a = "middle",
	tourne,
	children,
}: Lettrage & { x: number; y: number; a?: Ancre; tourne?: number; children: Child }) => (
	<text
		{...polices[p]}
		x={a === "start" ? x : x + (a === "middle" ? e / 2 : e)}
		y={y}
		font-size={c}
		fill={f}
		letter-spacing={e || undefined}
		text-anchor={a === "start" ? undefined : a}
		transform={tourne ? `rotate(${tourne} ${x} ${y})` : undefined}
	>
		{children}
	</text>
);

/** Une ligne réduite, au besoin, pour tenir dans sa largeur. */
export function LigneAjustee({
	l,
	children,
	...s
}: Parameters<typeof Ligne>[0] & { l: number; children: string }) {
	const { l: x, t } = nommer(useContext(ContexteNom), s, children),
		large = mesure(t, x.p, x.c, x.e),
		r = Math.min(1, l / large);
	return (
		<Ligne {...x} c={x.c * r} e={(x.e ?? 0) * r}>
			{t}
		</Ligne>
	);
}

export interface Rang extends Lettrage {
	t: string;
	/** Interligne, en part du corps. */
	i?: number;
	/** Espace après. */
	apres?: number;
	/** Des pastilles de couleur, à la suite du texte ou dessous s'il ne reste pas de place. */
	pastilles?: Array<string>;
}
const arrondi = (n: number) => Math.round(n * 10) / 10;

/** Coupe chaque texte à une échelle donnée et le place sous le précédent. Dit aussi la hauteur de l'ensemble. */
function disposer(rangs: Array<Rang>, l: number, k: number) {
	let total = 0,
		large = false;
	const blocs = rangs.map((r, n) => {
		const c = r.c * k,
			e = (r.e ?? 0) * k,
			pas = c * (r.i ?? 1.3),
			haut = total,
			lignes = couper(r.t, r.p, c, l, e),
			points = r.pastilles?.length ? c * (0.42 + r.pastilles.length * 0.98) : 0;
		if (points && (!lignes.length || mesure(lignes.at(-1)!, r.p, c) + points > l)) {
			lignes.push("");
		}
		large ||= lignes.some((s) => mesure(s, r.p, c, e) > l);
		total += lignes.length * pas + (n < rangs.length - 1 ? (r.apres ?? 0) * k : 0);
		return { r, c, e, pas, haut, lignes, points };
	});
	return { blocs, total, large };
}

/** Des textes l'un sous l'autre, réduits ensemble jusqu'à tenir dans la place donnée. Les vides sont passés. */
export function Pile({
	rangs,
	x,
	y,
	l,
	h,
	a = "middle",
	cale = 0.5,
}: {
	rangs: Array<Rang>;
	/** Milieu, début ou fin des lignes, selon l'ancre. */
	x: number;
	/** Haut de la place. */
	y: number;
	l: number;
	h: number;
	a?: Ancre;
	/** 0 : calé en haut ; 1 : en bas. */
	cale?: number;
}) {
	const nom = useContext(ContexteNom),
		utiles = rangs
			.filter((r) => r.t || r.pastilles?.length)
			.map((r) => {
				const { l: rang, t } = nommer(nom, r, r.t);
				return { ...rang, t };
			});
	let k = 1,
		pose = disposer(utiles, l, k);
	while (k > 0.45 && (pose.total > h || pose.large)) {
		k *= 0.96;
		pose = disposer(utiles, l, k);
	}
	const debut = y + (h - pose.total) * cale;
	return (
		<>
			{pose.blocs.map(({ r, c, e, pas, haut, lignes, points }) =>
				lignes.map((s, n) => {
					const milieu = debut + haut + pas * (n + 0.5),
						dernier = points > 0 && n === lignes.length - 1,
						// Centré, le texte laisse à sa droite la place des pastilles.
						gauche = dernier && a === "middle" ? x - (s ? points / 2 : 0) : x,
						large = dernier && s ? mesure(s, r.p, c) : 0;
					return (
						<>
							{s && (
								<Ligne
									x={arrondi(gauche)}
									y={arrondi(milieu + c * 0.35)}
									p={r.p}
									c={arrondi(c)}
									f={r.f}
									e={arrondi(e)}
									a={a}
								>
									{s}
								</Ligne>
							)}
							{dernier && (
								<Pastilles
									teintes={r.pastilles!}
									x={arrondi(s ? gauche + (a === "middle" ? large / 2 : large) + c * 0.42 : x)}
									y={arrondi(milieu)}
									r={arrondi(c * 0.39)}
									a={s ? "start" : a}
								/>
							)}
						</>
					);
				}),
			)}
		</>
	);
}

/** Le programme : une heure et un titre par ligne. Au-delà du nombre de lignes, la suite se lit sur la page. */
export function Programme({
	d,
	x,
	y,
	l,
	pas,
	max = 5,
	heure,
	titre,
	filet,
}: {
	d: Donnees;
	x: number;
	/** Ligne de base du premier rang. */
	y: number;
	l: number;
	pas: number;
	max?: number;
	heure: Lettrage;
	titre: Lettrage;
	/** Couleur du trait entre les rangs. */
	filet?: string;
}) {
	const suite = d.etapes.length > max,
		etapes = suite ? d.etapes.slice(0, max - 1) : d.etapes;
	const colonne =
		Math.max(...etapes.map((s) => mesure(s.heure, heure.p, heure.c, heure.e)), 0) + heure.c * 0.75;
	const place = l - colonne,
		c = Math.min(
			titre.c,
			...etapes.map((s) => (titre.c * place) / mesure(s.titre, titre.p, titre.c)),
		);
	// Un titre très long passe sur deux lignes plutôt que de réduire tout le programme.
	const corps = Math.max(c, titre.c * 0.8);
	return (
		<>
			{etapes.map((s, n) => {
				const { corps: t, lignes } = ajuster(s.titre, titre.p, corps, place, 2),
					haut = y + n * pas;
				return (
					<>
						<Ligne x={x} y={haut} a="start" {...heure}>
							{s.heure}
						</Ligne>
						{lignes.map((s1, m) => (
							<Ligne
								x={x + colonne}
								y={haut + (m - (lignes.length - 1) / 2) * t * 1.05}
								a="start"
								{...titre}
								c={t}
							>
								{s1}
							</Ligne>
						))}
						{filet && n < etapes.length - 1 && (
							<path
								d={`M${x} ${haut + pas / 2 - titre.c * 0.35}h${l}`}
								stroke={filet}
								stroke-width="1.5"
							/>
						)}
					</>
				);
			})}
			{suite && (
				<Ligne x={x} y={y + etapes.length * pas} a="start" {...titre}>
					{`… et ${d.etapes.length - etapes.length} autres moments`}
				</Ligne>
			)}
		</>
	);
}

/** Les couleurs du thème, en pastilles. */
export const Pastilles = ({
	teintes,
	x,
	y,
	r = 15,
	a = "middle",
	bord = "#ffffff",
}: {
	teintes: Array<string>;
	x: number;
	y: number;
	r?: number;
	a?: Ancre;
	bord?: string;
}) => {
	const pas = r * 2.5,
		large = pas * (teintes.length - 1),
		debut = a === "start" ? x + r : a === "end" ? x - r - large : x - large / 2;
	return (
		<>
			{teintes.map((c, n) => (
				<circle cx={debut + n * pas} cy={y} r={r} fill={c} stroke={bord} stroke-width="2.5" />
			))}
		</>
	);
};

/** Le programme en frise : une colonne par moment, l'heure au-dessus. */
export function Frise({
	d,
	x,
	y,
	l,
	h,
	max = 4,
	heure,
	titre,
	filet,
}: {
	d: Donnees;
	x: number;
	y: number;
	l: number;
	h: number;
	max?: number;
	heure: Lettrage;
	titre: Lettrage;
	filet: string;
}) {
	const suite = d.etapes.length > max,
		etapes = suite
			? [...d.etapes.slice(0, max - 1), { heure: "…", titre: "La suite en ligne" }]
			: d.etapes;
	const pas = Math.min(l / etapes.length, l * 0.36),
		gauche = x + (l - pas * etapes.length) / 2;
	return (
		<>
			{etapes.map((s, n) => (
				<>
					{n > 0 && (
						<path
							d={`M${arrondi(gauche + n * pas)} ${y + h * 0.08}v${h * 0.84}`}
							stroke={filet}
							stroke-width="2"
						/>
					)}
					<Pile
						x={arrondi(gauche + (n + 0.5) * pas)}
						y={y}
						l={pas * 0.88}
						h={h}
						cale={0}
						rangs={[
							{ ...heure, t: s.heure, i: 1.25, apres: 2 },
							{ ...titre, t: s.titre, i: 1.14 },
						]}
					/>
				</>
			))}
		</>
	);
}

/** Un cœur, dans un carré de 100. */
export const COEUR =
	"M50 84C16 60 10 42 16 29C24 13 43 16 50 32C57 16 76 13 84 29C90 42 84 60 50 84Z";
/** Un cœur centré sur x et y, large de t. */
export const Coeur = ({
	x,
	y,
	t,
	...s
}: {
	x: number;
	y: number;
	t: number;
	[a: string]: unknown;
}) => (
	<path
		{...s}
		transform={`translate(${arrondi(x - t / 1.52)} ${arrondi(y - t / 1.52)}) scale(${(t / 76).toFixed(3)})`}
		d={COEUR}
	/>
);

/** Un texte posé sur un cercle et centré sur un angle : -90 en haut, 90 en bas. */
export function Cercle({
	id,
	cx,
	cy,
	r,
	angle = -90,
	etendue = 0,
	envers,
	children,
	...s
}: Lettrage & {
	id: string;
	cx: number;
	cy: number;
	r: number;
	angle?: number;
	/** Part du tour à couvrir, en degrés : l'espace entre les lettres s'y adapte. */
	etendue?: number;
	/** Pour un texte en bas du cercle, lu de gauche à droite. */
	envers?: boolean;
	children: string;
}) {
	const n = Math.max(children.length - 1, 1),
		long = (etendue * Math.PI * r) / 180,
		e = etendue ? (long - mesure(children, s.p, s.c)) / n : (s.e ?? 0);
	const sens = envers ? -1 : 1,
		a = ((angle - 180) * Math.PI) / 180;
	const px = arrondi(cx + r * Math.cos(a)),
		py = arrondi(cy + r * Math.sin(a)),
		qx = arrondi(2 * cx - px),
		qy = arrondi(2 * cy - py),
		b = sens > 0 ? 1 : 0;
	return (
		<>
			<path
				id={id}
				fill="none"
				d={`M${px} ${py}A${r} ${r} 0 0 ${b} ${qx} ${qy}A${r} ${r} 0 0 ${b} ${px} ${py}`}
			/>
			<text
				{...polices[s.p]}
				font-size={s.c}
				fill={s.f}
				letter-spacing={arrondi(e)}
				text-anchor="middle"
			>
				<textPath
					href={`#${id}`}
					startOffset={`${arrondi(50 + ((e / 2) * 100) / (2 * Math.PI * r))}%`}
				>
					{children}
				</textPath>
			</text>
		</>
	);
}

/** Un texte posé sur un tracé, centré, réduit au besoin pour y tenir. */
export function Courbe({
	id,
	trace,
	long,
	children,
	...s
}: Lettrage & {
	id: string;
	trace: string;
	/** Longueur du tracé. */ long: number;
	children: string;
}) {
	const r = Math.min(1, long / mesure(children, s.p, s.c, s.e));
	return (
		<>
			<path id={id} fill="none" d={trace} />
			<text
				{...polices[s.p]}
				font-size={arrondi(s.c * r)}
				fill={s.f}
				letter-spacing={arrondi((s.e ?? 0) * r) || undefined}
				text-anchor="middle"
			>
				<textPath href={`#${id}`} startOffset="50%">
					{children}
				</textPath>
			</text>
		</>
	);
}

/** Vrai quand le titre fait de deux noms parle d'un couple. */
export const COUPLES = new Set(["mariage", "dot"]);

/** Majuscule au premier mot : « Samedi 19 juin 2027 ». */
export const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface StyleDetails {
	etiquette: Lettrage;
	fort: Lettrage;
	texte: Lettrage;
	filet: string;
}
/** Date, lieu, thème à gauche ; programme à droite. Sans programme, tout se centre. */
export function Details({
	d,
	x,
	y,
	l,
	h,
	s,
	part = 0.46,
	max = 5,
	sansDate,
}: {
	d: Donnees;
	x: number;
	y: number;
	l: number;
	h: number;
	s: StyleDetails;
	/** Largeur de la première colonne. */
	part?: number;
	max?: number;
	/** Vrai quand le carton montre déjà la date en grand. */
	sansDate?: boolean;
}) {
	const infos = (centre: boolean): Array<Rang> => [
		{ ...s.etiquette, t: sansDate ? "Lieu" : "Date et lieu", i: 1.2, apres: s.fort.c * 0.4 },
		{ ...s.fort, t: sansDate ? "" : `${majuscule(d.date)}${centre ? `, ${d.heure}` : ""}`, i: 1.2 },
		{ ...s.fort, t: sansDate || centre ? "" : d.heure, i: 1.25 },
		{ ...s.texte, t: d.lieu, i: 1.28, apres: s.fort.c * 0.75 },
		{ ...s.etiquette, t: d.theme ? "Thème" : "", i: 1.2, apres: s.fort.c * 0.4 },
		{ ...s.texte, t: d.theme, i: 1.28, pastilles: d.theme ? d.couleurs : [] },
	];
	if (!d.etapes.length) {
		return <Pile rangs={infos(true)} x={x + l / 2} y={y} l={l * 0.86} h={h} />;
	}
	const gauche = l * part,
		ecart = l * 0.075,
		droite = l - gauche - ecart;
	const n = Math.min(d.etapes.length, max),
		tete = s.etiquette.c * 1.2 + s.fort.c * 0.4,
		pas = Math.min((h - tete) / n, s.texte.c * 2.05),
		haut = y + (h - tete - pas * n) / 2;
	return (
		<>
			<Pile rangs={infos(false)} x={x} y={y} l={gauche} h={h} a="start" />
			<path
				d={`M${arrondi(x + gauche + ecart / 2)} ${y}v${h}`}
				stroke={s.filet}
				stroke-width="2"
				fill="none"
			/>
			<Ligne
				{...s.etiquette}
				x={x + gauche + ecart}
				y={arrondi(haut + s.etiquette.c * 0.95)}
				a="start"
			>
				Programme
			</Ligne>
			<Programme
				d={d}
				x={x + gauche + ecart}
				y={arrondi(haut + tete + pas / 2 + s.texte.c * 0.35)}
				l={droite}
				pas={arrondi(pas)}
				max={max}
				heure={{ ...s.fort, c: s.texte.c }}
				titre={s.texte}
			/>
		</>
	);
}

/** Le nom du site, tracé avec la police de la marque. test/affiches.test.tsx vérifie qu'il suit NOM_SITE. */
export const NOM_TRACE = {
	nom: "Carton237",
	large: 512,
	trace:
		"M47 2Q38 2 30 -2Q22 -5 17 -10Q11 -16 7 -24Q4 -31 4 -40Q4 -49 7 -56Q11 -64 17 -70Q22 -75 30 -78Q38 -82 47 -82Q54 -82 61 -79Q68 -77 74 -73L68 -50Q64 -55 59 -58Q54 -61 48 -61Q43 -61 40 -60Q36 -58 33 -55Q30 -52 28 -48Q27 -44 27 -40Q27 -36 28 -32Q30 -28 33 -25Q36 -22 40 -20Q43 -19 48 -19Q54 -19 59 -22Q64 -25 68 -30L74 -7Q68 -3 61 -1Q54 2 47 2ZM101 1Q95 1 91 -1Q86 -3 82 -7Q78 -11 76 -16Q74 -21 74 -27Q74 -33 76 -38Q78 -44 82 -48Q86 -52 91 -54Q95 -56 101 -56Q106 -56 110 -54Q114 -53 117 -50V-55H133V0H117V-5Q114 -2 110 0Q106 1 101 1ZM103 -16Q107 -16 109 -17Q112 -19 113 -22Q115 -24 115 -27Q115 -31 113 -33Q112 -36 109 -37Q107 -39 103 -39Q100 -39 98 -37Q95 -36 94 -33Q92 -31 92 -27Q92 -24 94 -22Q95 -19 98 -17Q100 -16 103 -16ZM138 0V-55H155V-47Q158 -51 162 -53Q165 -55 170 -55L175 -38Q174 -38 173 -39Q171 -39 170 -39Q167 -39 164 -37Q161 -35 159 -32Q158 -29 158 -24V0ZM181 0V-39H172V-55H181V-72H200V-55H209V-39H200V0ZM238 2Q232 2 227 0Q221 -3 217 -7Q213 -11 211 -16Q209 -21 209 -27Q209 -33 211 -39Q213 -44 217 -48Q221 -52 227 -54Q232 -56 238 -56Q245 -56 250 -54Q256 -52 260 -48Q264 -44 266 -39Q268 -33 268 -27Q268 -21 266 -16Q264 -11 260 -7Q256 -3 250 0Q245 2 238 2ZM238 -16Q242 -16 244 -17Q247 -19 248 -22Q250 -24 250 -27Q250 -31 248 -33Q247 -36 244 -37Q242 -39 238 -39Q235 -39 233 -37Q230 -36 229 -33Q227 -31 227 -27Q227 -24 229 -22Q230 -19 233 -17Q235 -16 238 -16ZM271 0V-55H288V-49Q291 -53 295 -55Q299 -56 304 -56Q310 -56 315 -54Q320 -51 323 -46Q326 -41 326 -33V0H307V-31Q307 -34 305 -37Q302 -39 299 -39Q297 -39 295 -38Q293 -37 292 -35Q291 -34 291 -31V0ZM330 0V0L364 -47Q366 -50 367 -51Q367 -53 367 -55Q367 -58 366 -60Q365 -62 363 -63Q361 -64 358 -64Q356 -64 354 -63Q351 -62 350 -59Q349 -57 349 -55Q349 -52 350 -50Q351 -47 353 -45H333Q331 -50 331 -55Q331 -60 333 -65Q335 -70 339 -74Q343 -78 348 -80Q353 -82 359 -82Q364 -82 369 -80Q374 -78 378 -74Q382 -71 384 -66Q386 -61 386 -56Q386 -52 386 -49Q385 -46 383 -43Q381 -40 379 -37L364 -17H387V0ZM417 2Q409 2 402 -1Q395 -4 391 -10L400 -28Q402 -24 404 -22Q407 -19 410 -18Q413 -16 416 -16Q419 -16 422 -18Q425 -19 426 -22Q428 -24 428 -27Q428 -30 426 -33Q425 -35 422 -37Q419 -38 415 -38Q413 -38 410 -38Q407 -37 405 -36L404 -36L418 -63H395V-80H447V-80L432 -52Q435 -50 438 -48Q441 -45 444 -42Q446 -39 447 -35Q448 -31 448 -27Q448 -21 446 -16Q443 -10 439 -6Q435 -3 429 0Q423 2 417 2ZM457 0 485 -62H455V-80H515V-80L479 0Z",
};
/** La signature de la plateforme est le filigrane des cartons gratuits : un forfait payé la retire. */
export const ContexteMarque = createContext(true);
/** La signature de la plateforme, centrée sur x. */
export const Marque = ({
	x,
	y,
	h = 34,
	sombre,
}: {
	x: number;
	/** Ligne de base. */
	y: number;
	/** Hauteur de l'enveloppe. */
	h?: number;
	/** Vrai sur un fond clair. */
	sombre?: boolean;
}) => {
	if (!useContext(ContexteMarque)) {
		return null;
	}
	const k = h / 24,
		lettres = (h * 1.36) / 100,
		large = 34 * k + h * 0.42 + NOM_TRACE.large * lettres;
	return (
		<g transform={`translate(${arrondi(x - large / 2)} ${y})`}>
			<g transform={`translate(0 ${arrondi(-h * 0.93)}) scale(${arrondi(k * 100) / 100})`}>
				<path
					fill={sombre ? "#0f8a9c" : "#7df0fb"}
					d="M3 1h28a2 2 0 0 1 1.3 3.5L18.6 15a2.6 2.6 0 0 1-3.2 0L1.7 4.5A2 2 0 0 1 3 1Z"
				/>
				<path
					fill={sombre ? "#12b384" : "#42ddb0"}
					d="M0 8.4V20a4 4 0 0 0 4 4h26a4 4 0 0 0 4-4V8.4L20.6 18.2a6 6 0 0 1-7.2 0Z"
				/>
			</g>
			<path
				fill={sombre ? "#10201b" : "#ffffff"}
				transform={`translate(${arrondi(34 * k + h * 0.42)} 0) scale(${lettres.toFixed(3)})`}
				d={NOM_TRACE.trace}
			/>
		</g>
	);
};
/** L'adresse du site, en petit : elle part avec le filigrane. */
export const Adresse = ({ x, y }: { x: number; y: number }) =>
	useContext(ContexteMarque) ? (
		<Ligne x={x} y={y} p="open-sans" c={23} f="#ffffff" a="end">
			www.carton237.com
		</Ligne>
	) : null;
