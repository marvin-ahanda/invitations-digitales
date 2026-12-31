/**
 * La première page d'un carton : la photo du client en grand, et seulement l'essentiel (le nom, l'âge, une phrase, la date).
 * Le grand titre passe derrière la personne, grâce à la silhouette de sa photo. Tout le reste se lit plus bas sur la page.
 */
import { useContext } from "hono/jsx";
import type { Child } from "hono/jsx";
import { CAPITALES } from "../affiches/chasses.ts";
import { donnees } from "../affiches/donnees.ts";
import type { Donnees } from "../affiches/donnees.ts";
import { H, L, Ligne as LigneNue, Marque } from "../affiches/pieces.tsx";
import { ContexteRetouches, retoucher } from "../affiches/retouches.ts";
import type { Retouches } from "../affiches/retouches.ts";
import { ajuster, couper, mesure } from "../affiches/texte.ts";
import type { Police } from "../affiches/texte.ts";
import { BLANC, clarte, contraste, melanger, NOIR } from "../couleur.ts";
import { titreComplet } from "../modele.ts";
import { estLiee } from "../polices.ts";
import type { Evenement } from "../modele.ts";
import { allure, ecritureDe, lireStyle } from "../style.ts";
import { poser } from "./cadrage.ts";
import type { Cadrage, Pose } from "./cadrage.ts";
import { CATALOGUE } from "./modeles/catalogue.ts";
import { CLAIRS, DESSINS, SIGNATURES } from "./modeles/index.tsx";
import { motsDe } from "./modeles/mots.ts";
import type { Portrait } from "./modeles/moteur.tsx";

interface Encres {
	fond: string;
	encre: string;
	accent: string;
}
/** Tout ce qu'il faut pour dessiner une page. */
interface Page {
	d: Donnees;
	c: Encres;
	/** Écriture du grand titre. Tout en capitales pour celles qui sont faites ainsi. */
	p: Police;
	capitales: boolean;
	corps: Police;
	photo: string;
	/** Sans elle, aucun texte ne passe derrière la personne. */
	silhouette: string;
	cadrage: Cadrage;
	/** Couleur moyenne derrière la personne. */
	derriere: string;
	/** Distingue les dessins d'une même page web. */
	id: string;
}

/** Une ligne, avec ce que le client y a changé. */
function Ligne({
	children,
	info,
	...s
}: Omit<Parameters<typeof LigneNue>[0], "children"> & { children: string; info?: string }) {
	const r = retoucher(useContext(ContexteRetouches), children, s.p, info);
	if (!r) {
		return null;
	}
	const change = r.p !== s.p || r.t !== children,
		corps = s.c * r.k,
		tient = change ? Math.min(1, 980 / Math.max(1, mesure(r.t, r.p, corps))) : 1;
	return (
		<g {...r.attributs}>
			<LigneNue {...s} p={r.p} c={corps * tient} e={r.p === s.p ? (s.e ?? 0) : 0}>
				{r.t}
			</LigneNue>
		</g>
	);
}

const arrondi = (n: number) => Math.round(n * 10) / 10;
/** Toute la page et un peu plus : aucun filet de photo ne dépasse au bord quand l'écran arrondit ses pixels. */
const PLEIN = { x: -20, y: -20, width: L + 40, height: H + 40 };
const cap = (p: Police) => (CAPITALES[p.replace(/-\d+$/, "")] || 700) / 1000;
/** Les mots de liaison restent avec le mot qui les suit : « Baptême / de Grâce ». */
const morceaux = (t: string) =>
	t.split(/(?<=-)|(?<!(?:^| )(?:de|du|des|le|la|les|et|&|M\.|Mme)) /i);

/** Le titre en une à trois lignes, aussi grand que la page le permet. */
function grandTitre(
	texte: string,
	p: Police,
	large: number,
	hautMax: number,
): { lignes: Array<string>; c: number } {
	const m = morceaux(texte.trim());
	let mieux = { lignes: [texte], c: 0 };
	for (let n = 1; n <= Math.min(3, m.length); n++) {
		const lignes = decouper(m, n, p),
			c = Math.min(
				(large / Math.max(...lignes.map((s) => mesure(s, p, 100)))) * 100,
				hautMax / cap(p) / (n === 1 ? 1 : n * 0.78),
			);
		// Une ligne de plus doit vraiment agrandir les lettres.
		if (c > mieux.c * 1.25) {
			mieux = { lignes, c };
		}
	}
	return mieux;
}
/** Partage des morceaux en n lignes de longueurs voisines. */
function decouper(m: Array<string>, n: number, p: Police): Array<string> {
	const joindre = (x: Array<string>) =>
			x.reduce((s, t) => (s.endsWith("-") || !s ? s + t : `${s} ${t}`), ""),
		large = (x: Array<string>) => mesure(joindre(x), p, 100);
	if (n === 1) {
		return [joindre(m)];
	}
	let mieux = [joindre(m)],
		note = Infinity;
	for (let i = 1; i <= m.length - n + 1; i++) {
		const suite = decouper(m.slice(i), n - 1, p),
			lignes = [joindre(m.slice(0, i)), ...suite],
			plus = Math.max(large(m.slice(0, i)), ...suite.map((s) => mesure(s, p, 100)));
		if (plus < note) {
			note = plus;
			mieux = lignes;
		}
	}
	return mieux;
}

