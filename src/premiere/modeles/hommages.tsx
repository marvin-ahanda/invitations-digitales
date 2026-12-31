/** Les modèles d'hommage : sobres, et toujours en retenue. */
import type { Donnees } from "../../affiches/donnees.ts";
import { L } from "../../affiches/pieces.tsx";
import {
	Bloc,
	Cadre,
	contour,
	corpsPour,
	Decor,
	Degrade,
	Etiquette,
	Fonte,
	Gris,
	jourMois,
	maj,
	Objet,
	Ombre,
	Paragraphe,
	Penche,
	Qui,
	rendezVous,
	Support,
	Texte,
	Voile,
} from "./moteur.tsx";
import type { Modele } from "./moteur.tsx";
import { partager } from "./mots.ts";
import type { Mots } from "./mots.ts";

const DOR = ["#fff0b8", "#eeb94a", "#b9770f", "#ffe39a"];
const CIVILS =
	/^(papa|maman|mama|pa|ma|p[èe]re|m[èe]re|m\.|mme|monsieur|madame|feu|feue|veuve|dr|docteur|pr|professeur|chef|sa majest[ée]|t[ao]nton|tante|pasteur|abb[ée])$/i;
/** « Papa Emmanuel Tchoumi » : comment on l'appelle, son prénom, et son nom. */
function defunt(d: Donnees) {
	const mots = d.noms.join(" & ").trim().split(/\s+/),
		civil = mots.length > 1 && CIVILS.test(mots[0]) ? (mots.shift() ?? "") : "",
		nom = mots.length > 1 ? (mots.pop() ?? "") : "";
	return { civil, prenom: mots.join(" "), nom };
}
const choix = <T,>(m: Mots, en: T, fr: T): T => (m.langue === "en" ? en : fr);
/** Le grand titre du modèle, ou celui que le client a écrit, dans le même nombre de places. */
const grand = (m: Mots, en: Array<string>, fr: Array<string>) =>
	m.libre ? partager(m.libre, en.length) : choix(m, en, fr);
const ans = (d: Donnees, m: Mots) => (d.age ? `${d.age} ${choix(m, "yrs", "ans")}` : "");

const ChiffreGris: Modele = ({ s }) => {
	const { d, id, m } = s,
		{ civil, prenom, nom } = defunt(d),
		[t1, t2] = grand(m, ["Called to", "Glory"], ["Dans la", "Lumière"]);
	return (
		<>
			<Decor s={s} />
			<Gris id={`${id}g`} />
			<Bloc
				t={d.age || d.annee}
				p="bowlby-one"
				y={960}
				l={900}
				h={760}
				f="#c9c9c9"
				min={0.4}
				opacity=".5"
			/>
			<Qui
				p={s.un}
				x={540}
				haut={190}
				bas={1640}
				tete={[400, 490]}
				large={1080}
				filtre={`url(#${id}g)`}
			/>
			<Voile id={`${id}v`} c="#161616" y={830} fin={1330} o={0.98} />
			<Degrade id={`${id}o`} c={DOR} sens="biais" />
			<Texte
				x={540}
				y={1170}
				p="patrick-hand"
				c={150}
				f={`url(#${id}o)`}
				l={760}
				{...contour("#161616", 14)}
			>
				{t1}
			</Texte>
			<Texte
				x={540}
				y={1310}
				p="patrick-hand"
				c={190}
				f={`url(#${id}o)`}
				l={820}
				{...contour("#161616", 14)}
			>
				{t2}
			</Texte>
			<Texte x={540} y={1424} p="marcellus" c={76} f="#ffffff" l={860}>
				{[civil, nom && prenom].filter(Boolean).join(" ")}
			</Texte>
			<Texte x={540} y={1580} p="archivo-black" c={190} f={`url(#${id}o)`} e={-4} l={960}>
				{maj(nom || prenom)}
			</Texte>
			{d.age && (
				<>
					<Support t={[ans(d, m)]}>
						<path d="M250 1660H400M680 1660H830" stroke="#c1121b" stroke-width="3" />
					</Support>
					<Etiquette
						x={540}
						y={1660}
						fond="#d40d18"
						h={96}
						p="outfit-700"
						c={76}
						f="#ffffff"
						l={300}
					>
						{ans(d, m)}
					</Etiquette>
				</>
			)}
			<Support t={[maj(d.date), rendezVous(d)]}>
				<rect x={-4} y={1732} width={L + 8} height={112} fill="#6f6f6f" opacity=".62" />
			</Support>
			<Texte x={540} y={1776} p="outfit-600" c={38} f="#ffffff" e={4} l={960}>
				{maj(d.date)}
			</Texte>
			<Texte x={540} y={1824} p="outfit-500" c={36} f="#ffffff" e={2} l={960}>
				{rendezVous(d)}
			</Texte>
		</>
	);
};

