/** Les modèles « Save the date » : mariages, dots, fiançailles. */
import type { Donnees } from "../../affiches/donnees.ts";
import { Coeur, COEUR, H, L } from "../../affiches/pieces.tsx";
import type { Lettrage as Lettres } from "../../affiches/pieces.tsx";
import { mesure } from "../../affiches/texte.ts";
import type { Police } from "../../affiches/texte.ts";
import {
	arrondi,
	Cadre,
	Cercle,
	Courbe,
	chiffres,
	contour,
	corpsPour,
	Decor,
	Degrade,
	deuxNoms,
	exempleDe,
	Fonte,
	Gris,
	jourMois,
	maj,
	Objet,
	Ombre,
	Paragraphe,
	PLEIN,
	Qui,
	Support,
	Tenant,
	Texte,
	useRetouche,
	Voile,
} from "./moteur.tsx";
import { SAVE_THE_DATE } from "./lettrages.ts";
import { partager } from "./mots.ts";
import type { Modele, Scene } from "./moteur.tsx";

/** Deux noms, et le signe qui les relie quand ce sont deux personnes. */
function noms(d: Donnees) {
	const [a, b] = deuxNoms(d);
	return { a, b, et: d.noms.length === 2 ? "&" : "" };
}
const paire = (d: Donnees) => {
	const { a, b, et } = noms(d);
	return [a, et, b].filter(Boolean).join(" ");
};
const date = (d: Donnees) => `${d.jour} ${d.mois} ${d.annee}`;
/** Le grand titre en trois mots : chacun a sa place, et le petit mot peut manquer. */
function Trio({
	s,
	a,
	the,
	b,
	casse = (t) => t,
	suite,
	...reste
}: {
	s: Scene;
	/** « Save the » sur la première ligne. */
	suite?: boolean;
	a: Mot;
	the?: Mot;
	b: Mot;
	casse?: (t: string) => string;
	[cle: string]: unknown;
}) {
	const { m } = s;
	return (
		<>
			<Texte {...a} {...reste}>
				{casse(suite ? [m.a, m.the].filter(Boolean).join(" ") : m.a)}
			</Texte>
			<Texte {...b} {...reste}>
				{casse(m.b)}
			</Texte>
			{the && m.the && (
				<Texte {...the} {...reste}>
					{m.the}
				</Texte>
			)}
		</>
	);
}
type Mot = Lettres & {
	x: number;
	y: number;
	l?: number;
	a?: "start" | "middle" | "end";
	tourne?: number;
	[cle: string]: unknown;
};
/** Un nom dont l'initiale est manuscrite et la suite en capitales serrées, comme « 𝓕RANCEL ». */
function Lettrines({
	liste,
	y,
	c,
	l,
	p,
	q,
	f,
}: {
	liste: Array<string>;
	y: number;
	c: number;
	l: number;
	/** Police de l'initiale, puis de la suite. */
	p: Police;
	q: Police;
	f: string;
}) {
	const sien = useRetouche(liste.join(" "), q, "nom"),
		bouts = liste.flatMap((t, n) =>
			t === "&"
				? [{ t, p, k: 1.05, apres: 0.16 }]
				: [
						{ t: t.charAt(0).toUpperCase(), p, k: 1.5, apres: -0.06 },
						{ t: maj(t.slice(1)), p: q, k: 1, apres: n < liste.length - 1 ? 0.16 : 0 },
					],
		);
	const large = (b: (typeof bouts)[number]) => mesure(b.t, b.p, b.k) + b.apres,
		total = bouts.reduce((n, b) => n + large(b), 0),
		corps = Math.min(c, l / total);
	const debut = (n: number) =>
		L / 2 + corps * (bouts.slice(0, n).reduce((x, b) => x + large(b), 0) - total / 2);
	if (!sien) {
		return null;
	}
	return sien.p !== q || sien.t !== liste.join(" ") ? (
		// Une autre police, ou un autre texte : le nom s'écrit d'une seule façon.
		<Tenant r={sien}>
			<Texte x={L / 2} y={y} p={sien.p} c={c * 1.25} f={f} l={l}>
				{sien.t}
			</Texte>
		</Tenant>
	) : (
		<Tenant r={sien}>
			{bouts.map((b, n) => (
				<Texte
					x={arrondi(debut(n))}
					y={y}
					p={b.p}
					c={arrondi(b.k * corps)}
					f={f}
					a="start"
					l={9999}
				>
					{b.t}
				</Texte>
			))}
		</Tenant>
	);
}

const Colonnade: Modele = ({ s }) => {
	const { d, id, m } = s,
		{ a, b, et } = noms(d);
	return (
		<>
			<Degrade id={`${id}r`} c={["#c21f10", "#5c0c07"]} sens="biais" />
			<Decor s={s} />
			<Trio
				s={s}
				casse={maj}
				a={{ x: 470, y: 330, p: "gloock", c: 300, l: 800, f: `url(#${id}r)` }}
				b={{ x: 610, y: 560, p: "gloock", c: 300, l: 800, f: `url(#${id}r)` }}
				the={{
					x: 300,
					y: 480,
					p: "mr-de-haviland",
					c: 330,
					f: "#c21f10",
					...contour("#ffffff", 26),
				}}
			/>
			<Qui p={s.un} x={530} haut={500} bas={H} tete={[250, 400]} large={960} />
			<Voile id={`${id}v`} c="#120c0a" y={1180} o={0.94} />
			<Objet n="alliances" x={1030} y={1730} l={270} h={150} tourne={-28} />
			<Texte x={560} y={1460} p="elsie-900" c={190} f="#fbf3bb" l={880}>
				{a}
			</Texte>
			<Texte x={et ? 610 : 560} y={1615} p="elsie-900" c={190} f="#fbf3bb" l={700}>
				{b}
			</Texte>
			{et && (
				<Coeur
					x={Math.max(110, 610 - Math.min(700, mesure(b, "elsie-900", 190)) / 2 - 78)}
					y={1560}
					t={104}
					fill="#d8201c"
				/>
			)}
			<Texte x={540} y={1722} p="mrs-saint-delafield" c={96} f="#ffffff" l={860}>
				{m.langue === "en" ? "Come and celebrate with us!" : "Venez célébrer avec nous !"}
			</Texte>
			<Texte x={540} y={1806} p="elsie-900" c={58} f="#fbf3bb" l={820}>
				{`${d.jourSemaine} ${chiffres(d, ".", true)}`}
			</Texte>
		</>
	);
};