/** Une couleur du carton qui se voit sur ce fond ou, à défaut, du blanc ou du noir. */
function visible(fond: string, essais: Array<string>, min = 2.1): string {
	return (
		essais.find((x) => contraste(x, fond) >= min) ??
		(contraste(BLANC, fond) > contraste(NOIR, fond) ? BLANC : "#14110e")
	);
}
/** La même teinte, plus lumineuse : le cœur d'un fond sombre. */
const lumiere = (c: string) =>
	clarte(c) > 0.35
		? melanger(c, BLANC, 0.55)
		: `#${[1, 3, 5]
				.map((i) =>
					Math.min(255, Math.round(Number.parseInt(c.slice(i, i + 2), 16) * 2 + 8))
						.toString(16)
						.padStart(2, "0"),
				)
				.join("")}`;

/** La hauteur sur laquelle le ciel ajouté se fond dans la photo. */
const RACCORD = 230;
/** La photo posée, prolongée au-dessus par ses propres couleurs. */
const Fond = ({ page, pose, children }: { page: Page; pose: Pose; children?: Child }) => {
	const { id, c, cadrage, silhouette, photo } = page,
		place = {
			x: arrondi(pose.x),
			y: arrondi(pose.y),
			width: arrondi(pose.l),
			height: arrondi(pose.h),
			preserveAspectRatio: "none",
		},
		bas = Math.min(H, pose.y + pose.h),
		haut = arrondi(pose.y);
	return (
		<>
			<defs>
				<mask id={`${id}m`} maskUnits="userSpaceOnUse" {...PLEIN}>
					<rect {...PLEIN} fill="#fff" />
					{silhouette && (
						<image href={silhouette} {...place} filter={cadrage.f ? `url(#${id}i)` : undefined} />
					)}
				</mask>
				{cadrage.f && (
					// Ces mises en page attendent une silhouette noire sur du blanc.
					<filter id={`${id}i`} color-interpolation-filters="sRGB">
						<feColorMatrix
							values={
								cadrage.f === 1
									? "0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0"
									: "-1 0 0 0 1 0 -1 0 0 1 0 0 -1 0 1 0 0 0 1 0"
							}
						/>
					</filter>
				)}
				{haut > 0 && (
					<>
						<linearGradient id={`${id}c`}>
							{cadrage.c.map((x, n) => (
								<stop offset={n / 4} stop-color={x} />
							))}
						</linearGradient>
						<linearGradient
							id={`${id}f`}
							gradientUnits="userSpaceOnUse"
							x2="0"
							y1={haut}
							y2={haut + RACCORD}
						>
							<stop stop-color="#fff" />
							<stop offset=".3" stop-color="#fff" stop-opacity=".78" />
							<stop offset=".7" stop-color="#fff" stop-opacity=".22" />
							<stop offset="1" stop-color="#fff" stop-opacity="0" />
						</linearGradient>
						<mask id={`${id}s`} maskUnits="userSpaceOnUse" {...PLEIN}>
							<rect {...PLEIN} height={haut + RACCORD + 20} fill={`url(#${id}f)`} />
						</mask>
					</>
				)}
			</defs>
			<rect {...PLEIN} fill={c.fond} />
			<image class="personne" href={photo} {...place} />
			{haut > 0 && (
				<g mask={`url(#${id}m)`}>
					<rect
						{...PLEIN}
						height={haut + RACCORD + 20}
						fill={`url(#${id}c)`}
						mask={`url(#${id}s)`}
					/>
				</g>
			)}
			{bas < H && (
				<rect {...PLEIN} y={arrondi(bas - 1)} height={arrondi(H - bas + 21)} fill={c.fond} />
			)}
			{children}
		</>
	);
};
/** Le bas de la photo se fond dans la couleur du carton. texte : le haut du premier mot, qui doit toujours se lire. */
const Fondu = ({ page, pose, texte }: { page: Page; pose: Pose; texte: number }) => {
	const { fond, encre } = page.c,
		id = `${page.id}b`,
		pieds = pose.y + (page.cadrage.p[3] * pose.l) / page.cadrage.l,
		// Une encre foncée sur un sol déjà clair se lit presque sans aide : la photo descend plus bas, sauf sous la personne.
		aise = clarte(encre) < 0.3 && contraste(encre, page.cadrage.b) > 5 && pieds < texte + 30,
		// Une photo qui s'arrête avant le bas de la page a disparu avant sa fin.
		fin = Math.min(pose.y + pose.h - 4, texte + (aise ? 190 : 110)),
		debut = Math.min(fin - 200, texte - (aise ? 70 : 340));
	return (
		<>
			<linearGradient
				id={id}
				gradientUnits="userSpaceOnUse"
				x2="0"
				y1={arrondi(debut)}
				y2={arrondi(fin)}
			>
				<stop stop-color={fond} stop-opacity="0" />
				<stop offset=".25" stop-color={fond} stop-opacity=".17" />
				<stop offset=".5" stop-color={fond} stop-opacity=".52" />
				<stop offset=".75" stop-color={fond} stop-opacity=".86" />
				<stop offset="1" stop-color={fond} />
			</linearGradient>
			<rect {...PLEIN} y={arrondi(debut)} height={arrondi(H - debut + 20)} fill={`url(#${id})`} />
		</>
	);
};
/** Ce qui passe derrière la personne. */
const Derriere = ({ page, children }: { page: Page; children: Child }) => (
	<g mask={`url(#${page.id}m)`}>{children}</g>
);