const CielCroix: Modele = ({ s }) => {
	const { d, id, m } = s,
		{ civil, prenom, nom } = defunt(d),
		bleu = "#0b3f86",
		[t1, t2, t3] = grand(m, ["Rest", "in", "Peace"], ["Repose", "en", "Paix"]);
	return (
		<>
			<Decor s={s} />
			<Fonte id={`${id}m`} y={420} fin={720} />
			<Qui
				p={s.deux}
				x={290}
				haut={40}
				bas={1100}
				tete={[270, 340]}
				large={760}
				opacite={0.4}
				masque={`url(#${id}m)`}
			/>
			<Penche x={780} y={200} de={-6}>
				<Texte x={760} y={190} p="playfair-display" c={128} f="#ffffff" l={m.libre ? 520 : 440}>
					{t1}
				</Texte>
				{m.libre ? (
					<Texte x={760} y={318} p="playfair-display" c={128} f="#ffffff" l={520}>
						{[t2, t3].filter(Boolean).join(" ")}
					</Texte>
				) : (
					<>
						<Support t={[t2]}>
							<rect x={600} y={220} width={150} height={104} fill="#ffffff" />
						</Support>
						<Texte x={675} y={304} p="playfair-display" c={100} f={bleu} l={130}>
							{t2}
						</Texte>
						<Texte x={890} y={312} p="playfair-display" c={128} f="#ffffff" l={270}>
							{t3}
						</Texte>
					</>
				)}
			</Penche>
			<Qui p={s.un} x={620} haut={400} bas={1660} tete={[330, 430]} large={960} />
			<path
				d="M-10 1350L30 1366L64 1340L100 1372L150 1390L190 1452L250 1440L300 1466L360 1450L420 1478L500 1462L570 1490L650 1470L720 1492L800 1476L870 1500L940 1480L1000 1494L1090 1466V1930H-10Z"
				fill="#ffffff"
			/>
			<Texte x={60} y={1530} p="playfair-display" c={78} f={bleu} a="start" l={480}>
				{[civil, nom && prenom].filter(Boolean).join(" ")}
			</Texte>
			<Texte x={60} y={1660} p="bebas-neue" c={170} f={bleu} a="start" l={500}>
				{maj(nom || prenom)}
			</Texte>
			<path d="M586 1500V1700" stroke={bleu} stroke-width="6" />
			<Degrade id={`${id}b`} c={["#1a5cb0", "#0a2f6b"]} />
			<Support
				t={[`${jourMois(d)} ${d.annee}`, [d.jourSemaine, d.heure].filter(Boolean).join(" · ")]}
			>
				<rect x={616} y={1580} width={410} height={128} rx={22} fill={`url(#${id}b)`} />
			</Support>
			<Texte x={821} y={1634} p="montserrat-700" c={42} f="#ffffff" l={370}>
				{`${jourMois(d)} ${d.annee}`}
			</Texte>
			<Texte x={821} y={1686} p="montserrat-600" c={38} f="#dce9fb" l={370}>
				{[d.jourSemaine, d.heure].filter(Boolean).join(" · ")}
			</Texte>
			{d.age && (
				<>
					<Support t={[d.age ? choix(m, "AGE", "ÂGE") : "", String(d.age)]}>
						<>
							<Ombre id={`${id}o`} y={8} r={9} o={0.4} />
							<g filter={`url(#${id}o)`}>
								<path
									d="M720 1290H922V1470C922 1510 880 1530 821 1566C762 1530 720 1510 720 1470Z"
									fill={`url(#${id}b)`}
									stroke="#dfe9f6"
									stroke-width="10"
								/>
							</g>
						</>
					</Support>
					<Texte x={821} y={1360} p="montserrat-700" c={50} f="#ffffff" l={170}>
						{choix(m, "AGE", "ÂGE")}
					</Texte>
					<Texte x={821} y={1486} p="bebas-neue" c={150} f="#ffffff" l={170}>
						{d.age}
					</Texte>
				</>
			)}
			<Support t={[d.lieu || choix(m, "Forever in our hearts", "À jamais dans nos cœurs")]}>
				<rect x={-4} y={1746} width={L + 8} height={94} fill={`url(#${id}b)`} />
			</Support>
			<Texte x={540} y={1808} p="montserrat-600" c={42} f="#ffffff" l={980}>
				{d.lieu || choix(m, "Forever in our hearts", "À jamais dans nos cœurs")}
			</Texte>
		</>
	);
};

