/** Les modèles d'anniversaire, seconde partie. Ils servent aussi aux autres fêtes heureuses. */
import { H, L } from "../../affiches/pieces.tsx";
import {
	appel,
	Bloc,
	Cadre,
	Cercle,
	cap,
	chiffres,
	contour,
	convier,
	coupable,
	Decor,
	Degrade,
	Etiquette,
	Fonte,
	jourMois,
	maj,
	moisCourt,
	moities,
	nomEntier,
	Objet,
	Ombre,
	Paragraphe,
	Penche,
	PLEIN,
	Posee,
	Qui,
	rendezVous,
	Support,
	Texte,
	Voile,
} from "./moteur.tsx";
import type { Modele } from "./moteur.tsx";
import type { Mots } from "./mots.ts";
import type { Donnees } from "../../affiches/donnees.ts";

const titre = (m: Mots) => [m.a, m.b].filter(Boolean).join(" ");
const jour2 = (d: Donnees) => d.e.date.slice(8, 10);
/** Un petit mot, puis un mot immense : « Birth / DAY », « Anniversaire / 30 ANS ». */
function geant(d: Donnees, m: Mots): [string, string] {
	if (m.b === "Birthday") {
		return ["BIRTH", "DAY"];
	}
	return [maj(m.b), d.age ? `${d.age} ANS` : m.sigle];
}
/** Une étoile à cinq branches, de rayon r. */
const Etoile = ({
	x,
	y,
	r,
	f,
	tourne = 0,
}: {
	x: number;
	y: number;
	r: number;
	f: string;
	tourne?: number;
}) => (
	<path
		fill={f}
		transform={`translate(${x} ${y}) rotate(${tourne}) scale(${r / 50})`}
		d="M0-50L14-17L49-15L22 8L31 42L0 23L-31 42L-22 8L-49-15L-14-17Z"
	/>
);

const Chevrons: Modele = ({ s }) => {
	const { d, id, m } = s,
		teintes = ["#f20d0d", "#f5cb06", "#2c8106"];
	return (
		<>
			<Decor s={s} />
			<path d="M150 60H930M150 76H930M150 92H930" stroke="#e8d3bd" stroke-width="2" opacity=".7" />
			{[80, 1000].map((x) => (
				<path
					d={Array.from({ length: 22 }, (_, n) => `M${x - 26} ${590 + n * 34}l26 -26l26 26`).join(
						"",
					)}
					fill="none"
					stroke="#e8d3bd"
					stroke-width="5"
					opacity=".75"
				/>
			))}
			<Qui p={s.un} x={570} haut={300} bas={1840} tete={[290, 390]} large={980} />
			<Voile id={`${id}v`} c="#4d2d17" y={1040} fin={1660} o={0.93} />
			<Support t={[d.jour, maj(moisCourt(d)), d.annee]}>
				<path
					d="M170 420H142V640H170M330 420H358V640H330"
					fill="none"
					stroke="#ffffff"
					stroke-width="7"
				/>
			</Support>
			{[d.jour, maj(moisCourt(d)), d.annee].map((t, n) => (
				<Texte x={250} y={490 + n * 62} p="outfit-600" c={60} f="#ffffff" l={170}>
					{t}
				</Texte>
			))}
			<Penche x={330} y={1240} de={-10}>
				<Texte x={330} y={1240} p="montserrat-600" c={94} f="#ffffff" l={460}>
					{maj(m.a)}
				</Texte>
			</Penche>
			<Texte x={540} y={1470} p="mr-dafoe" c={360} f="#ffb866" l={920}>
				{m.b}
			</Texte>
			<path
				d="M110 1570C330 1520 620 1480 800 1496C840 1500 780 1520 720 1536C840 1520 930 1514 960 1530C880 1536 800 1548 700 1560C660 1562 700 1540 736 1524C520 1518 300 1548 110 1582Z"
				fill="#ffffff"
			/>
			<Texte x={540} y={1650} p="montserrat-700" c={76} f="#ffffff" l={900}>
				{nomEntier(d)}
			</Texte>
			{m.voeux.map((t, n) => (
				<>
					<Support t={[maj(t)]}>
						<rect x={96 + n * 306} y={1690} width={276} height={76} fill={teintes[n]} />
					</Support>
					<Texte x={234 + n * 306} y={1741} p="montserrat-700" c={38} f="#ffffff" l={240}>
						{maj(t)}
					</Texte>
				</>
			))}
			<Texte x={540} y={1824} p="montserrat-600" c={40} f="#ffe2c4" l={920}>
				{rendezVous(d)}
			</Texte>
		</>
	);
};