const GrandsChiffres: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		jour = d.e.date.slice(8, 10),
		suite = maj([et, b].filter(Boolean).join(" ")),
		p = "cinzel-decorative" as Police;
	return (
		<>
			<Degrade
				id={`${id}n`}
				unite={[420, 1300]}
				c={[
					["#000000", 0],
					["#101010", 0.35],
					["#8d8d8d", 0.72, 0.8],
					["#ffffff", 1, 0],
				]}
			/>
			<radialGradient id={`${id}o`}>
				<stop stop-color="#f59a1c" />
				<stop offset="1" stop-color="#f59a1c" stop-opacity="0" />
			</radialGradient>
			<rect {...PLEIN} fill="#ffffff" />
			<Texte
				x={540}
				y={1230}
				p="playfair-display"
				c={corpsPour(jour, "playfair-display", 1180, 1240)}
				f={`url(#${id}n)`}
				l={1300}
				info="date"
			>
				{jour}
			</Texte>
			<Trio
				s={s}
				casse={maj}
				a={{ x: 290, y: 330, p, c: 150, l: 430, f: "#0c0c0c" }}
				b={{ x: 800, y: 330, p, c: 150, l: 430, f: "#0c0c0c" }}
				the={{ x: 548, y: 300, p: "mr-de-haviland", c: 150, f: "#0c0c0c" }}
			/>
			<Qui p={s.un} x={550} haut={440} bas={1500} tete={[240, 380]} large={1000} />
			<Voile id={`${id}v`} c="#ffffff" y={1040} fin={1400} />
			{[0, L].flatMap((x) =>
				[0, H].map((y) => <ellipse cx={x} cy={y} rx={430} ry={74} fill={`url(#${id}o)`} />),
			)}
			<Texte x={610} y={1420} p="gilda-display" c={128} f="#0c0c0c" l={680}>
				{maj(a)}
			</Texte>
			<Texte x={610} y={1560} p="gilda-display" c={150} f="#0c0c0c" l={680}>
				{suite}
			</Texte>
			<Objet
				n="bagues-noires"
				x={610 - Math.min(680, mesure(suite, "gilda-display", 150)) / 2 - 128}
				y={1480}
				l={210}
				h={193}
			/>
			<Support t={[chiffres(d, ":")]}>
				<rect x={320} y={1640} width={440} height={124} fill="#000000" />
			</Support>
			<Texte x={540} y={1724} p="marcellus" c={74} f="#ffffff" e={3}>
				{chiffres(d, ":")}
			</Texte>
		</>
	);
};

const Rideaux: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		p = "mr-de-haviland" as Police;
	return (
		<>
			<Decor s={s} />
			<filter id={`${id}h`} x="-20%" y="-20%" width="140%" height="140%">
				<feMorphology in="SourceAlpha" operator="dilate" radius="17" />
				<feGaussianBlur stdDeviation="9" result="h" />
				<feFlood flood-color="#ffffff" />
				<feComposite in2="h" operator="in" result="b" />
				<feMerge>
					<feMergeNode in="b" />
					<feMergeNode in="b" />
					<feMergeNode in="SourceGraphic" />
				</feMerge>
			</filter>
			<g filter={`url(#${id}h)`}>
				<Trio
					s={s}
					a={{ x: 540, y: 330, p, c: 340, l: 760, f: "#0b0706", ...contour("#0b0706", 5) }}
					the={{ x: 480, y: 440, p, c: 190, f: "#0b0706", ...contour("#0b0706", 4) }}
					b={{ x: 580, y: 620, p, c: 340, l: 760, f: "#0b0706", ...contour("#0b0706", 5) }}
				/>
			</g>
			<Qui p={s.un} x={540} haut={545} bas={1640} tete={[250, 380]} large={1000} />
			<Voile id={`${id}v`} c="#b04a32" y={1300} fin={1900} o={0.55} />
			<Lettrines
				liste={et ? [a, et, b] : [paire(d)]}
				y={1530}
				c={176}
				l={1010}
				p="mr-de-haviland"
				q="league-gothic"
				f="#ffffff"
			/>
			<Texte x={540} y={1654} p="bowlby-one" c={60} f="#ffffff" l={900}>
				{maj(date(d))}
			</Texte>
			<Paragraphe
				x={540}
				y={1736}
				p="league-gothic"
				c={62}
				f="#ffffff"
				l={900}
				n={2}
				i={1.12}
				t={maj([d.heure, d.lieu].filter(Boolean).join(" : "))}
			/>
		</>
	);
};

const Stores: Modele = ({ s }) => {
	const { d, id } = s,
		f = `url(#${id}o)`;
	return (
		<>
			<Degrade id={`${id}o`} c={["#c98f3a", "#ffe9b4", "#d9a14b"]} sens="biais" />
			<Decor s={s} />
			<Qui p={s.un} x={540} haut={330} bas={1700} tete={[260, 400]} large={1060} />
			<Voile id={`${id}v`} c="#060302" y={820} fin={1420} o={0.98} />
			<Trio
				s={s}
				a={{ x: 520, y: 1010, p: "mr-dafoe", c: 260, l: 760, f }}
				the={{ x: 330, y: 1190, p: "mr-dafoe", c: 190, f }}
				b={{ x: s.m.the ? 630 : 540, y: 1200, p: "mr-dafoe", c: 220, l: 620, f }}
			/>
			<path
				d="M300 1258C470 1238 640 1236 800 1250C650 1250 470 1258 330 1276C310 1278 290 1264 300 1258Z"
				fill={f}
			/>
			<Texte x={540} y={1400} p="gloock" c={118} f={f} l={960}>
				{maj(paire(d))}
			</Texte>
			<Texte x={540} y={1486} p="montserrat-500" c={42} f="#ffe9c4" e={6} l={560}>
				{maj(d.fete)}
			</Texte>
			<Support t={[maj(date(d))]}>
				<path d="M96 1471h130M854 1471h130" stroke="#d9a14b" stroke-width="3" />
			</Support>
			<Texte x={540} y={1600} p="montserrat-700" c={58} f="#ffe9c4" l={900}>
				{maj(date(d))}
			</Texte>
			<Texte x={540} y={1680} p="montserrat-700" c={50} f="#ffe9c4">
				{maj(d.heure)}
			</Texte>
			<Texte x={540} y={1764} p="montserrat-500" c={38} f="#e6c795" l={900}>
				{d.lieu}
			</Texte>
		</>
	);
};

/** Un cœur large de l, centré : son tracé, à mettre dans un transform. */
const coeurEn = (x: number, y: number, l: number) =>
	`translate(${arrondi(x - (l * 50) / 72)} ${arrondi(y - (l * 50) / 72)}) scale(${(l / 72).toFixed(3)})`;