/** « Samedi 13 mars 2027 », en petites capitales espacées. */
const Jour = ({ page, y, f }: { page: Page; y: number; f?: string }) => (
	<Ligne x={L / 2} y={y} p={page.corps} c={33} f={f ?? page.c.encre} e={6}>
		{page.d.date.toUpperCase()}
	</Ligne>
);
/** « Départ à la retraite » : le nom que le client donne à sa fête, en petites capitales. */
const nomFete = ({ d, corps }: Page) =>
	d.occasion ? couper(d.occasion.toUpperCase(), corps, 33, 760).slice(0, 2) : [];
const PAS_FETE = 46;
/** y : sa dernière ligne. */
const Fete = ({ page, y }: { page: Page; y: number }) => (
	<>
		{nomFete(page).map((t, n, { length }) => (
			<Ligne
				x={L / 2}
				y={arrondi(y - (length - 1 - n) * PAS_FETE)}
				p={page.corps}
				c={33}
				f={page.c.accent}
				e={4}
			>
				{t}
			</Ligne>
		))}
	</>
);
/** Les textes coupés en lignes. Au-delà de quatre, les lettres rapetissent : aucun mot du client ne se perd. */
function enLignes(
	textes: Array<string>,
	p: Police,
	c: number,
): { lignes: Array<string>; c: number } {
	const lignes = textes.filter(Boolean).flatMap((t) => couper(t, p, c, 900));
	return lignes.length > 4 && c > 34 ? enLignes(textes, p, Math.max(34, c - 3)) : { lignes, c };
}
/** Une ou deux phrases, centrées, posées sur leur dernière ligne, sous le nom de la fête. */
function Phrases({
	page,
	y,
	c = 45,
	f,
	p = page.corps,
	textes,
	versLeBas,
	sansFete = versLeBas,
}: {
	page: Page;
	y: number;
	c?: number;
	f?: string;
	p?: Police;
	textes: Array<string>;
	/** Vrai : y est la première ligne. */
	versLeBas?: boolean;
	/** Vrai : le nom de la fête se lit ailleurs sur la page. */
	sansFete?: boolean | undefined;
}) {
	const { lignes, c: corps } = enLignes(textes, p, c),
		pas = corps * 1.29;
	return (
		<>
			{lignes.map((t, n) => (
				<Ligne
					x={L / 2}
					y={arrondi(versLeBas ? y + n * pas : y - (lignes.length - 1 - n) * pas)}
					p={p}
					c={corps}
					f={f ?? page.c.encre}
				>
					{t}
				</Ligne>
			))}
			{!sansFete && <Fete page={page} y={hautPhrases(lignes, y, corps) - 24} />}
		</>
	);
}
const hautPhrases = (lignes: Array<string>, y: number, c: number) =>
	lignes.length ? y - (lignes.length - 1) * c * 1.29 - c : y + c * 0.5;
/** Le haut des phrases posées sur cette ligne, et du nom de la fête : ce qui vient au-dessus s'y arrête. */
const dessusDe = (page: Page, textes: Array<string>, y = 1716, c = 45) => {
	const fete = nomFete(page).length,
		{ lignes, c: corps } = enLignes(textes, page.corps, c);
	return hautPhrases(lignes, y, corps) - (fete ? fete * PAS_FETE + 20 : 0);
};
const MARQUE = 1870;
const Signature = ({ page }: { page: Page }) => (
	<Marque x={L / 2} y={MARQUE} h={26} sombre={clarte(page.c.fond) > 0.4} />
);
/** « Oui, toi ! » : quelques mots qui interpellent s'écrivent en grand. */
const accroche = (d: Donnees) =>
	/^.{2,18}[!?]$/.test(d.e.surtitre.trim()) ? d.e.surtitre.trim() : "";