const RubanOrange: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		[petit] = geant(d, m),
		couleurs = ["#e87817", "#b21bd6", "#ffffff"];
	return (
		<>
			<Decor s={s} />
			<Degrade
				id={`${id}g`}
				unite={[420, 1160]}
				c={[
					["#f5c21a", 0],
					["#d9641b", 0.45],
					["#8c2c1c", 0.8, 0.8],
					["#5a1c1c", 1, 0],
				]}
			/>
			<Bloc t={petit} p="anton" y={800} l={860} h={380} f={`url(#${id}g)`} min={0.42} />
			<Bloc
				t={petit}
				p="anton"
				y={1160}
				l={860}
				h={330}
				f={`url(#${id}g)`}
				min={0.42}
				opacity=".7"
			/>
			<Texte
				x={530}
				y={320}
				p="mrs-saint-delafield"
				c={300}
				f="#ffffff"
				l={880}
				{...contour("#ffffff", 3)}
			>
				{titre(m)}
			</Texte>
			<Qui p={s.un} x={550} haut={470} bas={2000} tete={[300, 400]} large={1040} />
			<Voile id={`${id}v`} c="#1d0716" y={1160} fin={1680} o={0.95} />
			<Support t={[d.jour, maj(moisCourt(d))]}>
				<rect
					x={846}
					y={640}
					width={180}
					height={210}
					rx={18}
					fill="#1d0716"
					fill-opacity=".45"
					stroke="#c98a3a"
					stroke-width="4"
				/>
			</Support>
			<Texte x={936} y={750} p="montserrat-800" c={110} f="#ffffff" l={160}>
				{d.jour}
			</Texte>
			<Texte x={936} y={814} p="montserrat-500" c={48} f="#f3a13c" l={160}>
				{maj(moisCourt(d))}
			</Texte>
			<g transform="rotate(-5 420 1500)">
				<Texte x={b ? 420 : 540} y={1520} p="mr-dafoe" c={300} f="#ffffff" l={820}>
					{a}
				</Texte>
			</g>
			<Texte x={560} y={1630} p="montserrat-600" c={76} f="#f3a13c" l={800}>
				{b}
			</Texte>
			{m.voeux.map((t, n) => (
				<Etiquette
					x={240 + n * 300}
					y={1714}
					fond={couleurs[n]}
					r={40}
					h={72}
					p="montserrat-800"
					c={36}
					f={n === 2 ? "#7a1d0c" : "#ffffff"}
					l={280}
				>
					{maj(t)}
				</Etiquette>
			))}
			<Texte x={540} y={1814} p="montserrat-600" c={40} f="#ffe0c2" l={920}>
				{[d.annee, d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Braise: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d);
	return (
		<>
			<Decor s={s} />
			<Texte x={540} y={330} p="marcellus" c={74} f="#ffffff" e={3} l={860}>
				{maj(
					d.type === "anniversaire"
						? `${m.langue === "en" ? "A glorious" : "Un très"} ${m.a}`
						: m.a,
				)}
			</Texte>
			<Degrade id={`${id}g`} c={["#ff7a0a", "#ffa20f", "#ffd51a"]} sens="droite" />
			<Bloc
				t={maj(m.b)}
				p="six-caps"
				y={1040}
				l={920}
				h={660}
				f={`url(#${id}g)`}
				min={0.4}
				max={1.6}
			/>
			<Qui p={s.un} x={540} haut={470} bas={1860} tete={[290, 390]} large={1040} />
			<Voile id={`${id}v`} c="#1b0510" y={1080} fin={1640} o={0.94} />
			<Texte x={540} y={1560} p="gloock" c={330} f="#ffffff" l={960}>
				{a}
			</Texte>
			<Etiquette
				x={990}
				y={1656}
				a="end"
				fond="#f6bd12"
				h={92}
				p="marcellus"
				c={62}
				f="#2a0c08"
				l={680}
			>
				{b || (d.age ? `${d.age} ans` : d.fete)}
			</Etiquette>
			<Support t={[d.jour, maj(d.mois)]}>
				<circle cx={190} cy={1690} r={108} fill="#e3141b" />
			</Support>
			<Texte x={190} y={1692} p="montserrat-700" c={76} f="#ffffff" l={170}>
				{d.jour}
			</Texte>
			<Texte x={190} y={1744} p="montserrat-700" c={46} f="#ffffff" l={180}>
				{maj(d.mois)}
			</Texte>
			<Paragraphe
				x={990}
				y={1762}
				p="montserrat-700"
				c={38}
				f="#ffffff"
				a="end"
				l={660}
				n={2}
				i={1.25}
				t={maj([d.annee, d.heure, d.lieu].filter(Boolean).join(" · "))}
			/>
		</>
	);
};

const LettresPhoto: Modele = ({ s }) => {
	const { d, id, m } = s,
		[h1, h2] = moities(m),
		lignes = [
			{ t: maj(h1), y: 1050, h: 520 },
			{ t: maj(h2), y: 1500, h: 420 },
		];
	return (
		<>
			<linearGradient id={`${id}f`} x1="0" y1=".35" x2="1" y2=".55">
				<stop stop-color="#1c45ae" />
				<stop offset=".42" stop-color="#2a1746" />
				<stop offset="1" stop-color="#ee1b24" />
			</linearGradient>
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<Voile id={`${id}h`} c="#0b0616" y={0} fin={620} o={0} />
			<radialGradient id={`${id}n`} cx=".5" cy="0" r=".55">
				<stop stop-color="#0b0616" />
				<stop offset="1" stop-color="#0b0616" stop-opacity="0" />
			</radialGradient>
			<rect {...PLEIN} fill={`url(#${id}n)`} />
			<Fonte id={`${id}m`} y={420} fin={640} />
			<Qui
				p={s.deux}
				x={860}
				haut={90}
				bas={900}
				tete={[200, 250]}
				large={640}
				opacite={0.55}
				masque={`url(#${id}m)`}
			/>
			<circle
				cx={870}
				cy={560}
				r={190}
				fill="none"
				stroke="#ffffff"
				stroke-opacity=".5"
				stroke-width="2.5"
			/>
			<circle
				cx={290}
				cy={1010}
				r={280}
				fill="none"
				stroke="#ffffff"
				stroke-opacity=".5"
				stroke-width="2.5"
			/>
			<mask id={`${id}l`} maskUnits="userSpaceOnUse" x="0" y="0" width={L} height={H}>
				{lignes.map((x) => (
					<Bloc t={x.t} p="anton" y={x.y} l={900} h={x.h} f="#ffffff" min={0.42} />
				))}
			</mask>
			<g mask={`url(#${id}l)`}>
				<rect x="0" y="480" width={L} height="1060" fill="#ffffff" />
				<Qui p={s.un} x={560} haut={500} bas={1700} tete={[400, 480]} large={1240} />
			</g>
			<Etiquette
				x={92}
				y={490}
				a="start"
				fond="#f01c25"
				h={78}
				p="montserrat-800"
				c={54}
				f="#ffffff"
				l={420}
			>
				{maj(coupable(m) ? m.a : d.fete)}
			</Etiquette>
			<Support t={[jour2(d), maj(moisCourt(d))]}>
				<path d="M80 130Q80 100 110 100H270V240Q270 280 230 280H80Z" fill="#f01c25" />
			</Support>
			<Texte x={175} y={194} p="montserrat-800" c={82} f="#ffffff" l={150}>
				{jour2(d)}
			</Texte>
			<Texte x={175} y={256} p="montserrat-800" c={52} f="#ffffff" l={160}>
				{maj(moisCourt(d))}
			</Texte>
			<Voile id={`${id}v`} c="#07050c" y={1480} fin={1840} o={0.85} />
			<Penche x={540} y={1640} de={-10}>
				<Texte x={540} y={1640} p="mr-dafoe" c={150} f="#ffffff" l={820}>
					{nomEntier(d)}
				</Texte>
			</Penche>
			<Support t={[maj(convier(d))]}>
				<rect
					x={110}
					y={1692}
					width={860}
					height={138}
					rx={28}
					fill="none"
					stroke="#ffffff"
					stroke-width="3"
				/>
			</Support>
			<Paragraphe
				x={540}
				y={1750}
				p="montserrat-700"
				c={38}
				f="#ffffff"
				l={790}
				n={2}
				i={1.3}
				t={maj(convier(d))}
			/>
		</>
	);
};

const ChiffreRouge: Modele = ({ s }) => {
	const { d, id, m } = s,
		[u, v] = Array.from(jour2(d)),
		p = "montserrat-900";
	return (
		<>
			<radialGradient id={`${id}f`} cx=".5" cy=".66" r=".7">
				<stop stop-color="#ff2a2a" />
				<stop offset=".45" stop-color="#b80d0d" />
				<stop offset="1" stop-color="#6d0202" />
			</radialGradient>
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<Texte x={330} y={250} p="pinyon-script" c={230} f="#ffffff" l={560}>
				{m.a}
			</Texte>
			<Bloc t={m.b} p="archivo-black" y={560} l={940} h={290} f="#ffffff" min={0.5} max={1.1} />
			<Ombre id={`${id}o`} r={26} c="#ff5a5a" o={0.9} />
			<g filter={`url(#${id}o)`}>
				<Bloc t={u} p={p} x={270} y={1700} l={430} h={800} f="#ffffff" min={0.5} />
				<Bloc t={v} p={p} x={760} y={1700} l={500} h={800} f="#ffffff" min={0.5} />
			</g>
			<Posee
				p={s.un}
				pied={{ x: 520, haut: 360, bas: 1740, tete: [150, 260], large: 700 }}
				coupe={{ x: 540, haut: 480, bas: 1920, tete: [300, 400], large: 960 }}
			/>
			<Bloc
				t={v}
				p={p}
				x={760}
				y={1700}
				l={500}
				h={800}
				f="none"
				min={0.5}
				stroke="#ffffff"
				stroke-width="9"
			/>
			<Voile id={`${id}v`} c="#5d0303" y={1380} fin={1760} o={0.94} />
			<Texte
				x={540}
				y={1722}
				p="pinyon-script"
				c={190}
				f="#ffffff"
				l={820}
				{...contour("#ffffff", 2)}
			>
				{nomEntier(d)}
			</Texte>
			<g transform="rotate(-90 1046 1300)">
				<Texte x={1046} y={1300} p="lexend" c={84} f="#8d0505" l={700} {...contour("#ffffff", 7)}>
					{d.mois.charAt(0).toUpperCase() + d.mois.slice(1)}
				</Texte>
			</g>
			<Texte x={540} y={1810} p="montserrat-600" c={42} f="#ffffff" l={920}>
				{[d.annee, d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Monochrome: Modele = ({ s }) => {
	const { d, id, m } = s,
		[petit, grand] = geant(d, m);
	return (
		<>
			<Degrade id={`${id}f`} c={["#faf6f3", "#f6f0ec", "#e2d3c6"]} />
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<Texte x={300} y={300} p="mr-dafoe" c={190} f="#0c0c0c" l={420}>
				{m.a}
			</Texte>
			<Support t={[maj(`${d.jour} ${d.mois}`)]}>
				<rect x={530} y={190} width={460} height={118} rx={59} fill="#f5123c" />
			</Support>
			<Texte x={760} y={270} p="bowlby-one" c={72} f="#ffffff" l={390}>
				{maj(`${d.jour} ${d.mois}`)}
			</Texte>
			<Bloc t={petit} p="archivo-black" y={490} l={900} h={150} f="#0c0c0c" max={1.7} min={0.7} />
			<ellipse cx={560} cy={1630} rx={520} ry={30} fill="#000000" opacity=".32" />
			<Bloc t={grand} p="anton" y={1630} l={860} h={1090} f="#0c0c0c" min={0.34} x={570} />
			<Posee
				p={s.un}
				pied={{ x: 270, haut: 560, bas: 1650, tete: [130, 230], large: 460 }}
				coupe={{ x: 430, haut: 720, bas: 1900, tete: [300, 390], large: 960 }}
			/>
			<Voile id={`${id}v`} c="#e2d3c6" y={1460} fin={1760} o={0.97} />
			<Texte x={540} y={1742} p="archivo-black" c={86} f="#0c0c0c" l={920}>
				{nomEntier(d)}
			</Texte>
			<Texte x={540} y={1812} p="montserrat-600" c={42} f="#3a2f28" l={920}>
				{[d.annee, d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Neons: Modele = ({ s }) => {
	const { d, id, m } = s,
		barres = [
			"M150 230L940 1130",
			"M60 330L850 1230",
			"M930 230L140 1130",
			"M1020 330L230 1230",
		].join("");
	return (
		<>
			<radialGradient id={`${id}f`} cx=".5" cy=".35" r=".6">
				<stop stop-color="#3a1404" />
				<stop offset="1" stop-color="#070404" />
			</radialGradient>
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<pattern id={`${id}t`} width="54" height="54" patternUnits="userSpaceOnUse">
				<path
					d="M8 20l14 -12M32 46l14 -12"
					stroke="#ffffff"
					stroke-opacity=".05"
					stroke-width="6"
					stroke-linecap="round"
				/>
			</pattern>
			<rect {...PLEIN} fill={`url(#${id}t)`} />
			<filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="140%">
				<feGaussianBlur stdDeviation="30" />
			</filter>
			<path
				d={barres}
				stroke="#ff5a00"
				stroke-width="46"
				stroke-linecap="round"
				filter={`url(#${id}b)`}
				opacity=".85"
			/>
			<path d={barres} stroke="#ff8a1e" stroke-width="34" stroke-linecap="round" />
			<path d={barres} stroke="#ffc06a" stroke-width="10" stroke-linecap="round" opacity=".75" />
			<Texte x={540} y={130} p="montserrat-500" c={36} f="#ffffff" e={14} l={820}>
				{maj(m.ouverture)}
			</Texte>
			<Qui p={s.un} x={540} haut={220} bas={1760} tete={[420, 510]} large={1040} />
			<Voile id={`${id}v`} c="#050303" y={940} fin={1520} o={0.97} />
			{s.paire && (
				<g transform="rotate(-9 180 1130)">
					<Cadre p={s.deux} x={56} y={956} l={250} h={340} bord="#c98a3a" epais={16} />
				</g>
			)}
			{m.voeux.map((t, n) => (
				<>
					<circle cx={846} cy={706 + n * 52} r={7} fill={["#ff7a1e", "#ffffff", "#ff4b1e"][n]} />
					<Penche x={866} y={718 + n * 52}>
						<Texte
							x={866}
							y={718 + n * 52}
							p="montserrat-600"
							c={34}
							f="#ffffff"
							e={3}
							a="start"
							l={200}
						>
							{maj(t)}
						</Texte>
					</Penche>
				</>
			))}
			<Texte
				x={540}
				y={1590}
				p="mrs-saint-delafield"
				c={470}
				f="#ffffff"
				l={930}
				{...contour("#ffffff", 11)}
			>
				{m.b}
			</Texte>
			<Etiquette
				x={450}
				y={1300}
				tourne={-5}
				fond="#a8380c"
				h={96}
				p="outfit-400"
				c={72}
				f="#ffffff"
				l={480}
			>
				{m.a}
			</Etiquette>
			<Etiquette
				x={540}
				y={1682}
				fond="#0b0605"
				bord="#ffffff"
				r={48}
				h={88}
				p="montserrat-600"
				c={50}
				f="#ffffff"
				l={880}
			>
				{nomEntier(d)}
			</Etiquette>
			<Texte x={540} y={1798} p="montserrat-500" c={38} f="#ffc48a" l={920}>
				{convier(d)}
			</Texte>
		</>
	);
};

const HaloRouge: Modele = ({ s }) => {
	const { d, id, m } = s;
	return (
		<>
			<radialGradient id={`${id}f`} cx=".45" cy=".34" r=".75">
				<stop stop-color="#ff4a22" />
				<stop offset="1" stop-color="#cf1c07" />
			</radialGradient>
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<filter id={`${id}b`} x="-20%" y="-20%" width="140%" height="140%">
				<feGaussianBlur stdDeviation="16" />
			</filter>
			<circle cx={500} cy={600} r={440} fill="#ffe3da" filter={`url(#${id}b)`} />
			<Bloc
				t={m.b === "Birthday" ? "BDAY" : m.sigle}
				p="montserrat-900"
				y={690}
				l={980}
				h={/[ÉÊ]/.test(m.sigle) && m.b !== "Birthday" ? 420 : 500}
				f="#ffffff"
				min={0.6}
				opacity=".93"
			/>
			<Qui p={s.un} x={510} haut={270} bas={1760} tete={[430, 540]} large={1060} />
			<Voile id={`${id}v`} c="#060303" y={920} fin={1500} o={0.98} />
			<Texte x={80} y={1240} p="rozha-one" c={86} f="#ffffff" a="start" l={640}>
				{nomEntier(d)}
			</Texte>
			<Texte x={80} y={1300} p="rozha-one" c={48} f="#ffc3a8" a="start" l={560}>
				{`${jourMois(d)} ${d.annee}`}
			</Texte>
			<Degrade id={`${id}p`} c={["#ffb31a", "#ef6a0a"]} sens="biais" />
			<Support t={[d.type === "anniversaire" ? "+1" : d.jour]}>
				<circle
					cx={900}
					cy={1150}
					r={120}
					fill="none"
					stroke="#ffffff"
					stroke-width="3"
					stroke-dasharray="560 194"
				/>
				<circle cx={900} cy={1150} r={98} fill={`url(#${id}p)`} />
			</Support>
			<Texte x={900} y={1186} p="montserrat-800" c={104} f="#ffffff" l={160}>
				{d.type === "anniversaire" ? "+1" : d.jour}
			</Texte>
			<Texte x={420} y={1440} p="montserrat-800" c={56} f="#ffffff" e={2} l={420}>
				{maj(m.a)}
			</Texte>
			<path
				d="M610 1420C690 1408 800 1410 880 1400C900 1398 902 1420 884 1428C860 1440 880 1450 906 1452"
				fill="none"
				stroke="#ffffff"
				stroke-width="11"
				stroke-linecap="round"
			/>
			<Texte x={540} y={1620} p="leckerli-one" c={250} f="#ffffff" l={800}>
				{m.b}
			</Texte>
			<path
				d="M300 1690C460 1660 640 1664 780 1674"
				fill="none"
				stroke="#ffffff"
				stroke-width="11"
				stroke-linecap="round"
			/>
			{[
				[206, 1420, 26],
				[262, 1392, 15],
				[166, 1466, 14],
				[232, 1692, 24],
				[846, 1676, 17],
				[940, 1540, 15],
			].map(([x, y, r]) => (
				<Etoile x={x} y={y} r={r} f="#ffffff" tourne={x % 30} />
			))}
			<Texte x={540} y={1788} p="montserrat-500" c={42} f="#ffffff" l={900}>
				{rendezVous(d)}
			</Texte>
		</>
	);
};

const Cuivre: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d);
	return (
		<>
			<radialGradient id={`${id}f`} cx=".5" cy=".28" r=".72">
				<stop stop-color="#d18a55" />
				<stop offset=".55" stop-color="#a86336" />
				<stop offset="1" stop-color="#3b1e0e" />
			</radialGradient>
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<Qui p={s.un} x={540} haut={210} bas={1760} tete={[270, 370]} large={1140} />
			<Voile id={`${id}v`} c="#070504" y={980} fin={1500} o={0.98} />
			<Degrade id={`${id}g`} c={["#fff0cf", "#e7b678", "#c98645", "#f6d9ac"]} sens="biais" />
			<Texte x={500} y={1330} p="outfit-400" c={60} f="#f6dfbd" e={10} l={640}>
				{maj(m.a)}
			</Texte>
			<Texte x={540} y={1540} p="mr-dafoe" c={360} f={`url(#${id}g)`} l={920}>
				{m.b}
			</Texte>
			<path
				d="M330 1636C470 1600 640 1576 740 1580C700 1592 680 1606 720 1606C770 1604 800 1592 830 1586C800 1606 760 1622 700 1624C650 1624 650 1608 672 1598C560 1604 440 1622 330 1644Z"
				fill="#c98645"
			/>
			<Texte x={540} y={b ? 1700 : 1724} p="outfit-500" c={64} f="#f6dfbd" l={820}>
				{b ? a : ""}
			</Texte>
			<Texte x={540} y={b ? 1766 : 1734} p="outfit-800" c={b ? 70 : 92} f="#fbe7c6" l={880}>
				{maj(b || a)}
			</Texte>
			<Texte x={540} y={1828} p="montserrat-500" c={36} f="#e7c39a" l={920}>
				{convier(d)}
			</Texte>
		</>
	);
};

const Didone: Modele = ({ s }) => {
	const { d, id, m } = s;
	return (
		<>
			<Decor s={s} />
			<Qui p={s.un} x={550} haut={150} bas={1900} tete={[410, 520]} large={1180} />
			<Voile id={`${id}v`} c="#070a14" y={900} fin={1560} o={0.96} />
			<Degrade id={`${id}g`} c={["#f0bd4c", "#a86c12"]} sens="biais" />
			<Support t={[maj(`${d.jour} ${moisCourt(d)}`), d.annee]}>
				<circle cx={190} cy={690} r={126} fill={`url(#${id}g)`} stroke="#d8dbe0" stroke-width="9" />
			</Support>
			<Texte x={190} y={682} p="gloock" c={60} f="#ffffff" l={210}>
				{maj(`${d.jour} ${moisCourt(d)}`)}
			</Texte>
			<Texte x={190} y={744} p="gloock" c={58} f="#ffffff" l={190}>
				{d.annee}
			</Texte>
			<Texte x={530} y={1380} p="gloock" c={270} f="#ffffff" e={-5} l={760}>
				{m.a}
			</Texte>
			<Texte x={540} y={1570} p="gloock" c={270} f="#ffffff" e={-5} l={920}>
				{m.b}
			</Texte>
			<Texte x={540} y={1690} p="montserrat-600" c={74} f="#ffffff" e={3} l={900}>
				{maj(nomEntier(d))}
			</Texte>
			<Paragraphe
				x={540}
				y={1760}
				p="montserrat-500"
				c={42}
				f="#e6e8ee"
				l={880}
				n={2}
				i={1.25}
				t={maj(rendezVous(d))}
			/>
		</>
	);
};

const BleuGeant: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		[h1, h2] = moities(m);
	return (
		<>
			<radialGradient id={`${id}f`} cx=".5" cy=".5" r=".5">
				<stop stop-color="#1b8fe0" />
				<stop offset=".6" stop-color="#083a66" />
				<stop offset="1" stop-color="#03060b" />
			</radialGradient>
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<Voile id={`${id}h`} c="#03060b" y={420} fin={0} haut />
			<Degrade id={`${id}g`} unite={[780, 1240]} c={["#c3e0f6", "#7cc3f3", "#2f8fdb"]} />
			<Bloc t={maj(h1)} p="archivo-black" x={505} y={760} l={900} h={360} f="#c3e0f6" min={0.6} />
			<Bloc
				t={maj(h2)}
				p="archivo-black"
				x={505}
				y={1220}
				l={900}
				h={420}
				f={`url(#${id}g)`}
				min={0.45}
			/>
			{coupable(m) && (
				<Texte
					x={330}
					y={390}
					p="mrs-saint-delafield"
					c={330}
					f="#3c9df0"
					l={580}
					{...contour("#3c9df0", 2)}
				>
					{m.a}
				</Texte>
			)}
			<Qui p={s.un} x={510} haut={640} bas={2060} tete={[320, 430]} large={1040} />
			<Voile id={`${id}v`} c="#03060b" y={1300} fin={1740} o={0.95} />
			<g transform="rotate(-90 1030 860)">
				<Texte x={1030} y={860} p="montserrat-600" c={30} f="#ffffff" e={18} l={860}>
					{maj(m.ouverture)}
				</Texte>
			</g>
			<Texte x={1000} y={1640} p="bebas-neue" c={230} f="#ffffff" a="end" l={860}>
				{maj(a)}
			</Texte>
			<Texte x={1000} y={1738} p="bebas-neue" c={112} f="#3c9df0" a="end" l={680}>
				{maj(b)}
			</Texte>
			<Support t={[jour2(d), d.numeroMois]}>
				<rect x={80} y={1664} width={104} height={76} fill="#2f8fdb" />
				<rect
					x={80}
					y={1664}
					width={208}
					height={76}
					fill="none"
					stroke="#2f8fdb"
					stroke-width="5"
				/>
			</Support>
			<Texte x={132} y={1723} p="montserrat-800" c={58} f="#ffffff" l={92}>
				{jour2(d)}
			</Texte>
			<Texte x={236} y={1723} p="montserrat-800" c={58} f="#3c9df0" l={92}>
				{d.numeroMois}
			</Texte>
			<Texte x={540} y={1816} p="montserrat-600" c={42} f="#cfe7fa" l={920}>
				{[d.annee, d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Miroir: Modele = ({ s }) => {
	const { d, id, m } = s,
		p = "league-gothic",
		h = 330,
		y = 760,
		mot = maj(m.b),
		haut = h / cap(p);
	return (
		<>
			<radialGradient id={`${id}f`} cx=".5" cy=".42" r=".72">
				<stop stop-color="#c3c4c8" />
				<stop offset=".6" stop-color="#7b7c83" />
				<stop offset="1" stop-color="#3f4048" />
			</radialGradient>
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			{[y - h * 1.12, y + h * 1.12].map((v, n) => (
				<g
					transform={`translate(0 ${n ? 2 * y + 34 : 2 * (y - h) - 60}) scale(1 -1)`}
					opacity={n ? 0.16 : 0.12}
				>
					<Bloc
						t={mot}
						p={p}
						y={n ? y : y - h * 0}
						l={940}
						h={h}
						f="#26272c"
						min={0.5}
						data-n={Math.round(v + haut)}
					/>
				</g>
			))}
			<Texte x={74} y={y - h - 34} p="montserrat-800" c={92} f="#ffffff" a="start" l={620}>
				{maj(m.a)}
			</Texte>
			<Bloc t={mot} p={p} y={y} l={940} h={h} f="#ffffff" min={0.5} />
			<circle cx={520} cy={1500} r={400} fill="none" stroke="#f59f0a" stroke-width="66" />
			<Posee
				p={s.un}
				pied={{ x: 540, haut: 470, bas: 2100, tete: [230, 330], large: 900 }}
				coupe={{ x: 540, haut: 480, bas: 2000, tete: [320, 420], large: 1040 }}
			/>
			<Voile id={`${id}v`} c="#1d1e24" y={1330} fin={1800} o={0.95} />
			<Degrade id={`${id}g`} c={["#2f3037", "#8a8b92"]} />
			<Support t={[chiffres(d, ":").slice(0, 5)]}>
				<circle
					cx={880}
					cy={1190}
					r={126}
					fill={`url(#${id}g)`}
					stroke="#ffffff"
					stroke-width="9"
				/>
			</Support>
			<Texte x={880} y={1234} p="bebas-neue" c={124} f="#ffffff" l={220}>
				{chiffres(d, ":").slice(0, 5)}
			</Texte>
			<Paragraphe
				x={80}
				y={1610}
				p="montserrat-800"
				c={92}
				f="#ffffff"
				a="start"
				l={900}
				n={2}
				i={1.02}
				t={nomEntier(d)}
			/>
			<Texte x={540} y={1812} p="montserrat-600" c={42} f="#ffd796" l={920}>
				{convier(d)}
			</Texte>
		</>
	);
};

const Tranches: Modele = ({ s }) => {
	const { d, id, m } = s,
		bandes = [
			[64, 470, 226, 940],
			[312, 380, 210, 1080],
			[544, 480, 210, 1080],
			[776, 470, 240, 940],
		],
		photo = <Cadre p={s.un} x={40} y={360} l={1000} h={1220} serre={0.82} />;
	return (
		<>
			<radialGradient id={`${id}f`} cx=".62" cy=".62" r=".7">
				<stop stop-color="#8f1550" />
				<stop offset="1" stop-color="#2b0819" />
			</radialGradient>
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<pattern
				id={`${id}t`}
				width="44"
				height="44"
				patternUnits="userSpaceOnUse"
				patternTransform="rotate(-45)"
			>
				<rect width="44" height="9" fill="#d63c7d" />
			</pattern>
			<radialGradient id={`${id}q`}>
				<stop offset=".3" stop-color="#ffffff" />
				<stop offset="1" stop-color="#000000" />
			</radialGradient>
			<mask id={`${id}k`} maskUnits="userSpaceOnUse" x="-40" y="-40" width="1160" height="2000">
				<circle cx="60" cy="1360" r="620" fill={`url(#${id}q)`} />
				<circle cx="1020" cy="420" r="560" fill={`url(#${id}q)`} />
			</mask>
			<rect {...PLEIN} fill={`url(#${id}t)`} mask={`url(#${id}k)`} />
			<Texte x={330} y={150} p="outfit-400" c={104} f="#ffffff" l={620}>
				{m.a}
			</Texte>
			<Texte
				x={420}
				y={340}
				p="mrs-saint-delafield"
				c={250}
				f="#ffffff"
				l={680}
				{...contour("#ffffff", 4)}
			>
				{m.b}
			</Texte>
			<clipPath id={`${id}o`}>
				<circle cx={540} cy={950} r={496} />
			</clipPath>
			<clipPath id={`${id}a`}>
				{[0, 3].map((n) => (
					<rect
						x={bandes[n][0]}
						y={bandes[n][1]}
						width={bandes[n][2]}
						height={bandes[n][3]}
						transform="rotate(4 540 950)"
					/>
				))}
			</clipPath>
			<clipPath id={`${id}b`}>
				{[1, 2].map((n) => (
					<rect
						x={bandes[n][0]}
						y={bandes[n][1]}
						width={bandes[n][2]}
						height={bandes[n][3]}
						rx={54}
						transform="rotate(4 540 950)"
					/>
				))}
			</clipPath>
			<g clip-path={`url(#${id}o)`}>
				<g clip-path={`url(#${id}a)`}>{photo}</g>
			</g>
			<g clip-path={`url(#${id}b)`}>{photo}</g>
			<Support t={[d.jour, maj(moisCourt(d)), d.annee]}>
				<>
					<circle cx={900} cy={1370} r={150} fill="#7a1145" />
					<circle cx={900} cy={1370} r={122} fill="#ffffff" />
				</>
			</Support>
			{[d.jour, maj(moisCourt(d)), d.annee].map((t, n) => (
				<Texte x={900} y={1336 + n * 62} p="gloock" c={64} f="#7a1145" l={170}>
					{t}
				</Texte>
			))}
			<circle cx={110} cy={480} r={46} fill="none" stroke="#2f8fb8" stroke-width="4" />
			<circle cx={940} cy={1660} r={46} fill="none" stroke="#c9a53a" stroke-width="4" />
			<path d="M890 170L980 250L870 270Z" fill="none" stroke="#c9a53a" stroke-width="4" />
			<path d="M90 1560L180 1540L160 1640Z" fill="none" stroke="#5a67c9" stroke-width="4" />
			<Texte x={540} y={1690} p="outfit-500" c={132} f="#ffffff" l={760}>
				{nomEntier(d)}
			</Texte>
			<Texte x={540} y={1792} p="montserrat-600" c={42} f="#ffd3e4" l={900}>
				{rendezVous(d)}
			</Texte>
		</>
	);
};

const Serpentins: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		anglais = m.b === "Birthday",
		lie = anglais ? m.b : m.a,
		gras = maj(anglais ? m.a : m.b);
	return (
		<>
			<Decor s={s} />
			<radialGradient id={`${id}o`}>
				<stop stop-color="#ff9d2e" stop-opacity=".7" />
				<stop offset="1" stop-color="#ff9d2e" stop-opacity="0" />
			</radialGradient>
			<circle cx={480} cy={560} r={420} fill={`url(#${id}o)`} opacity=".55" />
			<Qui p={s.un} x={500} haut={150} bas={1720} tete={[310, 410]} large={1040} />
			<Voile id={`${id}v`} c="#1f1b1b" y={960} fin={1500} o={0.97} />
			<Texte
				x={600}
				y={1420}
				p="mrs-saint-delafield"
				c={440}
				f="#ffffff"
				l={820}
				{...contour("#ffffff", 4)}
			>
				{lie}
			</Texte>
			<Etiquette
				x={80}
				y={1330}
				a="start"
				fond="#e81123"
				r={10}
				h={78}
				p="montserrat-800"
				c={48}
				f="#ffffff"
				l={300}
			>
				{maj(`${d.jour} ${moisCourt(d)}`)}
			</Etiquette>
			<Bloc t={gras} p="montserrat-900" y={1630} l={940} h={200} f="#ffffff" min={0.7} max={1.05} />
			<Texte x={540} y={1728} p="open-sans" c={72} f="#ffffff" l={900}>
				{[a, b && maj(b)].filter(Boolean).join(" ")}
			</Texte>
			<Texte x={540} y={1804} p="montserrat-600" c={40} f="#ffd59a" l={920}>
				{[d.annee, d.heure, d.lieu].filter(Boolean).join(" · ")}
			</Texte>
		</>
	);
};

const Panneaux: Modele = ({ s }) => {
	const { d, id, m } = s;
	return (
		<>
			<Degrade id={`${id}f`} c={["#a3201d", "#8f1614", "#3d0706"]} />
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<Degrade id={`${id}p`} c={["#5f0c0b", "#c33a33", "#7d1412"]} sens="droite" />
			{[120, 760].map((x) => (
				<>
					<rect x={x + 14} y={-10} width={200} height={1300} fill="#2f0404" opacity=".45" />
					<rect x={x} y={-10} width={200} height={1300} fill={`url(#${id}p)`} opacity=".9" />
					<path
						d="M50 84C16 60 10 42 16 29C24 13 43 16 50 32C57 16 76 13 84 29C90 42 84 60 50 84Z"
						transform={`translate(${x + 36} 34) scale(1.28)`}
						fill="#ffffff"
					/>
					<Texte x={x + 100} y={104} p="bebas-neue" c={38} f="#a3201d" l={70}>
						{m.sigle}
					</Texte>
				</>
			))}
			<path
				d="M930 70H1016V1180"
				fill="none"
				stroke="#ffffff"
				stroke-opacity=".6"
				stroke-width="3"
			/>
			<radialGradient id={`${id}h`}>
				<stop offset=".35" stop-color="#ffffff" stop-opacity=".95" />
				<stop offset="1" stop-color="#ffffff" stop-opacity="0" />
			</radialGradient>
			<circle cx={540} cy={560} r={520} fill={`url(#${id}h)`} opacity=".85" />
			<Qui p={s.un} x={560} haut={230} bas={1760} tete={[350, 460]} large={1060} />
			<Voile id={`${id}v`} c="#2a0403" y={960} fin={1560} o={0.96} />
			<Texte
				x={250}
				y={1090}
				p="mrs-saint-delafield"
				c={210}
				f="#ffffff"
				l={420}
				{...contour("#ffffff", 2)}
			>
				{m.a}
			</Texte>
			<Texte x={60} y={1270} p="league-gothic" c={170} f="#ffffff" a="start" l={520}>
				{maj(m.b)}
			</Texte>
			<Texte
				x={540}
				y={1610}
				p="mrs-saint-delafield"
				c={500}
				f="#ffffff"
				l={940}
				{...contour("#ffffff", 12)}
			>
				{nomEntier(d)}
			</Texte>
			<Texte x={540} y={1736} p="outfit-500" c={60} f="#ffffff" e={2} l={900}>
				{maj(`${jourMois(d)} ${d.annee}`)}
			</Texte>
			<Texte x={540} y={1806} p="outfit-500" c={42} f="#ffd4cf" l={900}>
				{rendezVous(d)}
			</Texte>
		</>
	);
};

const Tulipes: Modele = ({ s }) => {
	const { d, id, m } = s;
	return (
		<>
			<Degrade id={`${id}f`} c={["#a90000", "#e20505", "#d00404", "#2f0202"]} />
			<rect {...PLEIN} fill={`url(#${id}f)`} />
			<filter id={`${id}b`} x="-20%" y="-10%" width="140%" height="120%">
				<feGaussianBlur stdDeviation="14" />
			</filter>
			<rect
				x={190}
				y={-420}
				width={700}
				height={1560}
				rx={350}
				fill="#ffffff"
				filter={`url(#${id}b)`}
			/>
			<Objet n="petale-rose" x={960} y={330} l={110} h={88} />
			<Objet n="petale-rose-2" x={110} y={400} l={92} h={116} />
			<Qui p={s.un} x={530} haut={270} bas={1760} tete={[360, 460]} large={1060} />
			<Objet n="petale-rose" x={840} y={1080} l={90} h={72} tourne={40} />
			<Degrade
				id={`${id}t`}
				unite={[1330, 1920]}
				c={[
					["#ff0a05", 0, 1],
					["#c80503", 0.4, 1],
					["#230101", 1, 1],
				]}
			/>
			<image
				href="/modeles/tulipes-avant.webp"
				x={-20}
				y={1180}
				width={1120}
				height={240}
				preserveAspectRatio="none"
			/>
			<rect x={-4} y={1404} width={L + 8} height={530} fill={`url(#${id}t)`} />
			<image
				href="/modeles/tulipes-avant.webp"
				x={-60}
				y={1330}
				width={1240}
				height={250}
				preserveAspectRatio="none"
				opacity=".9"
				transform="translate(1080 0) scale(-1 1)"
			/>
			<Voile id={`${id}v`} c="#5a0202" y={1440} fin={1920} o={0.9} />
			<Support t={[d.jour]}>
				<circle
					cx={936}
					cy={1230}
					r={92}
					fill="#b80404"
					fill-opacity=".55"
					stroke="#ff9a72"
					stroke-width="7"
				/>
			</Support>
			<Texte x={936} y={1262} p="gilda-display" c={100} f="#ffffff" l={130}>
				{d.jour}
			</Texte>
			<Penche x={936} y={1376}>
				<Texte x={936} y={1376} p="outfit-500" c={48} f="#ffffff" l={230}>
					{d.mois.charAt(0).toUpperCase() + d.mois.slice(1)}
				</Texte>
			</Penche>
			<Ombre id={`${id}o`} y={6} r={8} c="#5a0202" o={0.7} />
			<g filter={`url(#${id}o)`}>
				<Texte
					x={510}
					y={1600}
					p="mrs-saint-delafield"
					c={470}
					f="#fff0b4"
					l={900}
					{...contour("#fff0b4", 9)}
				>
					{nomEntier(d)}
				</Texte>
			</g>
			<Etiquette
				x={540}
				y={1698}
				fond="#ffe26b"
				r={42}
				h={84}
				p="montserrat-800"
				c={48}
				f="#b30606"
				l={760}
			>
				{titre(m)}
			</Etiquette>
			<Texte x={540} y={1806} p="montserrat-500" c={40} f="#ffe3d6" l={920}>
				{convier(d)}
			</Texte>
		</>
	);
};

const FeuillesOr: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d),
		brun = "#3a2408";
	return (
		<>
			<Decor s={s} />
			{s.paire ? (
				<>
					<Fonte id={`${id}m`} y={960} fin={1290} />
					<Qui
						p={s.un}
						x={420}
						haut={160}
						bas={1400}
						tete={[330, 410]}
						large={880}
						masque={`url(#${id}m)`}
					/>
					<Qui p={s.deux} x={800} haut={560} bas={2000} tete={[210, 290]} large={700} />
				</>
			) : (
				<Qui p={s.un} x={620} haut={200} bas={1980} tete={[300, 400]} large={980} />
			)}
			<Voile id={`${id}v`} c="#fbf7ee" y={1190} fin={1560} o={0.96} />
			<Degrade id={`${id}g`} c={["#8a5a16", "#d9a24a", "#7a4a0e"]} sens="biais" />
			<Support t={[d.jour, maj(d.mois)]}>
				<circle cx={190} cy={330} r={132} fill={`url(#${id}g)`} />
				<circle cx={190} cy={330} r={116} fill="none" stroke="#ffffff" stroke-width="4" />
			</Support>
			<Texte x={190} y={330} p="bebas-neue" c={120} f="#ffffff" l={190}>
				{d.jour}
			</Texte>
			<Texte x={190} y={406} p="bebas-neue" c={78} f="#ffffff" l={190}>
				{maj(d.mois)}
			</Texte>
			<Degrade id={`${id}h`} c={["#c98a34", "#4a2d0a"]} sens="droite" />
			<Etiquette
				x={80}
				y={1346}
				a="start"
				fond={`url(#${id}h)`}
				h={80}
				p="montserrat-600"
				c={52}
				f="#ffffff"
				l={520}
			>
				{maj(m.a)}
			</Etiquette>
			<Etiquette
				x={130}
				y={1434}
				a="start"
				fond={brun}
				h={80}
				p="montserrat-600"
				c={52}
				f="#ffffff"
				l={620}
			>
				{maj(m.b)}
			</Etiquette>
			<Degrade id={`${id}n`} c={[brun, "#6d430f", "#c58a35"]} sens="droite" />
			<Texte x={70} y={1620} p="mr-dafoe" c={250} f={`url(#${id}n)`} a="start" l={820}>
				{a}
			</Texte>
			<Texte x={100} y={1712} p="montserrat-600" c={86} f={brun} a="start" l={860}>
				{b}
			</Texte>
			<Penche x={100} y={1770}>
				<Paragraphe
					x={100}
					y={b ? 1780 : 1720}
					p="montserrat-600"
					c={40}
					f={brun}
					a="start"
					l={880}
					n={2}
					i={1.2}
					t={convier(d)}
				/>
			</Penche>
		</>
	);
};

const PetalesRoses: Modele = ({ s }) => {
	const { d, id, m } = s,
		brun = "#4a0d12",
		[u, v, w] = m.voeux;
	return (
		<>
			<Decor s={s} />
			<Texte x={540} y={120} p="outfit-500" c={42} f={brun} e={20} l={900}>
				{maj(`${u}, ${v} & ${w}`)}
			</Texte>
			<Fonte id={`${id}m`} y={860} fin={1200} />
			<Qui
				p={s.deux}
				x={770}
				haut={180}
				bas={1400}
				tete={[350, 430]}
				large={880}
				opacite={0.5}
				masque={`url(#${id}m)`}
			/>
			<Posee
				p={s.un}
				pied={{ x: 290, haut: 260, bas: 1740, tete: [150, 250], large: 480 }}
				coupe={{ x: 380, haut: 480, bas: 1900, tete: [290, 370], large: 890 }}
			/>
			<Voile id={`${id}v`} c="#fdf3f1" y={1180} fin={1620} o={0.96} />
			<Support t={[d.jour, maj(moisCourt(d))]}>
				<circle cx={910} cy={1150} r={112} fill="#fdf3f1" opacity=".86" />
			</Support>
			<Cercle
				id={`${id}c`}
				cx={910}
				cy={1150}
				r={84}
				etendue={345}
				p="montserrat-700"
				c={26}
				f={brun}
			>
				{`${maj(jourMois(d))} · ${maj(jourMois(d))} · `}
			</Cercle>
			<Texte x={910} y={1152} p="montserrat-800" c={48} f={brun} l={120}>
				{d.jour}
			</Texte>
			<Texte x={910} y={1190} p="montserrat-800" c={36} f={brun} l={126}>
				{maj(moisCourt(d))}
			</Texte>
			<Texte x={80} y={1470} p="unbounded-800" c={150} f={brun} a="start" l={700}>
				{m.a}
			</Texte>
			<Texte x={80} y={1610} p="unbounded-800" c={150} f={brun} a="start" l={920}>
				{m.b}
			</Texte>
			<Texte
				x={640}
				y={1752}
				p="mrs-saint-delafield"
				c={190}
				f={brun}
				l={760}
				{...contour(brun, 3)}
			>
				{nomEntier(d)}
			</Texte>
			<Texte x={540} y={1816} p="outfit-600" c={42} f={brun} l={920}>
				{convier(d)}
			</Texte>
		</>
	);
};

const JardinRoses: Modele = ({ s }) => {
	const { d, id, m } = s,
		[a, b] = appel(d);
	return (
		<>
			<Decor s={s} />
			<Objet n="rose-jardin-1" x={250} y={740} l={370} h={332} />
			<Objet n="rose-jardin-2" x={150} y={1060} l={330} h={359} />
			<Objet n="rose-jardin-3" x={900} y={880} l={330} h={601} />
			<Qui p={s.un} x={540} haut={270} bas={1900} tete={[250, 350]} large={960} />
			<image
				href="/modeles/jardin-roses-avant.webp"
				x={-20}
				y={1220}
				width={1120}
				height={726}
				preserveAspectRatio="none"
			/>
			<Voile id={`${id}v`} c="#2a1118" y={1160} fin={1760} o={0.72} />
			<Texte x={80} y={210} p="outfit-400" c={86} f="#ffffff" a="start" l={330}>
				{d.mois.charAt(0).toUpperCase() + d.mois.slice(1)}
			</Texte>
			<Texte x={74} y={350} p="outfit-400" c={160} f="#ffffff" a="start" l={240}>
				{jour2(d)}
			</Texte>
			<Texte x={1000} y={210} p="elsie-900" c={96} f="#ffffff" a="end" l={400}>
				{a}
			</Texte>
			<Texte x={1000} y={306} p="elsie-900" c={96} f="#ffffff" a="end" l={400}>
				{b}
			</Texte>
			<Ombre id={`${id}o`} y={6} r={10} o={0.4} />
			<g filter={`url(#${id}o)`}>
				<Texte x={530} y={1470} p="outfit-500" c={260} f="#ffffff" e={-13} l={760}>
					{m.a}
				</Texte>
				<Texte x={530} y={1670} p="outfit-500" c={260} f="#ffffff" e={-13} l={940}>
					{m.b}
				</Texte>
			</g>
			<Paragraphe
				x={540}
				y={1764}
				p="outfit-500"
				c={42}
				f="#ffe6ea"
				l={860}
				n={2}
				i={1.25}
				t={convier(d)}
			/>
		</>
	);
};

const Magnolias: Modele = ({ s }) => {
	const { d, id, m } = s,
		creme = "#fff3cf";
	return (
		<>
			<Decor s={s} />
			<circle
				cx={540}
				cy={820}
				r={390}
				fill="none"
				stroke="#ffffff"
				stroke-width="13"
				opacity=".9"
			/>
			<Qui p={s.un} x={530} haut={300} bas={1880} tete={[290, 390]} large={1000} />
			<image
				href="/modeles/magnolias-avant.webp"
				x={-20}
				y={1290}
				width={1120}
				height={700}
				preserveAspectRatio="none"
			/>
			<Voile id={`${id}v`} c="#4a320a" y={1120} fin={1700} o={0.85} />
			<Texte x={80} y={180} p="montserrat-800" c={70} f={creme} a="start" l={360}>
				{maj(d.mois)}
			</Texte>
			<Texte x={80} y={254} p="montserrat-800" c={70} f={creme} a="start" l={170}>
				{jour2(d)}
			</Texte>
			<path
				d="M196 200H290V262H196ZM196 220H290M214 190V206M272 190V206M214 236H226M238 236H250M262 236H274M214 250H226M238 250H250"
				fill="none"
				stroke={creme}
				stroke-width="6"
			/>
			<Texte x={440} y={1370} p="montserrat-800" c={210} f={creme} e={-9} l={760}>
				{m.a.toLowerCase()}
			</Texte>
			<rect x={850} y={1270} width={116} height={100} rx={18} fill="#f3a216" />
			<path
				d="M50 84C16 60 10 42 16 29C24 13 43 16 50 32C57 16 76 13 84 29C90 42 84 60 50 84Z"
				transform="translate(868 1278) scale(.8)"
				fill="#ffffff"
			/>
			<Texte x={540} y={1540} p="montserrat-800" c={210} f={creme} e={-9} l={930}>
				{m.b.toLowerCase()}
			</Texte>
			<Texte
				x={600}
				y={1660}
				p="mrs-saint-delafield"
				c={270}
				f="#ffc52a"
				l={820}
				{...contour("#ffc52a", 4)}
			>
				{nomEntier(d)}
			</Texte>
			<Paragraphe
				x={540}
				y={1760}
				p="montserrat-600"
				c={44}
				f={creme}
				l={860}
				n={2}
				i={1.28}
				t={convier(d)}
			/>
		</>
	);
};

export const FETES2: Record<string, Modele> = {
	chevrons: Chevrons,
	"ruban-orange": RubanOrange,
	braise: Braise,
	"lettres-photo": LettresPhoto,
	"chiffre-rouge": ChiffreRouge,
	monochrome: Monochrome,
	neons: Neons,
	"halo-rouge": HaloRouge,
	cuivre: Cuivre,
	didone: Didone,
	"bleu-geant": BleuGeant,
	miroir: Miroir,
	tranches: Tranches,
	serpentins: Serpentins,
	panneaux: Panneaux,
	tulipes: Tulipes,
	"feuilles-or": FeuillesOr,
	"petales-roses": PetalesRoses,
	"jardin-roses": JardinRoses,
	magnolias: Magnolias,
};