const CoeurVert: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		vert = `url(#${id}g)`;
	return (
		<>
			<Degrade id={`${id}g`} c={["#a9c81c", "#6d8413", "#93b01a"]} sens="biais" />
			<Decor s={s} />
			<Degrade id={`${id}f`} c={["#1d2b1d", "#0d150f"]} />
			<path d={COEUR} transform={coeurEn(540, 940, 940)} fill={vert} />
			<path d={COEUR} transform={coeurEn(540, 938, 850)} fill={`url(#${id}f)`} />
			<clipPath id={`${id}c`}>
				<rect x="0" y="0" width={L} height="860" />
				<path d={COEUR} transform={coeurEn(540, 938, 850)} />
			</clipPath>
			<g clip-path={`url(#${id}c)`}>
				<Qui p={s.un} x={540} haut={300} bas={1400} tete={[230, 350]} large={820} />
			</g>
			<Coeur x={540} y={1282} t={210} fill={vert} />
			<Coeur x={170} y={340} t={100} fill={vert} />
			<Coeur x={905} y={470} t={62} fill={vert} />
			<Support t={[[s.m.a, s.m.the, s.m.b].filter(Boolean).join(" ")]}>
				<path d="M330 -7h420v66a34 34 0 0 1-34 34H364a34 34 0 0 1-34-34z" fill={vert} />
			</Support>
			<Texte x={540} y={66} p="bebas-neue" c={60} f="#ffffff" l={370}>
				{[s.m.a, s.m.the, s.m.b].filter(Boolean).join(" ")}
			</Texte>
			<Texte x={540} y={1486} p="michroma" c={78} f="#5e7212" l={880}>
				{a}
			</Texte>
			<Texte x={540} y={1538} p="montserrat-800" c={34} f="#5e7212">
				{et ? (s.m.langue === "en" ? "WEDS" : "ÉPOUSE") : ""}
			</Texte>
			<Texte x={540} y={1622} p="michroma" c={78} f="#5e7212" l={880}>
				{b}
			</Texte>
			<Support t={[maj(`${d.date} | ${d.heure}`)]}>
				<rect x="-4" y="1668" width={L + 8} height="82" fill={vert} />
			</Support>
			<Texte x={540} y={1724} p="montserrat-700" c={42} f="#ffffff" l={1000}>
				{maj(`${d.date} | ${d.heure}`)}
			</Texte>
			<Paragraphe
				x={540}
				y={1796}
				p="montserrat-600"
				c={34}
				f="#4c5c10"
				l={860}
				n={2}
				i={1.2}
				t={maj(d.lieu)}
			/>
		</>
	);
};

const Arche: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d);
	return (
		<>
			<Decor s={s} />
			<Ombre id={`${id}l`} r={16} c="#c9a4ff" o={0.9} />
			<Degrade id={`${id}b`} c={["#ffffff", "#e4d1ff"]} />
			<Qui p={s.un} x={540} haut={430} bas={1620} tete={[230, 350]} large={960} />
			<Voile id={`${id}w`} c="#8a5cc0" y={900} fin={1300} o={0.45} />
			<Voile id={`${id}v`} c="#0f0620" y={1180} fin={1620} o={0.97} />
			<g filter={`url(#${id}l)`}>
				<Texte x={540} y={1190} p="gloock" c={250} f={`url(#${id}b)`} l={860}>
					{s.m.a}
				</Texte>
				<Texte x={540} y={1300} p="gloock" c={104} f="#ffffff" l={760}>
					{[s.m.the, s.m.b].filter(Boolean).join(" ")}
				</Texte>
				<path
					d="M250 1330Q540 1420 830 1330Q540 1396 250 1330Z"
					fill="#ffffff"
					stroke="#ffffff"
					stroke-width="5"
				/>
			</g>
			<g transform="rotate(11 190 1500)">
				<Cadre p={s.deux} x={104} y={1392} l={172} h={196} />
				<Objet n="cadre-baroque" x={190} y={1490} l={262} h={301} />
			</g>
			<g transform="rotate(-7 176 1716)">
				<Cadre p={s.un} x={104} y={1636} l={144} h={164} serre={1.25} />
				<Objet n="cadre-baroque" x={176} y={1718} l={220} h={253} />
			</g>
			<Texte x={660} y={1530} p="leckerli-one" c={118} f="#ffffff" l={600}>
				{a}
			</Texte>
			<Texte x={et ? 706 : 660} y={1652} p="leckerli-one" c={118} f="#ffffff" l={520}>
				{b}
			</Texte>
			{et && (
				<Objet
					n="alliances"
					x={Math.max(380, 706 - Math.min(520, mesure(b, "leckerli-one", 118)) / 2 - 62)}
					y={1616}
					l={92}
					h={51}
				/>
			)}
			<Texte x={660} y={1736} p="montserrat-700" c={40} f="#ffffff" e={6} l={640}>
				{maj(date(d))}
			</Texte>
			<Paragraphe
				x={660}
				y={1792}
				p="montserrat-500"
				c={32}
				f="#e8dcff"
				l={620}
				n={2}
				i={1.25}
				t={[d.heure, d.lieu].filter(Boolean).join(" · ")}
			/>
		</>
	);
};