const Celebration: Modele = ({ s }) => {
	const { d, id, m } = s,
		{ civil, prenom, nom } = defunt(d),
		[t1, t2] = grand(m, ["Celebration of", "Life"], ["Célébration d'une", "Vie"]),
		bleu = "#17179a";
	return (
		<>
			<Decor s={s} />
			<Fonte id={`${id}m`} y={820} fin={1160} />
			<Qui
				p={s.un}
				x={330}
				haut={90}
				bas={1500}
				tete={[330, 410]}
				large={880}
				masque={`url(#${id}m)`}
			/>
			<Texte x={800} y={104} p="cinzel" c={44} f={bleu} e={2} l={460} {...contour("#f4f2fd", 10)}>
				{maj(t1)}
			</Texte>
			<Texte x={800} y={376} p="mrs-saint-delafield" c={280} f={bleu} l={420} {...contour(bleu, 4)}>
				{t2}
			</Texte>
			{(civil || nom) && (
				<g transform="rotate(-4 800 500)">
					<Support t={[maj(civil || prenom)]}>
						<path
							d="M560 462L620 470V452H980V470L1040 462L1012 500L1040 540L980 532V550H620V532L560 540L588 500Z"
							fill="#cc1a20"
						/>
						<rect x={606} y={450} width={388} height={94} fill="#ea2a30" />
					</Support>
					<Texte x={800} y={518} p="marcellus" c={58} f="#ffffff" l={350}>
						{maj(civil || prenom)}
					</Texte>
				</g>
			)}
			<Degrade id={`${id}n`} c={["#080818", "#080818", "#c98a2c"]} sens="droite" />
			<Bloc
				t={maj(nom || prenom)}
				p="league-gothic"
				x={790}
				y={800}
				l={520}
				h={Math.min(210, corpsPour(maj(nom || prenom), "league-gothic", 520, 300) * 0.95)}
				f={`url(#${id}n)`}
				min={0.6}
				max={1.15}
			/>
			<Texte x={790} y={890} p="marcellus" c={84} f={`url(#${id}n)`} l={500}>
				{maj(civil && nom ? prenom : "")}
			</Texte>
			<g transform="rotate(-7 340 1280)">
				<Cadre p={s.deux} x={160} y={1062} l={360} h={446} serre={s.paire ? 0.95 : 1.2} />
				<Objet n="cadre-baroque" x={340} y={1286} l={500} h={575} />
			</g>
			<Degrade id={`${id}b`} c={["#3a4be0", "#10106e"]} />
			{d.age && (
				<>
					<Support t={[choix(m, "AGED", "À L'ÂGE DE"), d.age, choix(m, "YEARS", "ANS")]}>
						<path
							d="M700 1010Q800 980 830 960Q860 980 960 1010V1140C960 1200 900 1230 830 1270C760 1230 700 1200 700 1140Z"
							fill={`url(#${id}b)`}
							stroke="#ffffff"
							stroke-width="12"
						/>
					</Support>
					<Texte x={830} y={1066} p="montserrat-700" c={42} f="#ffffff" l={200}>
						{choix(m, "AGED", "À L'ÂGE DE")}
					</Texte>
					<Texte x={830} y={1164} p="montserrat-800" c={112} f="#ffffff" l={200}>
						{d.age}
					</Texte>
					<Texte x={830} y={1212} p="montserrat-700" c={40} f="#ffffff" l={200}>
						{choix(m, "YEARS", "ANS")}
					</Texte>
				</>
			)}
			<Voile id={`${id}v`} c="#f3f1ff" y={1500} fin={1800} o={0.94} />
			<Support t={[maj(d.jourSemaine), d.jour, maj(d.mois)]}>
				<rect x={650} y={1390} width={186} height={186} rx={26} fill="#10106e" />
			</Support>
			<Texte x={743} y={1440} p="montserrat-600" c={34} f="#ffffff" l={160}>
				{maj(d.jourSemaine)}
			</Texte>
			<Texte x={743} y={1506} p="montserrat-800" c={72} f="#ffffff" l={150}>
				{d.jour}
			</Texte>
			<Texte x={743} y={1552} p="montserrat-600" c={34} f="#ffffff" l={164}>
				{maj(d.mois)}
			</Texte>
			<Support t={[d.heure || d.annee]}>
				<rect x={858} y={1390} width={186} height={186} rx={26} fill="#e2141c" />
			</Support>
			<Texte x={951} y={1512} p="league-gothic" c={104} f="#ffffff" l={156}>
				{d.heure || d.annee}
			</Texte>
			<Paragraphe
				x={540}
				y={1716}
				p="montserrat-700"
				c={52}
				f={bleu}
				l={900}
				n={2}
				i={1.2}
				t={d.lieu || choix(m, "Forever in our hearts", "À jamais dans nos cœurs")}
			/>
		</>
	);
};