/** L'âge est-il déjà dit par les textes du carton ? */
const ageDit = (d: Donnees) =>
	!d.age || new RegExp(`(^|\\D)${d.age}(\\D|$)`).test(`${d.e.titre} ${d.e.surtitre} ${d.e.phrase}`);
const ans = (d: Donnees) => (d.age === "1" ? "an" : "ans");

/** Le bas de page commun : une accroche en grand ou une ou deux phrases, puis le jour. */
const Bas = ({ page }: { page: Page }) => {
	const { d, c } = page,
		mot = accroche(d);
	return (
		<>
			{mot && (
				<Ligne
					x={L / 2}
					y={arrondi(dessusDe(page, [d.e.phrase], 1716, 48) - 58)}
					p="playfair-display"
					c={ajuster(mot, "playfair-display", 215, 920).corps}
					f={c.encre}
					e={-3}
				>
					{mot}
				</Ligne>
			)}
			<Phrases
				page={page}
				y={1716}
				c={mot ? 48 : 45}
				textes={[mot ? "" : d.e.surtitre, d.e.phrase]}
			/>
			<Jour page={page} y={1790} />
			<Signature page={page} />
		</>
	);
};

/** Le prénom, immense, derrière la tête. L'âge se glisse à côté s'il reste de la place. */
function Nom({ page }: { page: Page }) {
	const { d, c, p, cadrage, id } = page,
		titre = page.capitales ? d.e.titre.toUpperCase() : d.e.titre,
		{ lignes, c: corps } = grandTitre(titre, p, 960, 330),
		h = cap(p) * corps,
		pas = h * (page.capitales ? 1.16 : 1.42),
		haut = 132,
		derniere = haut + h + (lignes.length - 1) * pas;
	// Plus la tête est large devant le nom, moins elle le couvre. Un nom court se devine mieux.
	const part = cadrage.t[1] / cadrage.l / (mesure(lignes.at(-1)!, p, corps) / L),
		enfoui = Math.min(0.6, Math.max(0.16, (titre.length > 5 ? 0.92 : 1.04) - part));
	const pose = poser(cadrage, derniere - enfoui * h),
		teinte = visible(page.derriere, [c.accent, c.fond, c.encre]),
		{ libre } = pose,
		// L'âge : aussi grand que la place à côté de la tête.
		chiffre = Math.min(
			360,
			(libre.l * 0.92) / (mesure(d.age, p, 100) / 100),
			(libre.h * 0.62) / cap(p),
		),
		ageIci = !ageDit(d) && chiffre * cap(p) > 120,
		cx = libre.x + libre.l / 2,
		pied = Math.max(
			derniere + 90 + chiffre * cap(p),
			libre.y + libre.h * 0.5 + (chiffre * cap(p)) / 2,
		),
		rayures = visible(page.derriere, [c.encre, c.fond, c.accent], 3),
		creux = clarte(rayures) > 0.4 ? melanger(rayures, NOIR, 0.55) : melanger(rayures, BLANC, 0.86);
	return (
		<>
			<Fond page={page} pose={pose}>
				<defs>
					<linearGradient id={`${id}n`} x2="0" y2="1">
						<stop stop-color={melanger(teinte, BLANC, 0.2)} />
						<stop offset="1" stop-color={teinte} />
					</linearGradient>
				</defs>
				<Derriere page={page}>
					{lignes.map((t, n) => (
						<Ligne
							x={L / 2}
							y={arrondi(haut + h + n * pas)}
							p={p}
							c={arrondi(corps)}
							f={`url(#${id}n)`}
						>
							{t}
						</Ligne>
					))}
				</Derriere>
			</Fond>
			<Fondu
				page={page}
				pose={pose}
				texte={
					dessusDe(page, [accroche(d) ? "" : d.e.surtitre, d.e.phrase]) - (accroche(d) ? 175 : 0)
				}
			/>
			{ageIci && (
				<g>
					<clipPath id={`${id}a`}>
						<LigneNue x={arrondi(cx)} y={arrondi(pied)} p={p} c={arrondi(chiffre)} f="#000">
							{d.age}
						</LigneNue>
					</clipPath>
					<g clip-path={`url(#${id}a)`}>
						<rect
							x={arrondi(libre.x - 60)}
							y={arrondi(pied - chiffre)}
							width={arrondi(libre.l + 120)}
							height={arrondi(chiffre * 1.2)}
							fill={rayures}
						/>
						{Array.from({ length: 8 }, (_, n) => (
							<rect
								x={arrondi(libre.x - 60)}
								y={arrondi(pied - chiffre * cap(p) * (1 - (n + 0.55) / 7))}
								width={arrondi(libre.l + 120)}
								height={arrondi((chiffre * cap(p)) / 14)}
								fill={creux}
							/>
						))}
					</g>
					<Ligne
						x={arrondi(cx)}
						y={arrondi(pied + chiffre * 0.3)}
						p="caveat-brush"
						c={arrondi(chiffre * 0.31)}
						f={rayures}
					>
						{ans(d)}
					</Ligne>
				</g>
			)}
			<Bas page={page} />
		</>
	);
}

