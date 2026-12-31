/** Les modèles d'anniversaire et de diplôme, première partie. Ils servent aussi aux autres fêtes heureuses. */
import { Adresse, H } from "../../affiches/pieces.tsx";
import type { Police } from "../../affiches/texte.ts";
import {
	appel,
	Bloc,
	Cadre,
	Cercle,
	contour,
	convier,
	coupable,
	Decor,
	Degrade,
	Etiquette,
	exempleDe,
	heureTenue,
	Fonte,
	Gris,
	jourMois,
	maj,
	moisCourt,
	moities,
	nomEntier,
	Objet,
	Ombre,
	Paragraphe,
	Penche,
	Pinceau,
	PLEIN,
	Posee,
	Qui,
	rendezVous,
	Rond,
	Support,
	Tenant,
	Texte,
	useRetouche,
	Voile,
} from "./moteur.tsx";
import { LETTRES_DIPLOME } from "./lettrages.ts";
import type { Modele, Portrait } from "./moteur.tsx";
import type { Mots } from "./mots.ts";

const JAUNE_OR = ["#fff3b8", "#f3b62c", "#b8720c"];
/** « Happy Birthday », sur une ligne. */
const titre = (m: Mots) => [m.a, m.b].filter(Boolean).join(" ");
/** « +1 » pour un anniversaire ; ailleurs, le jour de la fête. */
const plus = (type: string, jour: string) => (type === "anniversaire" ? "+1" : jour);

/** Une seconde photo : en pied, la personne est posée ; en buste, la photo se montre dans un cadre incliné. */
const Seconde = ({
	p,
	x,
	haut,
	bas,
	l,
	tete,
	tourne = -4,
}: {
	p: Portrait;
	x: number;
	haut: number;
	bas: number;
	l: number;
	tete: [number, number];
	tourne?: number;
}) =>
	p.personne && p.c.p[3] < p.c.h * 0.985 ? (
		<Qui p={p} x={x} haut={haut} bas={bas} tete={tete} large={l * 1.25} />
	) : (
		<g transform={`rotate(${tourne} ${x} ${(haut + bas) / 2})`}>
			<rect
				x={x - l / 2 + 10}
				y={(haut + bas) / 2 - l * 0.66 + 16}
				width={l}
				height={l * 1.32}
				rx={26}
				fill="#000000"
				opacity=".22"
			/>
			<Cadre
				p={p}
				x={x - l / 2}
				y={(haut + bas) / 2 - l * 0.66}
				l={l}
				h={l * 1.32}
				r={26}
				bord="#ffffff"
				epais={14}
			/>
		</g>
	);

