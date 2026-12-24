/** « Drapé rouge » : un couple en tenue traditionnelle, un drapé de satin et un médaillon. */
import {
	Cercle,
	Coeur,
	COUPLES,
	Image,
	Ligne,
	LigneAjustee,
	Marque,
	Personne,
	Pile,
	Details,
} from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";
import { TITRES } from "./titres.ts";

const BLANC = "#ffffff",
	JAUNE = "#ffd23a",
	ROUGE = "#e3122b";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 736. */
const K = 1.4674;

export const Drape: Dessin = ({ d, photo }) => {
	const tour =
		d.type === "dot" ? "HEUREUX MARIAGE COUTUMIER" : `INVITATION • ${d.fete.toUpperCase()} •`;
	return (
		<>
			<Image src="drape-fond" />
			<g fill-rule="evenodd" stroke-linejoin="round">
				<defs>
					<path id="dr-titre" d={TITRES.retenezLaDate} />
				</defs>
				<use
					href="#dr-titre"
					transform="translate(5 8)"
					fill="#5e1019"
					fill-opacity=".35"
					stroke="#5e1019"
					stroke-opacity=".35"
					stroke-width="16"
				/>
				<use href="#dr-titre" fill={BLANC} stroke={BLANC} stroke-width="16" />
				<use href="#dr-titre" fill={ROUGE} />
			</g>
			<Personne photo={photo}>
				<linearGradient id="dr-corps" x2="0" y2="1">
					<stop stop-color="#d4303d" />
					<stop offset="1" stop-color="#8f0f1b" />
				</linearGradient>
				<linearGradient id="dr-lui" x2="0" y2="1">
					<stop stop-color="#3a3437" />
					<stop offset="1" stop-color="#171315" />
				</linearGradient>
				<path fill="url(#dr-lui)" d={SILHOUETTES.drape} />
				<path
					fill="url(#dr-corps)"
					stroke="#ffd9dc"
					stroke-opacity=".6"
					stroke-width="3"
					d={SILHOUETTES.drape2}
				/>
			</Personne>
			<linearGradient id="dr-disque" x2=".3" y2="1">
				<stop stop-color="#d6414b" />
				<stop offset="1" stop-color="#8a0d15" />
			</linearGradient>
			<linearGradient id="dr-anneau" x2="0" y2="1">
				<stop stop-color="#fdeef0" stop-opacity=".94" />
				<stop offset="1" stop-color="#f3bcc1" stop-opacity=".96" />
			</linearGradient>
			<linearGradient id="dr-bord" x2="0" y2="1">
				<stop stop-color="#f6b9bd" />
				<stop offset="1" stop-color="#d3202c" />
			</linearGradient>
			<g transform={`scale(${K})`}>
				<circle
					cx="564"
					cy="580"
					r="129"
					fill="url(#dr-anneau)"
					stroke="url(#dr-bord)"
					stroke-width="2"
				/>
				<circle cx="564" cy="580" r="92" fill="url(#dr-disque)" stroke={BLANC} stroke-width="3" />
				<Cercle
					id="dr-tour"
					cx={564}
					cy={580}
					r={105}
					etendue={tour.length > 26 ? 340 : 318}
					angle={12}
					p="montserrat-800"
					c={15}
					f="#b3141c"
				>
					{tour}
				</Cercle>
				{d.noms.length === 2 ? (
					<>
						<LigneAjustee x={564} y={562} l={146} p="gilda-display" c={43.5} f={BLANC}>
							{d.noms[0]}
						</LigneAjustee>
						<LigneAjustee x={564} y={618} l={158} p="gilda-display" c={43.5} f={BLANC}>
							{d.noms[1]}
						</LigneAjustee>
						<Ligne x={560} y={590} p="allison" c={46} f={JAUNE}>
							&amp;
						</Ligne>
					</>
				) : (
					<Pile
						x={564}
						y={522}
						l={150}
						h={100}
						rangs={[{ t: d.e.titre, p: "gilda-display", c: 40, f: BLANC, i: 1.05 }]}
					/>
				)}
				<Coeur x={557} y={641} t={17} fill={BLANC} />
				<Coeur x={569} y={649} t={17} fill={BLANC} stroke="#a3121f" stroke-width="7" />
				<g>
					{[
						...(COUPLES.has(d.type)
							? ["Deux cœurs,", "une promesse..."]
							: ["Un moment rare,", "à vivre ensemble..."]),
						"gardez cette date précieusement.",
					].map((t, n) => (
						<Ligne x={23} y={918 + n * 14.6} a="start" p="arimo" c={14.6} f={BLANC}>
							{t}
						</Ligne>
					))}
				</g>
			</g>
			<Pile
				x={540}
				y={1442}
				l={860}
				h={98}
				rangs={[
					{ t: d.e.surtitre, p: "montserrat-700", c: 31, f: BLANC, i: 1.35 },
					{ t: d.e.phrase, p: "montserrat-500", c: 29, f: "#ffecee", i: 1.35 },
				]}
			/>
			<Details
				d={d}
				x={112}
				y={1562}
				l={864}
				h={d.invite ? 212 : 246}
				s={{
					etiquette: { p: "montserrat-800", c: 25, e: 1, f: JAUNE },
					fort: { p: "montserrat-700", c: 32, f: BLANC },
					texte: { p: "montserrat-600", c: 28, f: BLANC },
					filet: "#e98b93",
				}}
			/>
			{d.invite && (
				<LigneAjustee x={540} y={1822} l={820} p="montserrat-700" c={32} f={JAUNE}>
					{`Pour ${d.invite}`}
				</LigneAjustee>
			)}
			<Marque x={540} y={1884} />
		</>
	);
};