/** « +1 », ou l'âge, immense, de part et d'autre de la tête ou du côté libre. Le nom en bas. */
function Age({ page, plus }: { page: Page; plus?: boolean }) {
	const { d, c, p, cadrage } = page,
		nombre = plus || !d.age ? "+1" : d.age,
		pose = poser(cadrage, [150, 270]),
		{ tete } = pose,
		teinte = visible(page.derriere, [c.accent, c.encre, c.fond]);
	const milieu = tete.y + tete.l * 0.74,
		ecart = tete.x - L / 2,
		decale = Math.abs(ecart) > 110 || nombre.length === 1,
		glyphes: Array<{ t: string; x: number; c: number }> = [];
	const hMax = 545 / cap(p);
	if (decale) {
		// La place du côté libre, un peu glissée derrière la tête.
		const droite = ecart < 0,
			bord = 44,
			l = Math.max(260, (droite ? L - tete.x : tete.x) - tete.l * 0.36 - bord),
			c1 = Math.min(hMax, (l / mesure(nombre, p, 100)) * 100);
		glyphes.push({ t: nombre, x: droite ? L - bord - l / 2 : bord + l / 2, c: c1 });
	} else {
		const [a, b] = [nombre.slice(0, 1), nombre.slice(1)],
			l = L / 2 - tete.l * 0.34 - 30,
			c1 = Math.min(hMax, (l / Math.max(mesure(a, p, 100), mesure(b, p, 100))) * 100);
		glyphes.push({ t: a, x: 30 + l / 2, c: c1 }, { t: b, x: L - 30 - l / 2, c: c1 });
	}
	const h = glyphes[0].c * cap(p),
		pied = Math.max(milieu + h / 2, 150 + h),
		mot = nombre === "+1" ? "an de plus" : ans(d),
		// Sous le « + », dans le creux qu'il laisse à côté du « 1 ». Si la personne est au milieu, son épaule cache cette place : à la hauteur de ses cheveux.
		creux = nombre === "+1" && decale,
		signe = mesure("+", p, glyphes[0].c),
		gauche = glyphes[0].x - mesure(glyphes[0].t, p, glyphes[0].c) / 2,
		large = mesure(mot, "caveat-brush", 1),
		// La largeur de la tête, presque ronde, à la hauteur de ce mot.
		rayon = tete.l / 2,
		sous = Math.min(rayon, Math.max(0, pied - h + 40 - tete.y)),
		demi = Math.sqrt(sous * (2 * rayon - sous)),
		cm = creux
			? Math.min(82, (signe * 1.12) / large)
			: nombre === "+1"
				? Math.min(82, (tete.x - demi - 80) / large)
				: 92;
	const titre = page.capitales ? d.e.titre.toUpperCase() : d.e.titre,
		nom = grandTitre(titre, p, 900, 285),
		hNom = nom.c * cap(p),
		pasNom = hNom * (page.capitales ? 1.18 : 1.42),
		textes = [d.e.surtitre, d.e.phrase],
		piedNom = dessusDe(page, textes, 1734) - 40;
	return (
		<>
			<Fond page={page} pose={pose}>
				<Derriere page={page}>
					{glyphes.map((g) => (
						<Ligne info="age" x={arrondi(g.x)} y={arrondi(pied)} p={p} c={arrondi(g.c)} f={teinte}>
							{g.t}
						</Ligne>
					))}
					<Ligne
						x={arrondi(
							creux
								? gauche + signe * 0.54
								: nombre === "+1"
									? 48 + (cm * large) / 2
									: glyphes[0].x,
						)}
						y={arrondi(
							creux ? pied - h * 0.045 : nombre === "+1" ? pied - h + cm * 0.5 : pied - h - 34,
						)}
						p="caveat-brush"
						c={arrondi(cm)}
						f={visible(page.derriere, [c.encre, c.accent], 2.6)}
						tourne={-4}
					>
						{mot}
					</Ligne>
				</Derriere>
			</Fond>
			<Fondu page={page} pose={pose} texte={piedNom - hNom - (nom.lignes.length - 1) * pasNom} />
			{nom.lignes.map((t, n) => (
				<Ligne
					x={L / 2}
					y={arrondi(piedNom - (nom.lignes.length - 1 - n) * pasNom)}
					p={p}
					c={arrondi(nom.c)}
					f={c.encre}
					e={page.capitales ? 4 : 0}
				>
					{t}
				</Ligne>
			))}
			<Phrases page={page} y={1734} textes={textes} />
			<Jour page={page} y={1800} f={c.accent} />
			<Signature page={page} />
		</>
	);
}