/** Les photos des trois cadres : milieu, largeur, hauteur, inclinaison. */
const TROIS_CADRES = [
	{ x: 933, y: 411, l: 160, h: 200, de: -7, deux: true },
	{ x: 177, y: 467, l: 74, h: 98, de: 15, deux: false },
	{ x: 188, y: 989, l: 228, h: 300, de: -7, deux: true },
];
const CadresOr: Modele = ({ s }) => {
	const { d, id, m } = s,
		titre = useRetouche(m.titre, "damion", "titre"),
		// Le lettrage dit « Save The Date ». Un autre titre, ou une autre police, s'écrit sur deux lignes.
		lettrage = titre?.t.toLowerCase() === "save the date" && titre.p === "damion",
		[haut, bas] = titre ? partager(titre.t, 2) : [];
	return (
		<>
			<Degrade
				id={`${id}t`}
				unite={[130, 400]}
				c={[
					["#fbd512", 0],
					["#fbbe08", 0.45],
					["#f69a14", 1],
				]}
			/>
			<Degrade id={`${id}n`} c={["#f0a50c", "#d97f06"]} />
			<Ombre id={`${id}s`} x={2} y={5} r={5} c="#8a6a2c" o={0.22} />
			{exempleDe(s) === "larissa-et-cedric" ? (
				<image href={`${s.decor}-exemple.webp`} {...PLEIN} />
			) : (
				<>
					<Decor s={s} />
					{TROIS_CADRES.map((c) => (
						<g transform={`rotate(${c.de} ${c.x} ${c.y})`}>
							<Cadre
								p={c.deux ? s.deux : s.un}
								x={c.x - c.l / 2}
								y={c.y - c.h / 2}
								l={c.l}
								h={c.h}
								serre={1.1}
							/>
						</g>
					))}
					<Decor s={s} avant />
					<Fonte id={`${id}m`} y={1200} fin={1352} />
					<g mask={`url(#${id}m)`}>
						<Qui p={s.un} x={560} haut={434} bas={1356} tete={[215, 380]} large={860} />
					</g>
				</>
			)}
			{titre && (
				<Tenant r={titre}>
					<g filter={`url(#${id}s)`}>
						{lettrage ? (
							<path d={SAVE_THE_DATE} fill={`url(#${id}t)`} />
						) : (
							[haut, bas].map((t, n) => (
								<Texte
									x={520}
									y={bas ? [232, 384][n] : 320}
									p={titre.p}
									c={bas ? [150, 190][n] : 220}
									f={`url(#${id}t)`}
									l={560}
								>
									{t ?? ""}
								</Texte>
							))
						)}
					</g>
				</Tenant>
			)}
			<Texte x={540} y={1530} p="damion" c={170} f={`url(#${id}n)`} l={960}>
				{paire(d)}
			</Texte>
			<Texte x={540} y={1652} p="montserrat-600" c={42} f="#6b4408" e={6} l={920}>
				{maj(d.date)}
			</Texte>
			<path d="M440 1690H640" stroke="#f0a50c" stroke-width="3" />
			<Texte x={540} y={1754} p="montserrat-500" c={38} f="#6b4408" l={920}>
				{[d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Palmiers: Modele = ({ s }) => {
	const { d, id } = s,
		en = s.m.langue === "en",
		p = "la-belle-aurore" as Police;
	return (
		<>
			<Decor s={s} />
			<Trio
				s={s}
				suite
				a={{ x: 440, y: 260, p, c: 200, l: 640, f: "#141a12" }}
				b={{ x: 590, y: 470, p, c: 250, l: 640, f: "#141a12" }}
			/>
			<path
				d="M860 330C780 250 770 150 830 140C880 132 890 190 872 236C900 160 990 140 1000 200C1008 260 920 320 846 372"
				fill="none"
				stroke="#141a12"
				stroke-width="6"
				stroke-linecap="round"
				transform="translate(34 6)"
			/>
			<Qui p={s.un} x={540} haut={460} bas={1560} tete={[240, 370]} large={960} />
			<Voile id={`${id}v`} c="#0d2410" y={1120} fin={1560} o={0.9} />
			<Texte x={540} y={1430} p="sacramento" c={210} f="#ffffff" l={980}>
				{paire(d)}
			</Texte>
			<Texte x={540} y={1524} p="open-sans" c={66} f="#f2ea1d" l={800} font-style="italic">
				{d.fete}
			</Texte>
			<path d="M552 1580v190" stroke="#dfe9d4" stroke-width="3" />
			<Texte x={520} y={1604} p="open-sans" c={30} f="#c9d8a8" a="end">
				{en ? "VENUE" : "LIEU"}
			</Texte>
			<Paragraphe
				x={520}
				y={1656}
				a="end"
				p="montserrat-700"
				c={44}
				f="#ffffff"
				l={440}
				n={3}
				i={1.15}
				t={d.lieu}
			/>
			<Texte x={584} y={1604} p="open-sans" c={30} f="#c9d8a8" a="start">
				DATE
			</Texte>
			<Texte x={584} y={1656} p="montserrat-700" c={44} f="#ffffff" a="start" l={430}>
				{date(d)}
			</Texte>
			<Texte x={584} y={1712} p="open-sans" c={30} f="#c9d8a8" a="start">
				{en ? "TIME" : "HEURE"}
			</Texte>
			<Texte x={584} y={1764} p="montserrat-700" c={44} f="#ffffff" a="start">
				{d.heure}
			</Texte>
		</>
	);
};

const Escaliers: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		rouge = "#e3141c",
		p = "kaushan" as Police;
	return (
		<>
			<Decor s={s} />
			<Fonte id={`${id}m`} y={330} fin={620} />
			<Qui
				p={s.deux}
				x={30}
				haut={20}
				bas={900}
				tete={[270, 330]}
				large={760}
				opacite={0.34}
				masque={`url(#${id}m)`}
			/>
			<Qui
				p={s.un}
				x={1050}
				haut={20}
				bas={900}
				tete={[270, 330]}
				large={760}
				opacite={0.34}
				masque={`url(#${id}m)`}
			/>
			<Trio
				s={s}
				a={{ x: 510, y: 290, p, c: 230, l: 560, f: rouge, tourne: -8 }}
				b={{ x: 580, y: 560, p, c: 250, l: 620, f: rouge, tourne: -8 }}
			/>
			<Texte x={600} y={372} p="montserrat-600" c={80} f="#111111" tourne={-8}>
				{maj(s.m.the)}
			</Texte>
			<Qui p={s.un} x={540} haut={530} bas={1520} tete={[240, 360]} large={960} />
			<Voile id={`${id}v`} c="#f3e2bd" y={1200} fin={1480} o={0.96} />
			{et ? (
				<>
					<Texte x={432} y={1500} p="federo" c={150} f="#0c0c0c" a="end" l={400}>
						{a}
					</Texte>
					<Texte x={648} y={1500} p="federo" c={150} f="#0c0c0c" a="start" l={400}>
						{b}
					</Texte>
					<Ombre id={`${id}o`} y={8} r={8} c="#7a0006" o={0.45} />
					<g filter={`url(#${id}o)`}>
						<Coeur x={540} y={1458} t={176} fill={rouge} />
					</g>
					<Texte x={540} y={1474} p="great-vibes" c={64} f="#ffffff">
						{s.m.langue === "en" ? "And" : "et"}
					</Texte>
				</>
			) : (
				<Texte x={540} y={1500} p="federo" c={160} f="#0c0c0c" l={960}>
					{paire(d)}
				</Texte>
			)}
			<Support t={[maj(date(d))]}>
				<path d="M180 1580h720M180 1680h720" stroke="#6b5a35" stroke-width="2" />
			</Support>
			<Texte x={540} y={1648} p="montserrat-500" c={50} f="#151515" l={700}>
				{maj(date(d))}
			</Texte>
			<Paragraphe
				x={540}
				y={1742}
				p="montserrat-500"
				c={38}
				f="#151515"
				l={640}
				n={2}
				i={1.3}
				t={[d.heure, d.lieu].filter(Boolean).join(" · ")}
			/>
		</>
	);
};

const NoirBlanc: Modele = ({ s }) => {
	const { d, id } = s,
		p = "kaushan" as Police;
	return (
		<>
			<filter id={`${id}g`} color-interpolation-filters="sRGB">
				<feColorMatrix type="saturate" values="0" />
				<feGaussianBlur stdDeviation="20" />
			</filter>
			<Gris id={`${id}n`} />
			<Ombre id={`${id}l`} r={15} c="#ffffff" o={0.85} />
			<rect {...PLEIN} fill="#1a1a1a" />
			<g opacity=".6">
				<Cadre p={s.un} x={-40} y={-40} l={1160} h={1500} gris={`url(#${id}g)`} />
			</g>
			<Cadre p={s.un} x={130} y={70} l={820} h={1330} r={110} gris={`url(#${id}n)`} serre={0.95} />
			<Voile id={`${id}v`} c="#000000" y={760} fin={1420} o={1} />
			<g filter={`url(#${id}l)`}>
				<Trio
					s={s}
					a={{ x: 510, y: 1230, p, c: 230, l: 640, f: "#ffffff", tourne: -9 }}
					b={{ x: 560, y: 1500, p, c: 260, l: 700, f: "#ffffff", tourne: -9 }}
				/>
				<Texte x={560} y={1300} p="marcellus" c={66} f="#ffffff" tourne={-9}>
					{maj(s.m.the)}
				</Texte>
			</g>
			<Objet n="petale" x={850} y={1230} l={74} h={79} />
			<Objet n="petale-2" x={150} y={1390} l={72} h={52} />
			<Objet n="petale" x={90} y={840} l={40} h={43} tourne={50} />
			<Objet n="petale-2" x={985} y={1530} l={116} h={84} opacity=".7" />
			<Objet n="petale" x={70} y={1590} l={46} h={49} tourne={-40} />
			<Texte x={540} y={1690} p="marcellus" c={84} f="#ffffff" e={2} l={960}>
				{maj(paire(d))}
			</Texte>
			<Texte x={540} y={1782} p="marcellus" c={46} f="#d7d7d7" e={4} l={900}>
				{date(d)}
			</Texte>
		</>
	);
};

const SignatureVerte: Modele = ({ s }) => {
	const { d, id } = s,
		f = `url(#${id}g)`,
		p = "mrs-saint-delafield" as Police,
		noms_ = maj(paire(d)),
		ligne = `${maj(jourMois(d))} · ${maj(jourMois(d))} · `;
	return (
		<>
			<Degrade id={`${id}g`} unite={[1120, 1720]} c={["#f7fbb0", "#a4c51e", "#6d9a12"]} />
			<Decor s={s} />
			<Qui p={s.un} x={540} haut={190} bas={1700} tete={[270, 420]} large={1080} />
			<Voile id={`${id}v`} c="#050505" y={900} fin={1560} o={0.95} />
			<Cercle
				id={`${id}c`}
				cx={190}
				cy={190}
				r={108}
				etendue={340}
				p="montserrat-800"
				c={34}
				f="#ffffff"
			>
				{ligne}
			</Cercle>
			<Texte x={190} y={210} p="montserrat-900" c={58} f="#ffffff" l={170}>
				{d.annee}
			</Texte>
			<Trio
				s={s}
				a={{ x: 440, y: 1270, p, c: 400, l: 800, f }}
				the={{ x: 290, y: 1470, p, c: 280, f }}
				b={{ x: s.m.the ? 640 : 560, y: 1500, p, c: 400, l: s.m.the ? 700 : 900, f }}
			/>
			<Objet n="coeur-flou" x={110} y={1120} l={104} h={96} />
			<Objet n="coeur-flou" x={650} y={1330} l={92} h={85} tourne={18} />
			<Objet n="coeur-flou" x={950} y={420} l={60} h={55} tourne={12} />
			<Courbe
				id={`${id}a`}
				trace="M200 1590Q540 1840 880 1590"
				long={760}
				p="bebas-neue"
				c={104}
				e={3}
				f="#ffffff"
			>
				{noms_}
			</Courbe>
			<Texte x={540} y={1826} p="montserrat-600" c={38} f="#e7efc6" l={900}>
				{[d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const OrangeBrule: Modele = ({ s }) => {
	const { d, id } = s,
		f = `url(#${id}o)`,
		p = "mr-dafoe" as Police;
	return (
		<>
			<Degrade id={`${id}o`} c={["#ffe27a", "#e9a412", "#ffd34a", "#c07c0a"]} sens="biais" />
			<Ombre id={`${id}l`} r={9} c="#ffdf8a" o={0.9} />
			<Decor s={s} />
			<Qui p={s.deux} x={170} haut={130} bas={1500} tete={[380, 520]} large={1100} opacite={0.28} />
			<Qui p={s.un} x={580} haut={330} bas={1660} tete={[270, 410]} large={1000} />
			<Voile id={`${id}v`} c="#2a0f03" y={900} fin={1700} o={0.94} />
			<Objet n="tissu" x={920} y={150} l={330} h={298} />
			<Objet n="coeur-flou" x={60} y={1640} l={180} h={165} tourne={-14} opacity=".9" />
			<g filter={`url(#${id}l)`}>
				<Texte x={500} y={150} p="michroma" c={62} f="#fff3c9" l={760}>
					{maj(paire(d))}
				</Texte>
			</g>
			<Trio
				s={s}
				a={{ x: 560, y: 1290, p, c: 340, l: 820, f }}
				the={{ x: 236, y: 1440, p, c: 130, f }}
				b={{ x: 620, y: 1530, p, c: 330, l: 780, f }}
			/>
			<Texte x={540} y={1690} p="michroma" c={50} f="#ffffff" l={940}>
				{maj(date(d))}
			</Texte>
			<Texte x={540} y={1776} p="outfit-400" c={42} f="#ffe3bd" l={940}>
				{[d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const LoveStory: Modele = ({ s }) => {
	const { d, id } = s;
	return (
		<>
			<Gris id={`${id}n`} />
			<Decor s={s} />
			<Texte x={540} y={190} p="cinzel" c={52} f="#ffffff" e={34} l={860}>
				{maj(s.m.ouverture)}
			</Texte>
			<Qui
				p={s.un}
				x={540}
				haut={330}
				bas={1640}
				tete={[250, 390]}
				large={1040}
				filtre={`url(#${id}n)`}
			/>
			<Voile id={`${id}v`} c="#141414" y={860} fin={1560} o={0.96} />
			<Texte x={410} y={1180} p="cinzel" c={210} f="#ffffff" a="start" l={620}>
				{maj(s.m.a)}
			</Texte>
			<Texte x={410} y={1350} p="cinzel" c={210} f="#ffffff" a="start" l={620}>
				{maj(s.m.b)}
			</Texte>
			<Texte x={300} y={1330} p="mr-de-haviland" c={300} f="#f4e51b">
				{s.m.the}
			</Texte>
			<Texte x={540} y={1462} p="cinzel" c={58} f="#ffffff" l={900}>
				{maj(date(d))}
			</Texte>
			<Texte x={540} y={1530} p="cinzel" c={34} f="#cfcfcf" l={900}>
				{maj([d.heure, d.lieu].filter(Boolean).join(" · "))}
			</Texte>
			<Objet n="ornement" x={540} y={1610} l={760} h={47} />
			<Texte x={540} y={1740} p="cinzel" c={88} f="#ffffff" l={960}>
				{maj(paire(d))}
			</Texte>
		</>
	);
};

const Vignettes: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		p = "leckerli-one" as Police,
		blanc = { ...contour("#f3d9d2", 5) };
	return (
		<>
			<Decor s={s} />
			<Qui p={s.un} x={520} haut={90} bas={1500} tete={[290, 440]} large={1080} />
			<Voile id={`${id}v`} c="#3a0202" y={680} fin={1380} o={0.97} />
			<Objet n="coeur-flou" x={80} y={840} l={190} h={175} tourne={-16} />
			<Objet n="coeur-flou" x={1050} y={1400} l={170} h={156} tourne={14} />
			{[
				{ q: s.deux, y: 800, x: 905, r: 8, z: 1 },
				{ q: s.un, y: 1010, x: 872, r: 6, z: 1.35 },
				{ q: s.deux, y: 1220, x: 836, r: 9, z: 1.2 },
			].map((v) => (
				<g transform={`rotate(${v.r} ${v.x} ${v.y})`}>
					<Cadre
						p={v.q}
						x={v.x - 84}
						y={v.y - 98}
						l={168}
						h={196}
						r={18}
						bord="#f08a6a"
						epais={4}
						serre={v.z}
					/>
				</g>
			))}
			<Objet n="feuilles-haut" x={500} y={870} l={230} h={177} />
			<Trio
				s={s}
				a={{ x: 420, y: 1060, p, c: 210, l: 560, f: "#ffffff", tourne: -5, ...blanc }}
				b={{ x: 480, y: 1250, p, c: 220, l: 600, f: "#ffffff", tourne: -5, ...blanc }}
				the={{ x: 176, y: 1170, p, c: 92, f: "#ffffff", tourne: -8 }}
			/>
			<Objet n="feuilles-bas" x={420} y={1360} l={250} h={199} />
			<Texte x={et ? 260 : 540} y={1590} p="sacramento" c={190} f="#ffffff" l={et ? 420 : 960}>
				{et ? a : paire(d)}
			</Texte>
			{et && (
				<>
					<Objet n="alliances" x={540} y={1540} l={124} h={69} />
					<Texte x={820} y={1590} p="sacramento" c={190} f="#ffffff" l={420}>
						{b}
					</Texte>
				</>
			)}
			<Support t={[d.date, [d.heure, d.lieu].filter(Boolean).join(" · ")]}>
				<path d="M120 1672h840M120 1770h840" stroke="#ffffff" stroke-width="2" opacity=".5" />
			</Support>
			<Texte x={540} y={1738} p="montserrat-700" c={48} f="#ffffff" l={840}>
				{d.date}
			</Texte>
			<Texte x={540} y={1826} p="montserrat-500" c={36} f="#ffd9cf" l={900}>
				{[d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const RosesGrises: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		p = "square-peg" as Police,
		[i, j] = [a.charAt(0).toUpperCase(), b.charAt(0).toUpperCase()],
		creme = "#f3e7b2";
	return (
		<>
			<Degrade id={`${id}f`} c={["#6e6967", "#8f8782", "#75706d"]} />
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<Objet n="rose-floue-g" x={1010} y={120} l={230} h={420} miroir opacity=".85" />
			<Objet n="rose-floue-g" x={42} y={560} l={150} h={410} />
			<Objet n="ginkgo-haut" x={660} y={120} l={200} h={257} />
			<Objet n="ginkgo-bas" x={330} y={400} l={200} h={252} opacity=".9" />
			<Trio
				s={s}
				a={{ x: 430, y: 270, p, c: 270, l: 560, f: "#ffffff" }}
				the={{ x: 440, y: 380, p, c: 130, f: "#ffffff" }}
				b={{ x: 720, y: 430, p, c: 270, l: 560, f: "#ffffff" }}
			/>
			<Support t={[maj(date(d))]}>
				<path d="M330 478h420M330 552h420" stroke={creme} stroke-width="2" />
			</Support>
			<Texte x={540} y={530} p="montserrat-600" c={42} f={creme} l={400}>
				{maj(date(d))}
			</Texte>
			<Qui p={s.un} x={540} haut={610} bas={H} tete={[290, 450]} large={1180} />
			<Voile id={`${id}v`} c="#1c191a" y={1280} fin={1800} o={0.75} />
			<path d="M190 1927a350 350 0 0 1 700 0z" fill="#3a3737" opacity=".86" />
			<Courbe
				id={`${id}a`}
				trace="M166 1790a392 392 0 0 1 748 0"
				long={820}
				p="cinzel-decorative"
				c={58}
				e={4}
				f={creme}
			>
				{maj(s.m.langue === "en" ? "Welcome to our wedding" : "Bienvenue à notre fête")}
			</Courbe>
			{et ? (
				<>
					<Texte x={425} y={1780} p="gloock" c={190} f={creme}>
						{i}
					</Texte>
					<Texte x={655} y={1780} p="gloock" c={190} f={creme}>
						{j}
					</Texte>
					<path d="M540 1650v150" stroke={creme} stroke-width="3" />
				</>
			) : (
				<Texte x={540} y={1780} p="gloock" c={190} f={creme}>
					{i}
				</Texte>
			)}
			<Texte x={540} y={1838} p="cinzel" c={44} f="#ffffff" e={2} l={500}>
				{maj(paire(d))}
			</Texte>
			<Objet n="rose-floue-g" x={50} y={1740} l={230} h={480} tourne={18} />
		</>
	);
};

const VilleRoses: Modele = ({ s }) => {
	const { d, id } = s,
		noir = "#18181a",
		p = "gloock" as Police,
		cote = maj(paire(d)).replaceAll(" ", " "),
		filet = {
			p: "outfit-400" as Police,
			c: 26,
			f: "#3b3d42",
			e: 12,
			l: 620,
		};
	return (
		<>
			<Gris id={`${id}n`} />
			<Decor s={s} />
			<Trio
				s={s}
				a={{ x: 540, y: 270, p, c: 240, l: 620, f: noir }}
				the={{ x: 540, y: 340, p, c: 92, f: noir }}
				b={{ x: 540, y: 560, p, c: 240, l: 620, f: noir }}
				casse={(t) => (t === s.m.b ? t.toLowerCase() : t)}
			/>
			<path
				d="M690 330C770 330 790 400 700 408C590 418 460 330 400 352C350 370 380 420 430 400"
				fill="none"
				stroke={noir}
				stroke-width="7"
				stroke-linecap="round"
			/>
			<Objet n="rose-bas" x={245} y={410} l={76} h={249} />
			<Objet n="rose-haut" x={845} y={410} l={76} h={255} />
			<Texte x={140} y={400} {...filet} tourne={-90}>
				{cote}
			</Texte>
			<Texte x={950} y={400} {...filet} tourne={90}>
				{cote}
			</Texte>
			<Texte x={540} y={652} p="outfit-400" c={54} f={noir} e={3} l={760}>
				{maj(jourMois(d))}
			</Texte>
			<Texte x={540} y={706} p="outfit-400" c={42} f={noir} l={760}>
				{`${d.annee} · ${d.heure}`}
			</Texte>
			<Qui
				p={s.un}
				x={550}
				haut={790}
				bas={H}
				tete={[260, 390]}
				large={1080}
				filtre={`url(#${id}n)`}
			/>
			<Voile id={`${id}v`} c="#0c0c0e" y={1330} fin={1900} o={0.92} />
			<Courbe
				id={`${id}a`}
				trace="M150 1730Q540 1540 930 1730"
				long={800}
				p="outfit-400"
				c={74}
				e={12}
				f="#ffffff"
			>
				{maj(paire(d))}
			</Courbe>
			<Paragraphe
				x={540}
				y={1776}
				p="outfit-400"
				c={40}
				f="#e6e6ea"
				l={700}
				n={2}
				i={1.25}
				t={d.lieu}
			/>
		</>
	);
};

const Foret: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		p = "gloock" as Police;
	return (
		<>
			<Decor s={s} />
			<Trio
				s={s}
				a={{ x: 540, y: 270, p, c: 230, l: 600, f: "#ffffff" }}
				the={{ x: 540, y: 340, p, c: 88, f: "#ffffff" }}
				b={{ x: 540, y: 550, p, c: 230, l: 600, f: "#ffffff" }}
				casse={(t) => (t === s.m.b ? t.toLowerCase() : t)}
			/>
			<path
				d="M690 330C770 330 790 400 700 408C590 418 460 330 400 352C350 370 380 420 430 400"
				fill="none"
				stroke="#ffffff"
				stroke-width="7"
				stroke-linecap="round"
			/>
			<Objet n="branche-g" x={240} y={390} l={92} h={204} />
			<Objet n="branche-d" x={842} y={390} l={86} h={211} />
			<Qui p={s.un} x={540} haut={600} bas={1760} tete={[250, 380]} large={1000} />
			<Voile id={`${id}v`} c="#14240a" y={1120} fin={1620} o={0.97} />
			<Texte x={540} y={1540} p="gilda-display" c={126} f="#ffffff" e={4} l={940}>
				{maj(a)}
			</Texte>
			<Texte x={540} y={1670} p="gilda-display" c={126} f="#ffffff" e={4} l={940}>
				{maj([et, b].filter(Boolean).join(" "))}
			</Texte>
			<Texte x={540} y={1764} p="gilda-display" c={58} f="#e9f0dc" e={6}>
				{chiffres(d)}
			</Texte>
			<Texte x={540} y={1830} p="gilda-display" c={36} f="#c8d6b2" l={900}>
				{[d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Tuile = ({ x, y, t }: { x: number; y: number; t: Array<string> }) => (
	<Support t={t}>
		<rect x={x} y={y} width="134" height="118" rx="28" fill="#c9c7c7" opacity=".94" />
		{t.map((u, n) => (
			<Texte
				x={x + 67}
				y={t.length > 1 ? y + 52 + n * 48 : y + 82}
				p="archivo-black"
				c={t.length > 1 ? 50 : 66}
				f="#141414"
				info="date"
			>
				{u}
			</Texte>
		))}
	</Support>
);
const Coeurs3d: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		p = "kaushan" as Police,
		sous = d.couleurs.slice(0, 3);
	return (
		<>
			<Gris id={`${id}n`} />
			<Degrade id={`${id}f`} c={["#c9c9cb", "#a9a9ac", "#7c7c80", "#232325"]} />
			<Degrade id={`${id}g`} c={["#dcdcde", "#9d9da1"]} />
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<path d="M96 1927V560a444 444 0 0 1 888 0v1367z" fill={`url(#${id}g)`} opacity=".75" />
			<path
				d="M170 1927V570a370 370 0 0 1 740 0v1357z"
				fill="none"
				stroke="#ffffff"
				stroke-width="16"
				opacity=".35"
			/>
			<Qui
				p={s.deux}
				x={210}
				haut={70}
				bas={1100}
				tete={[330, 440]}
				large={760}
				opacite={0.34}
				filtre={`url(#${id}n)`}
			/>
			<Qui
				p={s.un}
				x={760}
				haut={-20}
				bas={900}
				tete={[320, 420]}
				large={740}
				opacite={0.3}
				filtre={`url(#${id}n)`}
			/>
			<Ombre id={`${id}o`} x={4} y={10} r={10} c="#3a3a3a" o={0.55} />
			<g filter={`url(#${id}o)`}>
				<Trio
					s={s}
					a={{ x: 500, y: 410, p, c: 260, l: 640, f: "#ffffff", tourne: -9 }}
					b={{ x: 560, y: 730, p, c: 300, l: 760, f: "#ffffff", tourne: -9 }}
				/>
				<Texte x={600} y={490} p="montserrat-700" c={92} f="#ffffff" tourne={-9}>
					{maj(s.m.the)}
				</Texte>
			</g>
			<Objet n="coeur-3d" x={945} y={170} l={220} h={229} />
			<Objet n="coeur-3d" x={150} y={640} l={150} h={156} tourne={-20} />
			<Qui p={s.un} x={540} haut={690} bas={1740} tete={[240, 370]} large={980} />
			<Objet n="coeur-3d" x={900} y={1010} l={130} h={135} tourne={14} />
			<Voile id={`${id}v`} c="#101012" y={1240} fin={1660} o={0.95} />
			<Support t={[et ? `${maj(a)} &` : maj(paire(d)), et ? maj(b) : ""]}>
				<circle cx="540" cy="1330" r="112" fill="#d3101a" stroke="#ffffff" stroke-width="8" />
			</Support>
			<Texte x={540} y={et ? 1318 : 1342} p="montserrat-800" c={46} f="#ffffff" l={190}>
				{et ? `${maj(a)} &` : maj(paire(d))}
			</Texte>
			<Texte x={540} y={1372} p="montserrat-800" c={46} f="#ffffff" l={190}>
				{et ? maj(b) : ""}
			</Texte>
			<Texte x={90} y={1510} p="montserrat-800" c={46} f="#ffffff" a="start" l={440}>
				{maj(d.fete)}
			</Texte>
			<Tuile x={90} y={1536} t={[d.e.date.slice(8, 10)]} />
			<Tuile x={242} y={1536} t={[d.numeroMois]} />
			<Tuile x={394} y={1536} t={[d.annee.slice(0, 2), d.annee.slice(2)]} />
			<Texte x={580} y={1510} p="montserrat-800" c={42} f="#ffffff" a="start" l={430}>
				{maj(d.heure)}
			</Texte>
			<Paragraphe
				x={580}
				y={1568}
				a="start"
				p="montserrat-600"
				c={38}
				f="#ffffff"
				l={420}
				n={3}
				i={1.2}
				t={maj(d.lieu)}
			/>
			{sous.length > 0 && (
				<>
					<Texte x={90} y={1738} p="montserrat-800" c={38} f="#ffffff" a="start">
						Dress code
					</Texte>
					{sous.map((c, n) => (
						<rect
							x={346 + n * 118}
							y={1708}
							width="104"
							height="38"
							rx="19"
							fill={c}
							stroke="#ffffff"
							stroke-width="2"
						/>
					))}
				</>
			)}
		</>
	);
};

/** Une pastille de date entre l'heure et le jour, sur un filet arrondi. */
const Agenda = ({
	d,
	y,
	c,
	fond,
	p,
	q,
}: {
	d: Donnees;
	y: number;
	c: string;
	fond: string;
	p: Police;
	q: Police;
}) => (
	<>
		<Support t={[maj(d.mois), d.jour, d.annee, maj(d.jourSemaine)]}>
			<rect
				x="250"
				y={y - 46}
				width="580"
				height="92"
				rx="46"
				fill="none"
				stroke={c}
				stroke-width="4"
			/>
			<rect x="452" y={y - 86} width="176" height="172" rx="34" fill={fond} />
		</Support>
		<Texte x={540} y={y - 32} p={q} c={46} f="#ffffff" l={150}>
			{maj(d.mois)}
		</Texte>
		<Texte x={540} y={y + 26} p={q} c={62} f="#ffffff" l={150}>
			{d.jour}
		</Texte>
		<Texte x={540} y={y + 70} p={q} c={42} f="#ffffff" l={150}>
			{d.annee}
		</Texte>
		<Texte x={352} y={y + 14} p={p} c={40} f={c} l={176}>
			{maj(d.jourSemaine)}
		</Texte>
		<Texte x={728} y={y + 14} p={p} c={40} f={c} l={176}>
			{maj(d.heure)}
		</Texte>
	</>
);

const PiluleRouge: Modele = ({ s }) => {
	const { d, id } = s,
		rouge = "#d81920",
		p = "sacramento" as Police;
	return (
		<>
			<Decor s={s} />
			<rect
				x="150"
				y="76"
				width="780"
				height="1760"
				rx="390"
				fill="none"
				stroke={rouge}
				stroke-width="13"
			/>
			<image
				href="/modeles/pilule-rouge.webp"
				{...PLEIN}
				clip-path={`url(#${id}c)`}
				style="mix-blend-mode:multiply"
			/>
			<clipPath id={`${id}c`}>
				<rect x="650" y="0" width="430" height="200" />
				<rect x="0" y="0" width="256" height="500" />
				<rect x="0" y="1690" width="330" height="230" />
			</clipPath>
			<Texte x={925} y={144} p="league-gothic" c={48} f="#ffffff" l={180}>
				{maj(d.fete)}
			</Texte>
			<Trio
				s={s}
				a={{ x: 480, y: 250, p: "mr-dafoe", c: 170, l: 430, f: rouge }}
				the={{ x: 430, y: 330, p: "mr-dafoe", c: 84, f: "#141414" }}
				b={{ x: 610, y: 390, p: "mr-dafoe", c: 170, l: 430, f: rouge }}
			/>
			<clipPath id={`${id}p`}>
				<rect x="156" y="0" width="768" height="1400" />
			</clipPath>
			<g clip-path={`url(#${id}p)`}>
				<Qui p={s.un} x={540} haut={430} bas={1330} tete={[220, 330]} large={760} />
			</g>
			<Degrade
				id={`${id}b`}
				unite={[1020, 1230]}
				c={[
					["#ffffff", 0, 0],
					["#ffffff", 1, 1],
				]}
			/>
			<rect x="158" y="1020" width="764" height="420" fill={`url(#${id}b)`} />
			<path
				d="M330 1390C190 1290 170 1190 236 1156C290 1130 330 1170 336 1214C350 1164 420 1132 462 1176C500 1220 440 1310 330 1390C470 1330 620 1420 860 1372"
				fill="none"
				stroke={rouge}
				stroke-width="11"
				stroke-linecap="round"
			/>
			<Texte x={640} y={1300} p={p} c={150} f={rouge} l={520}>
				{paire(d)}
			</Texte>
			<Paragraphe
				x={540}
				y={1462}
				p="league-gothic"
				c={60}
				f="#141414"
				l={640}
				n={1}
				t={maj(d.lieu)}
			/>
			<Agenda d={d} y={1600} c={rouge} fond="#141414" p="league-gothic" q="bowlby-one" />
		</>
	);
};

const RubanOr: Modele = ({ s }) => {
	const { d, id } = s,
		{ a, b, et } = noms(d),
		or = `url(#${id}o)`;
	return (
		<>
			<Degrade id={`${id}o`} c={["#c9a45c", "#8f6a45", "#d9b872", "#9a7350"]} sens="biais" />
			<Ombre id={`${id}s`} y={4} r={14} c="#9a958c" o={0.55} />
			<Decor s={s} />
			<rect
				x="190"
				y="128"
				width="700"
				height="1672"
				rx="350"
				fill="#f3f2ef"
				filter={`url(#${id}s)`}
			/>
			<Trio
				s={s}
				a={{ x: 500, y: 320, p: "mr-dafoe", c: 170, l: 430, f: "#2f4a3d" }}
				the={{ x: 370, y: 420, p: "mr-dafoe", c: 110, f: "#2f4a3d" }}
				b={{ x: 590, y: 440, p: "mr-dafoe", c: 170, l: 430, f: "#2f4a3d" }}
			/>
			<clipPath id={`${id}p`}>
				<rect x="190" y="128" width="700" height="1672" rx="350" />
			</clipPath>
			<g clip-path={`url(#${id}p)`}>
				<Qui p={s.un} x={540} haut={490} bas={1300} tete={[210, 320]} large={700} />
				<Voile id={`${id}v`} c="#f3f2ef" y={990} fin={1210} />
			</g>
			<Texte x={440} y={1260} p="mr-de-haviland" c={210} f={or} l={480}>
				{a}
			</Texte>
			<Texte x={640} y={1390} p="mr-de-haviland" c={230} f={or} l={440}>
				{b}
			</Texte>
			<Texte x={400} y={1366} p="montserrat-900" c={86} f="#4a3a10">
				{et}
			</Texte>
			<Agenda d={d} y={1560} c="#8d7430" fond="#3f3408" p="montserrat-600" q="montserrat-800" />
			<Paragraphe
				x={540}
				y={1698}
				p="montserrat-600"
				c={34}
				f="#2a2a2a"
				l={480}
				n={2}
				i={1.2}
				t={d.lieu}
			/>
		</>
	);
};

export const UNIONS = {
	colonnade: Colonnade,
	"grands-chiffres": GrandsChiffres,
	rideaux: Rideaux,
	stores: Stores,
	"coeur-vert": CoeurVert,
	arche: Arche,
	"cadres-or": CadresOr,
	palmiers: Palmiers,
	escaliers: Escaliers,
	"noir-blanc": NoirBlanc,
	"signature-verte": SignatureVerte,
	"orange-brule": OrangeBrule,
	"love-story": LoveStory,
	vignettes: Vignettes,
	"roses-grises": RosesGrises,
	"ville-roses": VilleRoses,
	foret: Foret,
	"coeurs-3d": Coeurs3d,
	"pilule-rouge": PiluleRouge,
	"ruban-or": RubanOr,
} satisfies Record<string, Modele>;