const Etincelle: Modele = ({ s }) => {
	const { d, id, m } = s,
		{ civil, prenom, nom } = defunt(d),
		[t1, t2] = grand(m, ["Forever in our", "Hearts"], ["À jamais dans nos", "Cœurs"]);
	return (
		<>
			<Decor s={s} />
			<Gris id={`${id}g`} />
			<radialGradient id={`${id}l`}>
				<stop stop-color="#ffd58a" />
				<stop offset=".25" stop-color="#ff9a1f" stop-opacity=".8" />
				<stop offset="1" stop-color="#ff7a00" stop-opacity="0" />
			</radialGradient>
			<ellipse cx={560} cy={300} rx={520} ry={10} fill={`url(#${id}l)`} />
			<ellipse cx={420} cy={300} rx={150} ry={56} fill={`url(#${id}l)`} opacity=".55" />
			<Qui
				p={s.un}
				x={540}
				haut={450}
				bas={1800}
				tete={[390, 480]}
				large={1080}
				filtre={`url(#${id}g)`}
			/>
			<Voile id={`${id}v`} c="#070707" y={1010} fin={1470} o={0.98} />
			<Degrade id={`${id}o`} c={["#ffe08a", "#f5a21a", "#c96f06"]} />
			<Texte
				x={540}
				y={260}
				p="mrs-saint-delafield"
				c={210}
				f="#f7a823"
				l={860}
				{...contour("#f7a823", 3)}
			>
				{t1}
			</Texte>
			<Texte
				x={560}
				y={430}
				p="mrs-saint-delafield"
				c={250}
				f="#f7a823"
				l={640}
				{...contour("#f7a823", 3)}
			>
				{t2}
			</Texte>
			<Bloc
				t={maj(nom || prenom)}
				p="montserrat-600"
				y={1610}
				l={900}
				h={150}
				f={`url(#${id}o)`}
				min={1}
				max={1}
			/>
			<Texte
				x={540}
				y={1440}
				p="mrs-saint-delafield"
				c={210}
				f="#f7a823"
				l={820}
				{...contour("#f7a823", 3)}
			>
				{[civil, nom && prenom].filter(Boolean).join(" ")}
			</Texte>
			<Texte x={540} y={1700} p="marcellus" c={62} f="#ffffff" e={3} l={900}>
				{[`${jourMois(d)} ${d.annee}`, d.heure].filter(Boolean).join(" · ")}
			</Texte>
			<Paragraphe
				x={540}
				y={1772}
				p="montserrat-500"
				c={42}
				f="#e9dcc4"
				l={880}
				n={2}
				i={1.25}
				t={[ans(d, m) && choix(m, `Aged ${d.age}`, `À l'âge de ${d.age} ans`), d.lieu]
					.filter(Boolean)
					.join(" · ")}
			/>
		</>
	);
};

export const HOMMAGES: Record<string, Modele> = {
	"chiffre-gris": ChiffreGris,
	"ciel-croix": CielCroix,
	celebration: Celebration,
	etincelle: Etincelle,
};