/** Les noms en lettres fines, sur un fond aux couleurs du carton qui remplace celui de la photo. */
function Noces({ page }: { page: Page }) {
	const { d, c, p, id, cadrage } = page,
		deux = d.noms.length === 2,
		casse = (t: string) => (page.capitales ? t.toUpperCase() : t);
	const nom = deux
			? {
					lignes: d.noms.map(casse),
					c: Math.min(270, (890 / Math.max(...d.noms.map((t) => mesure(casse(t), p, 100)))) * 100),
				}
			: grandTitre(casse(d.e.titre), p, 890, 200),
		h = nom.c * cap(p),
		pas = deux ? h + Math.max(130, h * 0.78) : h * 1.55,
		textes = [d.e.surtitre, d.e.phrase].filter(Boolean),
		mots = enLignes(textes, page.corps, 42),
		haut = 168 + mots.lignes.length * mots.c * 1.31 + 50,
		derniere = haut + h + (nom.lignes.length - 1) * pas;
	const pose = poser(cadrage, derniere - h * 0.3, 900),
		coeur = lumiere(c.fond);
	return (
		<>
			<Fond page={page} pose={pose}>
				<defs>
					<radialGradient id={`${id}r`} cx=".5" cy=".46" r=".72">
						<stop stop-color={coeur} />
						<stop offset="1" stop-color={melanger(c.fond, coeur, 0.24)} />
					</radialGradient>
				</defs>
				<Derriere page={page}>
					<rect {...PLEIN} fill={`url(#${id}r)`} opacity={page.silhouette ? 0.93 : 0.5} />
					{nom.lignes.map((t, n) => (
						<Ligne x={L / 2} y={arrondi(haut + h + n * pas)} p={p} c={arrondi(nom.c)} f={c.encre}>
							{t}
						</Ligne>
					))}
				</Derriere>
			</Fond>
			<Phrases page={page} y={168} c={42} textes={textes} versLeBas />
			{deux && (
				<Ligne
					x={L / 2}
					y={arrondi(haut + h + (pas - h) / 2 + 50)}
					p="pinyon-script"
					c={arrondi(Math.min(190, nom.c * 0.72))}
					f={c.accent}
				>
					&
				</Ligne>
			)}
			<Fondu page={page} pose={pose} texte={1690 - nomFete(page).length * 60} />
			<Fete page={page} y={1712} />
			<Jour page={page} y={1786} />
			<Signature page={page} />
		</>
	);
}

/** La photo entière, et le nom comme une signature. Aussi ce que devient une page dont la photo n'a pas de silhouette. */
function Paraphe({ page }: { page: Page }) {
	const { d, c, p, cadrage } = page,
		titre = page.capitales ? d.e.titre.toUpperCase() : d.e.titre,
		nom = grandTitre(titre, p, 920, 250),
		h = nom.c * cap(p),
		pas = h * 1.3,
		pose = poser(cadrage, [130, 380], 900),
		textes = [ageDit(d) ? "" : `${d.age} ${ans(d)}`, d.e.phrase],
		pied = dessusDe(page, textes) - 62,
		premiere = pied - (nom.lignes.length - 1) * pas;
	return (
		<>
			<Fond page={page} pose={pose} />
			<Fondu page={page} pose={pose} texte={premiere - h - (d.e.surtitre ? 100 : 0)} />
			{d.e.surtitre && (
				<Phrases page={page} y={premiere - h - 62} c={40} textes={[d.e.surtitre]} sansFete />
			)}
			{nom.lignes.map((t, n) => (
				<Ligne x={L / 2} y={arrondi(premiere + n * pas)} p={p} c={arrondi(nom.c)} f={c.accent}>
					{t}
				</Ligne>
			))}
			<Phrases page={page} y={1716} textes={textes} />
			<Jour page={page} y={1790} />
			<Signature page={page} />
		</>
	);
}

/** Une arche : un demi-cercle posé sur un rectangle. */
const arche = (x: number, y: number, l: number, h: number) =>
	`M${x} ${y + h}V${y + l / 2}a${l / 2} ${l / 2} 0 0 1 ${l} 0V${y + h}z`;