const Parchemins: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		diplome = d.type === "diplome",
		haut =
			diplome && !m.libre
				? m.langue === "en"
					? "Congratulations on your"
					: "Félicitations pour ce"
				: m.a,
		mot = diplome && !m.libre ? (m.langue === "en" ? "Graduation" : "Diplôme") : m.b,
		p = "mr-dafoe" as Police,
		neon = (c: number) => ({ f: "#fff6dc", ...contour("#ff9d2e", c * 0.05) });
	return (
		<>
			<Decor s={s} />
			<path
				d="M0 1210L250 1420L0 1700ZM1080 90L820 330L1080 640ZM700 1920L1080 1560V1920Z"
				fill="#ffffff"
				opacity=".045"
			/>
			<Objet n="parchemin" x={120} y={300} l={330} h={484} />
			<Texte x={570} y={300} p="league-gothic" c={104} f="#ffffff" l={660}>
				{haut}
			</Texte>
			<Bloc t={maj(mot)} p="league-gothic" y={700} l={920} h={300} f="#ffffff" />
			<Objet n="parchemin" x={890} y={1110} l={310} h={455} />
			<Qui p={s.un} x={540} haut={490} bas={1500} tete={[260, 360]} large={840} />
			<Voile id={`${id}v`} c="#97182a" y={1130} fin={1500} />
			<filter id={`${id}n`} x="-20%" y="-40%" width="140%" height="180%">
				<feGaussianBlur stdDeviation="14" result="g" />
				<feMerge>
					<feMergeNode in="g" />
					<feMergeNode in="SourceGraphic" />
				</feMerge>
			</filter>
			<g filter={`url(#${id}n)`}>
				<Texte x={b ? 480 : 540} y={1420} p={p} c={340} l={920} {...neon(340)}>
					{a}
				</Texte>
				<Texte x={390} y={1610} p={p} c={210} l={600} {...neon(210)}>
					{b}
				</Texte>
			</g>
			<Support t={[d.jour, maj(d.mois)]}>
				<rect x={740} y={1500} width={260} height={210} rx={26} fill="#ffffff" />
			</Support>
			<Texte x={870} y={1612} p="league-gothic" c={124} f="#97182a" l={220}>
				{d.jour}
			</Texte>
			<Texte x={870} y={1682} p="league-gothic" c={72} f="#97182a" l={220}>
				{maj(d.mois)}
			</Texte>
			<Texte x={540} y={1800} p="montserrat-600" c={42} f="#ffe9d0" l={920}>
				{[d.annee, d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const RubanRouge: Modele = ({ s }) => {
	const { d, id, m } = s;
	return (
		<>
			<Decor s={s} />
			<Qui p={s.un} x={600} haut={150} bas={1760} tete={[270, 390]} large={1040} />
			<Voile id={`${id}v`} c="#050506" y={960} fin={1560} o={0.97} />
			<Etiquette
				x={90}
				y={1296}
				a="start"
				fond="#d9130f"
				h={96}
				tourne={-4}
				p="montserrat-700"
				c={52}
				f="#ffffff"
				l={860}
			>
				{maj(
					d.type === "diplome" && !m.libre
						? m.langue === "en"
							? "Congratulations"
							: "Félicitations"
						: titre(m),
				)}
			</Etiquette>
			<Texte x={90} y={1470} p="elsie-900" c={138} f="#ffffff" a="start" l={900}>
				{nomEntier(d)}
			</Texte>
			<Paragraphe
				x={90}
				y={1570}
				p="open-sans"
				c={50}
				f="#ffffff"
				a="start"
				l={880}
				n={3}
				i={1.36}
				t={convier(d)}
			/>
		</>
	);
};

const Hbd: Modele = ({ s }) => {
	const { d, id, m } = s,
		sigle = useRetouche(m.sigle, "montserrat-900", "titre"),
		lettres = Array.from(sigle?.t.replaceAll(/\s+/g, "") ?? "").slice(0, 7),
		entre = /[ÉÊ]/.test(lettres.join("")) ? 90 : 40,
		h = (1360 - (lettres.length - 1) * entre) / lettres.length;
	return (
		<>
			<Decor s={s} />
			<Gris id={`${id}g`} />
			<Fonte id={`${id}m`} y={880} fin={1240} />
			<Qui
				p={s.deux}
				x={800}
				haut={210}
				bas={1500}
				tete={[340, 420]}
				large={900}
				opacite={0.42}
				filtre={`url(#${id}g)`}
				masque={`url(#${id}m)`}
			/>
			{sigle && (
				<Tenant r={sigle}>
					{lettres.map((t, n) => (
						<Bloc
							t={t}
							p={sigle.p}
							x={270}
							y={300 + (n + 1) * h + n * entre}
							l={300}
							h={h}
							f="#ffffff"
							min={0.5}
						/>
					))}
				</Tenant>
			)}
			<Posee
				p={s.un}
				pied={{ x: 540, haut: 300, bas: 1690, tete: [140, 260], large: 620 }}
				coupe={{ x: 560, haut: 430, bas: 1800, tete: [280, 380], large: 900 }}
			/>
			<Voile id={`${id}v`} c="#2c1a06" y={1130} fin={1640} o={0.92} />
			{/* Le titre du client se lit aussi en entier, au-dessus de ses initiales. */}
			{m.libre && (
				<Texte x={540} y={176} p="montserrat-700" c={58} e={8} f="#ffffff" l={900} info="titre">
					{maj(m.libre)}
				</Texte>
			)}
			<Cercle
				id={`${id}c`}
				cx={820}
				cy={1420}
				r={92}
				etendue={345}
				p="montserrat-700"
				c={32}
				f="#ffffff"
			>
				{`${maj(d.mois)} · ${maj(d.mois)} · `}
			</Cercle>
			<Texte x={820} y={1442} p="montserrat-800" c={62} f="#ffffff" l={120}>
				{d.jour}
			</Texte>
			<Texte x={820} y={1626} p="gruppo" c={96} f="#ffffff" l={420} {...contour("#ffffff", 1.6)}>
				{maj(nomEntier(d))}
			</Texte>
			<Texte x={540} y={1806} p="montserrat-500" c={40} f="#f5dcb4" l={920}>
				{[d.annee, d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Satin: Modele = ({ s }) => {
	const { d, id, m } = s,
		p = "mrs-saint-delafield" as Police;
	return (
		<>
			<Decor s={s} />
			<filter id={`${id}b`} color-interpolation-filters="sRGB">
				<feColorMatrix values=".02 .1 .1 0 0 .5 .3 .1 0 -.02 .82 .3 .1 0 .06 0 0 0 1 0" />
			</filter>
			<Qui
				p={s.un}
				x={s.paire ? 420 : 520}
				haut={150}
				bas={1400}
				tete={s.paire ? [320, 400] : [360, 440]}
				large={1000}
			/>
			<g filter={`url(#${id}b)`}>
				<Objet n="drape" x={880} y={1130} l={760} h={333} miroir />
				<Objet n="drape" x={330} y={1110} l={1000} h={438} />
			</g>
			<Voile id={`${id}v`} c="#0c4a86" y={1150} fin={1560} o={0.96} />
			{s.paire && (
				<>
					<Qui p={s.deux} x={790} haut={640} bas={1960} tete={[200, 290]} large={660} />
					<Voile id={`${id}w`} c="#0c4a86" y={1560} fin={1920} o={0.75} />
				</>
			)}
			<Support t={[d.jour, d.mois]}>
				<circle cx={880} cy={250} r={132} fill="#0d3f86" stroke="#5cb7e2" stroke-width="20" />
			</Support>
			<Texte x={850} y={262} p={p} c={190} f="#ffffff" l={220}>
				{d.jour}
			</Texte>
			<Texte x={910} y={350} p={p} c={130} f="#ffffff" l={270}>
				{d.mois}
			</Texte>
			<Degrade id={`${id}h`} c={["#d8f0ff", "#6fb9ea", "#1f6fb4"]} />
			<Bloc
				t={maj(m.a)}
				p="archivo-black"
				x={80}
				y={1520}
				l={600}
				h={210}
				a="start"
				f={`url(#${id}h)`}
				max={1.05}
			/>
			<Texte
				x={110}
				y={1610}
				p={p}
				c={240}
				f="#ffffff"
				a="start"
				l={620}
				{...contour("#ffffff", 4)}
			>
				{m.b}
			</Texte>
			<Texte x={80} y={1712} p="outfit-700" c={64} f="#ffffff" a="start" l={620}>
				{nomEntier(d)}
			</Texte>
			<Paragraphe
				x={80}
				y={1772}
				p="outfit-500"
				c={36}
				f="#dff1ff"
				a="start"
				l={620}
				n={2}
				i={1.25}
				t={convier(d)}
			/>
		</>
	);
};

const Echecs: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		rouge = "#c8321f";
	return (
		<>
			<Decor s={s} />
			<Texte x={540} y={160} p="bebas-neue" c={56} f="#ffffff" e={26} l={860}>
				{maj(titre(m))}
			</Texte>
			<Bloc t={maj(a)} p="bebas-neue" y={720} l={960} h={500} f="#0b3c5f" min={0.62} />
			<Texte x={1000} y={860} p="bebas-neue" c={130} f={rouge} a="end" l={620}>
				{maj(b)}
			</Texte>
			<Qui p={s.un} x={520} haut={520} bas={1980} tete={[320, 430]} large={1080} />
			<Voile id={`${id}v`} c="#c3dbee" y={1400} fin={1800} o={0.92} />
			<Texte x={70} y={1690} p="bebas-neue" c={180} f="#0b3c5f" a="start" l={240}>
				{d.jour}
			</Texte>
			<Texte x={70} y={1762} p="bebas-neue" c={76} f="#0b3c5f" a="start" l={420}>
				{maj(`${d.mois} ${d.annee}`)}
			</Texte>
			<Texte x={970} y={1690} p="montserrat-800" c={96} f={rouge} a="end" e={-3} l={560}>
				{maj(m.a)}
			</Texte>
			<Texte x={970} y={1758} p="outfit-500" c={68} f={rouge} a="end" l={560}>
				{maj(m.b)}
			</Texte>
			<rect x={988} y={1616} width={12} height={146} fill={rouge} />
			<Texte x={540} y={1828} p="montserrat-600" c={38} f="#0b3c5f" l={940}>
				{rendezVous(d)}
			</Texte>
		</>
	);
};

const Ballon: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a] = appel(d),
		p = "chango" as Police;
	return (
		<>
			<Decor s={s} />
			<Texte x={540} y={330} p="mrs-saint-delafield" c={270} f="#15171c" l={820}>
				{titre(m)}
			</Texte>
			<Degrade id={`${id}g`} c={["#ffd21f", "#ffb400", "#ff7a00"]} />
			<Ombre id={`${id}o`} y={14} r={12} c="#8a4a00" o={0.45} />
			<g filter={`url(#${id}o)`}>
				<Texte x={540} y={640} p={p} c={330} l={960} f="#f07800" {...contour("#f07800", 34)}>
					{maj(a)}
				</Texte>
			</g>
			<Texte x={540} y={634} p={p} c={330} l={960} f={`url(#${id}g)`} {...contour("#ffc21a", 14)}>
				{maj(a)}
			</Texte>
			<Texte
				x={532}
				y={622}
				p={p}
				c={330}
				l={960}
				f="none"
				stroke="#fff6cf"
				stroke-width="7"
				stroke-dasharray="70 330"
				stroke-linecap="round"
				opacity=".85"
			>
				{maj(a)}
			</Texte>
			<ellipse cx={550} cy={1724} rx={330} ry={26} fill="#000000" opacity=".16" />
			<Posee
				p={s.un}
				pied={{ x: 560, haut: 490, bas: 1730, tete: [190, 330], large: 560 }}
				coupe={{ x: 540, haut: 520, bas: 1800, tete: [280, 350], large: 800 }}
			/>
			<Voile id={`${id}v`} c="#f6f4f4" y={1400} fin={1730} o={0.95} />
			<Penche x={90} y={880}>
				<Texte x={90} y={860} p="outfit-500" c={92} f="#15171c" a="start" l={220}>
					{d.jour}
				</Texte>
			</Penche>
			<Texte x={80} y={940} p="archivo-black" c={84} f="#15171c" a="start" l={270}>
				{maj(moisCourt(d))}
			</Texte>
			<Support t={[d.annee]}>
				<rect x={80} y={962} width={210} height={66} fill="#1467d8" />
			</Support>
			<Texte x={185} y={1013} p="montserrat-800" c={50} f="#ffffff" l={190}>
				{d.annee}
			</Texte>
			<Cadre p={s.deux} x={775} y={1006} l={214} h={246} serre={s.paire ? 1 : 1.25} />
			<Objet n="cadre-ruban" x={880} y={1130} l={380} h={396} />
			<Support t={[plus(d.type, d.jour)]}>
				<circle cx={930} cy={1452} r={62} fill="#1467d8" />
			</Support>
			<Texte x={930} y={1472} p="montserrat-800" c={60} f="#ffffff" l={100}>
				{plus(d.type, d.jour)}
			</Texte>
			<Texte
				x={540}
				y={1690}
				p="mrs-saint-delafield"
				c={210}
				f="#15171c"
				l={760}
				{...contour("#15171c", 3)}
			>
				{nomEntier(d)}
			</Texte>
			<Paragraphe
				x={540}
				y={1772}
				p="montserrat-600"
				c={36}
				f="#33363d"
				l={820}
				n={2}
				i={1.3}
				t={convier(d)}
			/>
		</>
	);
};

/** Un mot en éventail : les lettres des bords sont plus hautes que celles du milieu. */
function Eventail({
	t,
	p,
	y,
	l,
	h,
	f,
	...reste
}: {
	t: string;
	p: Police;
	y: number;
	l: number;
	h: number;
	f: (n: number) => string;
	[cle: string]: unknown;
}) {
	const r = useRetouche(t, p, "titre");
	if (!r) {
		return null;
	}
	const n = r.t.length,
		pas = l / n;
	return (
		<Tenant r={r}>
			{Array.from(r.t).map((x, k) => {
				const t1 = n > 1 ? (2 * k) / (n - 1) - 1 : 0,
					haut = h * (0.8 + 0.2 * t1 * t1);
				return (
					<Bloc
						t={x}
						p={r.p}
						x={540 - l / 2 + pas * (k + 0.5)}
						y={y - (h - haut) / 2}
						l={x === "I" ? pas * 0.42 : pas * 0.9}
						h={haut}
						f={f(k)}
						min={0.2}
						max={1.2}
						{...reste}
					/>
				);
			})}
		</Tenant>
	);
}

const Turquoise: Modele = ({ s }) => {
	const { d, id, m } = s,
		noir = "#0d4a47",
		b = maj(m.b);
	return (
		<>
			<rect {...PLEIN} fill="#ffffff" />
			<Degrade id={`${id}a`} c={["#b8f0ea", "#2ba39d", "#0d5f5c"]} sens="biais" />
			<Degrade id={`${id}b`} c={["#0f6d6a", "#58c5bd", "#c4f4ef"]} sens="biais" />
			<Ombre id={`${id}o`} x={10} y={16} r={9} c="#0d4a47" o={0.35} />
			<g filter={`url(#${id}o)`}>
				<Eventail
					t={b}
					p="league-gothic"
					y={820}
					l={980}
					h={680}
					f={(k) => `url(#${id}${k % 2 ? "b" : "a"})`}
					stroke="#ffffff"
					stroke-width="5"
					paint-order="stroke"
				/>
			</g>
			<Qui p={s.un} x={s.paire ? 640 : 540} haut={330} bas={1400} tete={[340, 430]} large={960} />
			<Voile id={`${id}v`} c="#ffffff" y={940} fin={1210} />
			<Support t={[maj(titre(m))]}>
				<Pinceau x={330} y={1236} l={770} h={300} f="#f9cc10" tourne={-7} graine={3} />
			</Support>
			<Pinceau x={420} y={1800} l={760} h={260} f="#f9cc10" tourne={-7} graine={5} />
			<Pinceau x={-120} y={1850} l={420} h={200} f="#0f6d6a" tourne={-7} graine={8} />
			{s.paire && <Seconde p={s.deux} x={190} haut={700} bas={1660} l={300} tete={[120, 190]} />}
			<Texte x={980} y={1190} p="michroma" c={38} f={noir} a="end" l={420}>
				{m.langue === "en" ? "ON THIS DAY" : "CE JOUR-LÀ"}
			</Texte>
			<Texte x={1000} y={1262} p="michroma" c={62} f={noir} a="end" l={440}>
				{maj(`${d.jour} ${moisCourt(d)}`)}
			</Texte>
			<g transform="rotate(-7 690 1390)">
				<Texte x={690} y={1404} p="league-gothic" c={150} f="#ffffff" l={640}>
					{maj(titre(m))}
				</Texte>
			</g>
			<Texte
				x={s.paire ? 670 : 540}
				y={1600}
				p="mr-dafoe"
				c={270}
				f={noir}
				l={s.paire ? 690 : 900}
				{...contour("#ffffff", 22)}
			>
				{nomEntier(d)}
			</Texte>
			<Paragraphe
				x={s.paire ? 670 : 540}
				y={1716}
				p="montserrat-700"
				c={36}
				f={noir}
				l={s.paire ? 700 : 860}
				n={3}
				i={1.3}
				t={maj(convier(d))}
			/>
		</>
	);
};

const Champagne: Modele = ({ s }) => {
	const { d, id, m } = s,
		couronne = "M0 70L-6 20L22 44L48 0L74 44L102 20L96 70ZM2 80H94";
	return (
		<>
			<Decor s={s} />
			<Qui p={s.un} x={480} haut={150} bas={1500} tete={[340, 430]} large={960} />
			<Voile id={`${id}v`} c="#ffffff" y={860} fin={1260} />
			<Ombre id={`${id}o`} y={6} r={8} c="#27557a" o={0.75} />
			<g filter={`url(#${id}o)`}>
				<Texte
					x={500}
					y={1200}
					p="mrs-saint-delafield"
					c={420}
					f="#ffffff"
					l={820}
					{...contour("#ffffff", 5)}
				>
					{m.a}
				</Texte>
			</g>
			<Penche x={540} y={1400} de={-8}>
				<Texte x={540} y={1400} p="zalando" c={190} f="#0a0a0a" e={8} l={900}>
					{maj(m.b)}
				</Texte>
			</Penche>
			<Texte x={540} y={1540} p="audiowide" c={120} f="#cf1f2b" l={940}>
				{maj(nomEntier(d))}
			</Texte>
			<Degrade id={`${id}g`} c={["#a87a1c", "#f0cf6a", "#a87a1c"]} sens="droite" />
			<Support t={[`le ${jourMois(d)} ${d.annee}`]}>
				<rect x={190} y={1600} width={700} height={118} rx={59} fill={`url(#${id}g)`} />
			</Support>
			<Texte x={540} y={1690} p="alex-brush" c={96} f="#1a1204" l={620}>
				{`le ${jourMois(d)} ${d.annee}`}
			</Texte>
			{[70, 914].map((x) => (
				<path
					d={couronne}
					transform={`translate(${x} 1626)`}
					fill="none"
					stroke="#b9c0c8"
					stroke-width="4"
					stroke-linejoin="round"
				/>
			))}
			<Texte x={540} y={1800} p="montserrat-600" c={42} f="#27323c" l={920}>
				{rendezVous(d)}
			</Texte>
		</>
	);
};

const Badge: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		p = "titan-one" as Police,
		mots = [
			{ t: maj(m.a), y: 1480, c: 190, f: `url(#${id}b)`, o: "#c9c2dd" },
			{ t: maj(m.b), y: 1640, c: 190, f: `url(#${id}j)`, o: "#c7780b" },
		];
	return (
		<>
			<Decor s={s} />
			<Texte x={540} y={130} p="outfit-500" c={38} f="#4a3f3a" e={34} l={880}>
				{maj(titre(m))}
			</Texte>
			<Qui p={s.un} x={470} haut={250} bas={1700} tete={[300, 400]} large={1000} />
			<Texte
				x={850}
				y={400}
				p="mrs-saint-delafield"
				c={230}
				f="#ffffff"
				l={400}
				{...contour("#ffffff", 26)}
			>
				{a}
			</Texte>
			<Texte
				x={850}
				y={400}
				p="mrs-saint-delafield"
				c={230}
				f="#7d6351"
				l={400}
				{...contour("#7d6351", 2)}
			>
				{a}
			</Texte>
			<Texte
				x={890}
				y={530}
				p="mrs-saint-delafield"
				c={160}
				f="#ffffff"
				l={330}
				{...contour("#ffffff", 22)}
			>
				{b}
			</Texte>
			<Texte
				x={890}
				y={530}
				p="mrs-saint-delafield"
				c={160}
				f="#7d6351"
				l={330}
				{...contour("#7d6351", 2)}
			>
				{b}
			</Texte>
			<path
				d="M-10 1540C260 1520 700 1370 1090 1290V1450C760 1560 330 1700 -10 1700Z"
				fill="#ffffff"
			/>
			<path d="M-10 1690C330 1690 760 1560 1090 1440V1930H-10Z" fill="#ffffff" opacity=".93" />
			<Objet n="etoile-or" x={945} y={1330} l={230} h={227} />
			<Degrade id={`${id}b`} c={["#ffffff", "#ffffff", "#e2dcf2"]} />
			<Degrade id={`${id}j`} c={["#ffe54a", "#ffc814", "#f99b08"]} />
			<Degrade id={`${id}o`} c={JAUNE_OR} />
			<Ombre id={`${id}f`} y={12} r={12} c="#4b0a63" o={0.45} />
			<g transform="rotate(-3 520 1540)">
				<g filter={`url(#${id}f)`}>
					<path
						d="M430 1290L412 1212L466 1246L520 1180L574 1246L628 1212L610 1290Z"
						fill={`url(#${id}o)`}
						stroke="#c51bef"
						stroke-width="46"
						stroke-linejoin="round"
						paint-order="stroke"
					/>
					{mots.map((x) => (
						<Texte x={520} y={x.y} p={p} c={x.c} l={760} f="#c51bef" {...contour("#c51bef", 92)}>
							{x.t}
						</Texte>
					))}
				</g>
				{mots.map((x) => (
					<>
						<Texte x={520} y={x.y + 12} p={p} c={x.c} l={760} f={x.o} {...contour(x.o, 8)}>
							{x.t}
						</Texte>
						<Texte x={520} y={x.y} p={p} c={x.c} l={760} f={x.f}>
							{x.t}
						</Texte>
					</>
				))}
			</g>
			<Paragraphe
				x={540}
				y={1764}
				p="outfit-600"
				c={44}
				f="#5c1478"
				l={820}
				n={2}
				i={1.25}
				t={convier(d)}
			/>
		</>
	);
};

const Caramel: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d);
	return (
		<>
			<Decor s={s} />
			{s.paire && <Qui p={s.deux} x={810} haut={260} bas={1620} tete={[220, 280]} large={700} />}
			<Qui
				p={s.un}
				x={s.paire ? 420 : 560}
				haut={s.paire ? 560 : 330}
				bas={1720}
				tete={s.paire ? [360, 460] : [400, 480]}
				large={1060}
			/>
			<Voile id={`${id}v`} c="#3b1c05" y={1130} fin={1700} o={0.94} />
			<Support t={[d.jour, maj(moisCourt(d)), d.annee]}>
				<path d="M80 330V110H260" fill="none" stroke="#fff3e6" stroke-width="7" />
			</Support>
			{[d.jour, maj(moisCourt(d)), d.annee].map((t, n) => (
				<Texte x={118} y={196 + n * 78} p="audiowide" c={74} f="#fff3e6" a="start" l={300}>
					{t}
				</Texte>
			))}
			<Support t={[maj(a), maj(b)]}>
				<path
					d="M70 1010C160 996 320 1012 420 990C404 1024 398 1044 402 1060C412 1086 398 1130 372 1176C280 1166 200 1180 96 1192C74 1184 84 1160 72 1146C88 1120 66 1090 78 1066C64 1046 84 1030 70 1010Z"
					fill="#efe3cf"
				/>
			</Support>
			<Penche x={240} y={1100}>
				<Texte x={240} y={b ? 1086 : 1118} p="federo" c={78} f="#4a2508" l={260}>
					{maj(a)}
				</Texte>
				<Texte x={240} y={1156} p="federo" c={78} f="#4a2508" l={260}>
					{maj(b)}
				</Texte>
			</Penche>
			<filter id={`${id}h`} x="-10%" y="-40%" width="120%" height="180%">
				<feGaussianBlur stdDeviation="16" result="g" />
				<feMerge>
					<feMergeNode in="g" />
					<feMergeNode in="SourceGraphic" />
				</feMerge>
			</filter>
			<g filter={`url(#${id}h)`}>
				<Texte x={540} y={1540} p="unbounded-800" c={150} f="#fff1e6" l={700}>
					{maj(m.a)}
				</Texte>
				<Texte x={540} y={1690} p="unbounded-800" c={150} f="#fff1e6" l={960}>
					{maj(m.b)}
				</Texte>
			</g>
			<Texte x={540} y={1796} p="montserrat-600" c={42} f="#ffdcb8" l={920}>
				{rendezVous(d)}
			</Texte>
		</>
	);
};

const NuitViolette: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		[h1, h2] = moities(m);
	return (
		<>
			<Decor s={s} />
			<Penche x={540} y={700} de={-8}>
				<Bloc
					t={h1}
					p="montserrat-900"
					y={700}
					l={1060}
					h={420}
					f="#ffffff"
					min={0.6}
					opacity=".07"
				/>
				<Bloc
					t={h2}
					p="montserrat-900"
					y={1120}
					l={1000}
					h={360}
					f="#ffffff"
					min={0.6}
					opacity=".06"
				/>
			</Penche>
			<Fonte id={`${id}m`} y={480} fin={880} />
			<Qui
				p={s.deux}
				x={880}
				haut={40}
				bas={1200}
				tete={[360, 440]}
				large={900}
				opacite={0.34}
				masque={`url(#${id}m)`}
			/>
			<Qui p={s.un} x={520} haut={330} bas={1840} tete={[260, 370]} large={980} />
			<Voile id={`${id}v`} c="#0a0318" y={1040} fin={1640} o={0.95} />
			<Degrade id={`${id}r`} c={["#e8171f", "#7a0408"]} sens="biais" />
			<Degrade id={`${id}o`} c={["#ffe9a8", "#d99a1f", "#8f5a08", "#ffe08a"]} sens="biais" />
			<Rond
				d={d}
				x={200}
				y={690}
				r={122}
				fond={`url(#${id}r)`}
				bord={`url(#${id}o)`}
				epais={18}
				p="montserrat-800"
				f="#ffffff"
			/>
			<Texte x={860} y={500} p="mr-dafoe" c={150} f="#ffffff" l={400}>
				{a}
			</Texte>
			<Penche x={860} y={566} de={-10}>
				<Texte x={860} y={570} p="montserrat-800" c={52} f="#ffffff" l={360}>
					{maj(b)}
				</Texte>
			</Penche>
			<Support t={[a, maj(b)]}>
				<rect x={790} y={b ? 592 : 532} width={140} height={9} fill="#ffffff" />
			</Support>
			<Degrade id={`${id}t`} c={["#ffd45c", "#fff3cf", "#ffffff"]} sens="droite" />
			{coupable(m) && (
				<Etiquette x={600} y={1260} fond="#e01019" h={92} p="outfit-400" c={68} f="#ffffff" l={420}>
					{m.a}
				</Etiquette>
			)}
			<Penche x={560} y={1520} de={-9}>
				<Texte x={560} y={1510} p="montserrat-900" c={270} f={`url(#${id}t)`} e={-9} l={860}>
					{h1}
				</Texte>
				<Texte x={590} y={1700} p="montserrat-900" c={270} f={`url(#${id}t)`} e={-9} l={820}>
					{h2.toLowerCase()}
				</Texte>
			</Penche>
			<Texte x={540} y={1806} p="outfit-500" c={42} f="#f2e6ff" l={920}>
				{[d.annee, d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Soleil: Modele = ({ s }) => {
	const { d, id, m } = s;
	return (
		<>
			<Decor s={s} />
			<Fonte id={`${id}m`} y={420} fin={860} />
			<Qui
				p={s.deux}
				x={880}
				haut={-60}
				bas={1200}
				tete={[400, 480]}
				large={1000}
				opacite={0.26}
				masque={`url(#${id}m)`}
			/>
			<Qui p={s.un} x={530} haut={190} bas={1700} tete={[290, 400]} large={1020} />
			<Degrade id={`${id}r`} c={["#e80d1c", "#4d0308"]} />
			<Support t={[d.jour, maj(d.mois)]}>
				<rect
					x={70}
					y={250}
					width={230}
					height={390}
					rx={22}
					fill={`url(#${id}r)`}
					stroke="#ff7a6a"
					stroke-width="4"
				/>
			</Support>
			<Bloc t={d.jour} p="bebas-neue" x={185} y={470} l={160} h={170} f="#ffffff" />
			<Texte x={185} y={545} p="outfit-600" c={52} f="#ffffff" l={200}>
				{maj(d.mois)}
			</Texte>
			<Support t={[maj(d.mois)]}>
				<path d="M120 580H230L190 598L252 590" fill="none" stroke="#ffffff" stroke-width="5" />
			</Support>
			<Degrade id={`${id}w`} c={["#0f8a1f", "#04340a"]} sens="droite" />
			<Degrade id={`${id}p`} c={["#c012c9", "#3f0560"]} sens="droite" />
			<Etiquette
				x={850}
				y={520}
				tourne={-60}
				fond={`url(#${id}w)`}
				bord="#7de08a"
				h={92}
				p="montserrat-700"
				c={48}
				f="#ffffff"
				l={330}
			>
				{maj(m.voeux[2])}
			</Etiquette>
			<Etiquette
				x={900}
				y={760}
				tourne={-60}
				fond={`url(#${id}p)`}
				bord="#e79af0"
				h={92}
				p="montserrat-700"
				c={48}
				f="#ffffff"
				l={330}
			>
				{maj(m.voeux[1])}
			</Etiquette>
			<Voile id={`${id}v`} c="#040403" y={820} fin={1460} o={0.97} />
			<Degrade id={`${id}t`} c={["#f4ff1c", "#fff34a", "#ffffff"]} sens="droite" />
			<Bloc t={m.b} p="league-gothic" y={1500} l={760} h={300} f={`url(#${id}t)`} max={1.25} />
			<Texte x={560} y={1230} p="mr-dafoe" c={200} f="#ffffff" l={620}>
				{m.a}
			</Texte>
			<Paragraphe
				x={540}
				y={1640}
				p="montserrat-600"
				c={42}
				f="#f4efe2"
				l={820}
				n={2}
				i={1.3}
				t={convier(d)}
			/>
			<Texte x={540} y={1796} p="montserrat-600" c={56} f="#ffffff" e={14} l={920}>
				{maj(nomEntier(d))}
			</Texte>
		</>
	);
};

const SatinBlanc: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		[h1, h2] = moities(m),
		bleu = "#1b2378";
	return (
		<>
			<Decor s={s} />
			<Texte x={540} y={116} p="montserrat-500" c={48} f={bleu} e={20} l={900}>
				{maj(titre(m))}
			</Texte>
			<Texte x={540} y={166} p="montserrat-500" c={28} f={bleu} e={14} l={700}>
				{maj(d.type === "anniversaire" ? "+ une année de plus" : m.ouverture)}
			</Texte>
			<Qui p={s.un} x={550} haut={290} bas={1500} tete={[250, 350]} large={900} />
			<Voile id={`${id}v`} c="#e7e7ea" y={1060} fin={1420} />
			<Texte
				x={190}
				y={540}
				p="mrs-saint-delafield"
				c={210}
				f="#ececee"
				l={320}
				{...contour("#ececee", 26)}
			>
				{a}
			</Texte>
			<Texte x={190} y={540} p="mrs-saint-delafield" c={210} f={bleu} l={320} {...contour(bleu, 2)}>
				{a}
			</Texte>
			<Texte x={190} y={620} p="outfit-500" c={56} f="#ececee" l={300} {...contour("#ececee", 14)}>
				{maj(b)}
			</Texte>
			<Texte x={190} y={620} p="outfit-500" c={56} f="#141414" l={300}>
				{maj(b)}
			</Texte>
			<Texte x={934} y={620} p="anton" c={110} f="#ececee" l={200} {...contour("#ececee", 18)}>
				{d.jour}
			</Texte>
			<Texte x={934} y={620} p="anton" c={110} f="#3b3b40" l={200}>
				{d.jour}
			</Texte>
			<Texte x={934} y={690} p="anton" c={56} f="#ececee" l={220} {...contour("#ececee", 14)}>
				{maj(d.mois)}
			</Texte>
			<Texte x={934} y={690} p="anton" c={56} f="#3b3b40" l={220}>
				{maj(d.mois)}
			</Texte>
			<Bloc t={maj(h1)} p="unbounded-800" y={1500} l={740} h={150} f={bleu} max={1} />
			<Bloc
				t={maj(h2)}
				p="unbounded-800"
				y={1674}
				l={h2.length > 4 ? 900 : 520}
				h={150}
				f={bleu}
				max={1}
			/>
			{coupable(m) && (
				<Texte x={500} y={1350} p="mrs-saint-delafield" c={270} f="#0c0c0c" l={620}>
					{m.a}
				</Texte>
			)}
			<path d="M250 1716H830" stroke="#3b3b40" stroke-width="4" stroke-dasharray="4 8" />
			<Paragraphe
				x={540}
				y={1774}
				p="montserrat-700"
				c={38}
				f="#2b2b30"
				l={900}
				n={2}
				i={1.25}
				t={convier(d)}
			/>
		</>
	);
};

const DrapeRouge: Modele = ({ s }) => {
	const { d, id, m } = s,
		rouge = "#a71927",
		halo = contour("#fbf8f9", 26);
	return (
		<>
			<Decor s={s} />
			<Ombre id={`${id}o`} y={14} r={10} c="#5a0f18" o={0.45} />
			<g filter={`url(#${id}o)`} transform="rotate(-3 520 330)">
				<Texte x={510} y={380} p="mr-dafoe" c={330} f={rouge} l={820} {...contour("#ffffff", 34)}>
					{m.a}
				</Texte>
			</g>
			<Texte
				x={640}
				y={500}
				p="montserrat-700"
				c={86}
				f={rouge}
				l={720}
				{...contour("#ffffff", 14)}
			>
				{maj(m.b)}
			</Texte>
			<g transform="rotate(-4 330 640)">
				<Texte
					x={350}
					y={660}
					p="mrs-saint-delafield"
					c={210}
					f="#141414"
					l={580}
					{...contour("#141414", 2)}
				>
					{nomEntier(d)}
				</Texte>
			</g>
			<g transform="rotate(3.5 330 960)">
				<rect x={62} y={742} width={520} height={440} rx={44} fill="#ffffff" />
				<rect
					x={62}
					y={742}
					width={520}
					height={440}
					rx={44}
					fill="none"
					stroke="#c98f94"
					stroke-width="3"
				/>
				<Cadre p={s.deux} x={82} y={762} l={480} h={400} r={30} serre={0.85} />
			</g>
			<Objet n="coeur-3d" x={548} y={812} l={84} h={87} tourne={14} />
			<Objet n="coeur-3d" x={600} y={872} l={58} h={60} tourne={-14} />
			<Objet n="drape" x={390} y={1210} l={860} h={377} />
			<Qui p={s.un} x={800} haut={620} bas={2000} tete={[250, 340]} large={760} />
			<Voile id={`${id}v`} c="#fbf8f9" y={1560} fin={1830} o={0.97} />
			<Texte x={70} y={1640} p="bebas-neue" c={270} f="#141414" a="start" l={230} {...halo}>
				{d.jour}
			</Texte>
			<Texte x={312} y={1548} p="bebas-neue" c={112} f="#141414" a="start" l={300} {...halo}>
				{d.mois}
			</Texte>
			<Texte x={312} y={1640} p="bebas-neue" c={112} f="#141414" a="start" l={300} {...halo}>
				{d.annee}
			</Texte>
			<Paragraphe
				x={70}
				y={1744}
				p="montserrat-700"
				c={42}
				f={rouge}
				a="start"
				l={940}
				n={2}
				i={1.25}
				t={rendezVous(d)}
			/>
		</>
	);
};

const CoeursMagenta: Modele = ({ s }) => {
	const { d, id, m } = s,
		violet = "#5f0b63";
	return (
		<>
			<Decor s={s} />
			<Support t={[d.jour]}>
				<rect x={720} y={120} width={104} height={64} fill={violet} />
			</Support>
			<Texte x={772} y={168} p="montserrat-800" c={46} f="#ffffff" l={92}>
				{d.jour}
			</Texte>
			<Texte x={838} y={168} p="montserrat-600" c={46} f={violet} a="start" l={220}>
				{d.mois}
			</Texte>
			<Qui p={s.un} x={520} haut={250} bas={1500} tete={[300, 400]} large={960} />
			<Voile id={`${id}v`} c="#ffffff" y={980} fin={1290} />
			<path
				d="M150 1180Q240 1280 320 1290M300 1150Q330 1240 340 1290M860 1200Q800 1290 700 1300M960 1230Q860 1320 720 1310"
				fill="none"
				stroke="#c77fc0"
				stroke-width="2.5"
			/>
			<Objet n="ballons-g" x={220} y={1090} l={350} h={226} />
			<Objet n="ballons-d" x={860} y={1070} l={400} h={307} />
			<Degrade id={`${id}g`} c={["#5d0a6b", "#c0148f"]} sens="droite" />
			<Penche x={540} y={1300} de={-8}>
				<Texte x={530} y={1310} p="mr-dafoe" c={230} f={`url(#${id}g)`} l={700}>
					{m.a}
				</Texte>
			</Penche>
			<Texte x={540} y={1490} p="montserrat-800" c={210} f={`url(#${id}g)`} e={-5} l={920}>
				{m.b}
			</Texte>
			<Etiquette
				x={540}
				y={1588}
				tourne={-2}
				fond="#8c1290"
				r={10}
				h={100}
				p="montserrat-700"
				c={62}
				f="#ffffff"
				l={900}
			>
				{nomEntier(d)}
			</Etiquette>
			<Paragraphe
				x={540}
				y={1712}
				p="montserrat-600"
				c={42}
				f="#2c1230"
				l={820}
				n={2}
				i={1.3}
				t={convier(d)}
			/>
		</>
	);
};

/** Où commence la composition : le mur continue au-dessus. */
const TOGE = 250;
/** L'écriture du nom, avec les lettres d'origine. Une lettre qui n'y est pas rend tout le nom à la police la plus proche. */
function NomDiplome({ t, l }: { t: string; l: number }) {
	const r = useRetouche(t, "fondamento", "nom");
	if (!r) {
		return null;
	}
	const lettres = Array.from(r.t),
		x = 89.5,
		y = TOGE + 1187;
	if (r.p !== "fondamento" || !lettres.every((q) => Object.hasOwn(LETTRES_DIPLOME, q))) {
		return (
			<Tenant r={r}>
				<Texte x={x} y={y} p={r.p} c={118 * r.k} f="#ffffff" a="start" l={l}>
					{r.t}
				</Texte>
			</Tenant>
		);
	}
	const avant = lettres.map((_, n) =>
			lettres.slice(0, n).reduce((s, q) => s + LETTRES_DIPLOME[q][0], 0),
		),
		large = avant.at(-1)! + LETTRES_DIPLOME[lettres.at(-1)!][0];
	return (
		<Tenant r={r}>
			<g
				fill="#ffffff"
				transform={`translate(${x} ${y}) scale(${Math.min(1, l / large).toFixed(3)})`}
			>
				{lettres.map((q, n) => (
					<path transform={`translate(${avant[n].toFixed(1)} 0)`} d={LETTRES_DIPLOME[q][1]} />
				))}
			</g>
		</Tenant>
	);
}
const TogeCiel: Modele = ({ s }) => {
	const { d, id, m } = s,
		bravo = maj(m.libre || (m.langue === "en" ? "Congratulations" : "Félicitations"));
	return (
		<>
			{exempleDe(s) === "alissa" ? (
				<image href={`${s.decor}-exemple.webp`} {...PLEIN} />
			) : (
				<>
					<Decor s={s} />
					<Qui p={s.un} x={556} haut={TOGE + 124} bas={H + 40} tete={[360, 500]} large={1130} />
					<Voile id={`${id}v`} c="#000000" y={TOGE + 850} fin={TOGE + 1300} />
					<Decor s={s} avant />
				</>
			)}
			<Etiquette
				x={323}
				y={TOGE + 1027}
				tourne={-3.3}
				fond="#cc0000"
				h={66}
				marge={34}
				p="ubuntu-700"
				c={39}
				f="#ffffff"
				l={620}
			>
				{bravo}
			</Etiquette>
			<NomDiplome t={nomEntier(d)} l={900} />
			{[
				d.noms.length === 2
					? "vous invitent à fêter leur diplôme"
					: "vous invite à fêter son diplôme",
				`${d.date} à ${heureTenue(d)}`,
				d.lieu,
			].map((t, n) => (
				<Texte
					x={117}
					y={TOGE + 1304 + n * 51}
					p="source-sans"
					c={43}
					f="#ffffff"
					a="start"
					l={880}
				>
					{t}
				</Texte>
			))}
			<Adresse x={1018} y={1862} />
		</>
	);
};

export const FETES: Record<string, Modele> = {
	parchemins: Parchemins,
	"toge-ciel": TogeCiel,
	"ruban-rouge": RubanRouge,
	hbd: Hbd,
	satin: Satin,
	echecs: Echecs,
	ballon: Ballon,
	turquoise: Turquoise,
	champagne: Champagne,
	badge: Badge,
	caramel: Caramel,
	"nuit-violette": NuitViolette,
	soleil: Soleil,
	"satin-blanc": SatinBlanc,
	"drape-rouge": DrapeRouge,
	"coeurs-magenta": CoeursMagenta,
};