/** Les premières lettres de deux noms, ou d'un seul. */
const initiales = (noms: Array<string>) =>
	(noms.length === 2 ? noms : (noms[0].match(/\p{L}+/gu) ?? []).slice(0, 1)).map((t) =>
		(/\p{L}|\d/u.exec(t)?.[0] ?? "").toUpperCase(),
	);
/** Le grand titre d'un modèle d'aujourd'hui, sans photo pour le dessiner. Un événement nommé par le client a déjà le sien. */
const enUneLigne = (d: Donnees, langue: string, sien: string) => {
	const { a, the, b } = motsDe(d, langue, sien);
	return d.type === "autre" && !sien ? "" : [a, the, b].filter(Boolean).join(" ");
};
/** Sans photo : une arche porte l'âge ou les initiales, et le nom vient dessous. */
function Sans({ page, titre }: { page: Page; titre: string | null }) {
	const { d, c, p, id } = page,
		coeur = lumiere(c.fond),
		// Sur un modèle d'aujourd'hui, la phrase d'invitation se lit sous la première page.
		textes = titre === null ? [d.e.surtitre, d.e.phrase] : [titre].filter(Boolean),
		casse = (t: string) => (page.capitales ? t.toUpperCase() : t),
		nom = grandTitre(casse(d.e.titre), p, 900, 170),
		h = nom.c * cap(p),
		pas = h * (page.capitales ? 1.2 : 1.45),
		derniere = dessusDe(page, textes, 1716, 42) - 56,
		premiere = derniere - (nom.lignes.length - 1) * pas,
		// L'arche prend la place qui reste au-dessus du nom.
		bas = premiere - h * 1.12 - 84,
		haut = 118,
		l = Math.min(640, (bas - haut) * 0.7),
		x = (L - l) / 2,
		milieu = haut + (bas - haut) * 0.54,
		k = l / 640;
	const [a, b = ""] = d.age ? [d.age] : initiales(d.noms),
		signe = b ? 300 * k : Math.min(430 * k, ((430 * k) / Math.max(1, mesure(a, p, 100))) * 100),
		tete = cap(p) * signe;
	return (
		<>
			<defs>
				<radialGradient id={`${id}r`} cx=".5" cy=".34" r=".8">
					<stop stop-color={coeur} />
					<stop offset="1" stop-color={c.fond} />
				</radialGradient>
				<linearGradient id={`${id}v`} x2="0" y2="1">
					<stop stop-color={melanger(c.fond, c.accent, 0.24)} />
					<stop offset="1" stop-color={melanger(c.fond, c.accent, 0.07)} />
				</linearGradient>
			</defs>
			<rect {...PLEIN} fill={`url(#${id}r)`} />
			<path d={arche(x, haut, l, bas - haut)} fill={`url(#${id}v)`} />
			<path
				d={arche(x - 24, haut - 24, l + 48, bas - haut + 48)}
				fill="none"
				stroke={c.accent}
				stroke-width="3"
				opacity=".7"
			/>
			{b ? (
				<>
					<Ligne
						x={L / 2 - 128 * k}
						y={arrondi(milieu - 20 * k)}
						p={p}
						c={arrondi(signe)}
						f={c.accent}
					>
						{a}
					</Ligne>
					<Ligne
						x={L / 2}
						y={arrondi(milieu + 74 * k)}
						p="pinyon-script"
						c={arrondi(210 * k)}
						f={c.encre}
					>
						&
					</Ligne>
					<Ligne
						x={L / 2 + 128 * k}
						y={arrondi(milieu + tete + 22 * k)}
						p={p}
						c={arrondi(signe)}
						f={c.accent}
					>
						{b}
					</Ligne>
				</>
			) : (
				<>
					<Ligne
						x={L / 2}
						y={arrondi(milieu + tete / 2 - (d.age ? 46 * k : 0))}
						p={p}
						c={arrondi(signe)}
						f={c.accent}
					>
						{a}
					</Ligne>
					{d.age && (
						<Ligne
							x={L / 2}
							y={arrondi(milieu + tete / 2 + 86 * k)}
							p="caveat-brush"
							c={arrondi(100 * k)}
							f={c.encre}
						>
							{ans(d)}
						</Ligne>
					)}
				</>
			)}
			{nom.lignes.map((t, n) => (
				<Ligne x={L / 2} y={arrondi(premiere + n * pas)} p={p} c={arrondi(nom.c)} f={c.encre}>
					{t}
				</Ligne>
			))}
			<Phrases page={page} y={1716} c={titre ? 54 : 42} textes={textes} sansFete={!!titre} />
			<Jour page={page} y={1790} f={c.accent} />
			<Signature page={page} />
		</>
	);
}

/** Les mises en page. Les mêmes clés que PREMIERES, dans src/themes.ts. */
const PAGES: Record<string, (p: { page: Page }) => Child> = {
	nom: Nom,
	plus: ({ page }) => <Age page={page} plus />,
	age: Age,
	noces: Noces,
	paraphe: Paraphe,
};
const CARRES: Record<string, number> = {
	sans: 640,
	nom: 90,
	plus: 190,
	age: 190,
	noces: 330,
	paraphe: 420,
};

/** Le haut du carré que montre WhatsApp : le titre et le visage. */
export const carreDe = (cle: string, portrait: { silhouette: string } | null) =>
	portrait && Object.hasOwn(CATALOGUE, cle)
		? CATALOGUE[cle].carre
		: CARRES[portrait ? (portrait.silhouette ? cle : "paraphe") : "sans"];

const VIDE: Cadrage = {
	l: L,
	h: H,
	p: [0, 0, L, H],
	t: [L / 2, 300],
	v: [0, 0, 0, 0],
	c: [],
	b: "#808080",
	d: [0, 0, 1],
};
/** Les textes que le client a retirés : il peut les remettre. */
const Retires = () => (
	<metadata data-retires={JSON.stringify(useContext(ContexteRetouches)?.retires ?? [])} />
);
let compte = 0;
/** Deux cartons d'une même page web ne partagent pas leurs masques. */
const suivant = () => (compte = (compte + 1) % 1_000_000);
export interface Personne {
	photo: string;
	/** Vide quand personne n'a pu être détaché du fond. */
	silhouette: string;
	cadrage: Cadrage;
}
const portrait = (p: Personne, id: string): Portrait => ({
	photo: p.photo,
	personne: p.silhouette,
	c: p.cadrage,
	id,
});
/** cle : la mise en page. photo et silhouette : leurs adresses, vides quand elles manquent. */
export function Premiere({
	e,
	cle,
	photo = "",
	silhouette = "",
	cadrage,
	seconde,
	repere = "p",
	edition = false,
}: {
	e: Evenement;
	/** Dans le formulaire : chaque texte se touche pour se changer (public/js/retouches.js). */
	edition?: boolean;
	cle: string;
	photo?: string;
	silhouette?: string;
	cadrage: Cadrage | null;
	/** Une seconde photo, pour les modèles qui ont la place. */
	seconde?: Personne | null;
	/** Distingue deux réponses du serveur posées dans la même page : le carton et ses vignettes. */
	repere?: string;
}) {
	const d = donnees(e),
		id = `${repere}${suivant()}`,
		Nouveau = DESSINS[cle],
		s = lireStyle(e),
		mots = motsDe(d, s.langue, s.grandTitre),
		retouches: Retouches | null =
			edition || Object.keys(s.polices).length || Object.keys(s.retouches).length
				? {
						d,
						polices: s.polices,
						textes: s.retouches,
						titre: mots.titre.toLowerCase(),
						liee: estLiee,
						edition,
						retires: [],
					}
				: null;
	let dessin: Child;
	if (Nouveau && photo && cadrage) {
		const un = portrait({ photo, silhouette, cadrage }, id);
		dessin = (
			<>
				<Nouveau
					s={{
						d,
						m: mots,
						un,
						deux: seconde ? portrait(seconde, id) : un,
						paire: !!seconde && !!CATALOGUE[cle].deux,
						id,
						decor: `/modeles/${cle}`,
					}}
				/>
				<Marque {...(SIGNATURES[cle] ?? { x: L / 2, y: 1890, h: 30, sombre: CLAIRS.has(cle) })} />
			</>
		);
	} else {
		const { variante: v } = allure(e),
			ecriture = ecritureDe(e),
			teintes = cadrage?.c ?? [v.fond];
		const page: Page = {
			d,
			c: { fond: v.fond, encre: v.encre, accent: v.accent },
			p: ecriture.police,
			capitales: ecriture.capitales,
			corps: ecriture.corps,
			photo,
			silhouette,
			cadrage: cadrage ?? VIDE,
			derriere: teintes.reduce((a, b, n) => melanger(a, b, 1 / (n + 1))),
			id,
		};
		if (photo && cadrage) {
			const Dessin = silhouette ? (PAGES[cle] ?? Nom) : Paraphe;
			dessin = <Dessin page={page} />;
		} else {
			dessin = (
				<Sans
					page={page}
					titre={Object.hasOwn(DESSINS, cle) ? enUneLigne(d, s.langue, s.grandTitre) : null}
				/>
			);
		}
	}
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox={`0 0 ${L} ${H}`}
			role="img"
			aria-label={`${titreComplet(e)}, ${d.date}, ${d.heure}, ${d.lieu}`}
		>
			<ContexteRetouches.Provider value={retouches}>
				{dessin}
				{edition && <Retires />}
			</ContexteRetouches.Provider>
		</svg>
	);
}
