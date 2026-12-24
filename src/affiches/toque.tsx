/** « Toque » : un grand portrait orangé, un cadre doré et un titre écrit à la main. */
import { Details, Image, Ligne, LigneAjustee, Marque, Personne, Pile } from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";
import { mesure } from "./texte.ts";
import { TITRES } from "./titres.ts";

const BLANC = "#ffffff",
	OR = "#ffc14d";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 735. */
const K = 1.4694;

const PETIT = { p: "montserrat-600", c: 14 } as const;
/** Les fêtes où l'on félicite quelqu'un. */
const REUSSITES = new Set(["diplome", "anniversaire", "naissance", "mariage", "dot", "autre"]);

export const Toque: Dessin = ({ d, photo }) => {
	const nom = d.noms.length === 2 ? d.e.titre : d.e.titre.split(" ")[0],
		prenom = mesure(nom, PETIT.p, PETIT.c, 3) > 230 ? d.annee : nom;
	return (
		<>
			<Image src="toque-fond" />
			<linearGradient
				id="to-lettres"
				gradientUnits="userSpaceOnUse"
				x1="300"
				x2="960"
				y1="0"
				y2="0"
			>
				<stop stop-color="#6b2a00" stop-opacity="0" />
				<stop offset=".22" stop-color="#ff8a1a" stop-opacity=".62" />
				<stop offset="1" stop-color="#ffd84a" stop-opacity=".85" />
			</linearGradient>
			<g transform={`scale(${K})`}>
				<g transform="translate(150 1029) rotate(-90)">
					<LigneAjustee
						x={1016}
						y={0}
						a="end"
						l={614}
						p="montserrat-800"
						c={151}
						f="url(#to-lettres)"
					>
						{d.type === "diplome" ? "BRAVO" : d.fete.toUpperCase()}
					</LigneAjustee>
				</g>
			</g>
			<Personne photo={photo}>
				<linearGradient id="to-corps" x2="0" y2="1">
					<stop stop-color="#5a1706" />
					<stop offset=".75" stop-color="#1d0602" />
					<stop offset="1" stop-color="#050100" stop-opacity="0" />
				</linearGradient>
				<path fill="url(#to-corps)" d={SILHOUETTES.toque} />
				<Cadre d={d} />
			</Personne>
			{REUSSITES.has(d.type) ? (
				<path fill={BLANC} fill-rule="evenodd" d={TITRES.felicitations} />
			) : (
				<Pile
					x={520}
					y={1010}
					l={860}
					h={250}
					rangs={[{ t: d.fete, p: "allison", c: 210, f: BLANC, i: 0.8 }]}
				/>
			)}
			<g transform={`scale(${K})`}>
				<path
					fill={BLANC}
					d="M262 846c14 5 28 6 38 6c7 10 18 24 34 25c96 1 226-11 270-21c5-3 2-5-6-6c-58-7-158-8-262-4c-28 1-52 3-74 0z"
				/>
				<LigneAjustee
					x={440}
					y={866}
					l={210}
					{...PETIT}
					e={prenom.length > 12 ? 3 : 11}
					f="#12a084"
				>
					{prenom}
				</LigneAjustee>
			</g>
			<Pile
				x={540}
				y={1318}
				l={860}
				h={150}
				rangs={[
					{ t: d.e.titre, p: "montserrat-800", c: 50, f: BLANC, i: 1.2, apres: 4 },
					{ t: d.e.surtitre, p: "montserrat-500", c: 29, f: "#f3e3cd", i: 1.35 },
					{ t: d.e.phrase, p: "montserrat-500", c: 29, f: "#f3e3cd", i: 1.35 },
				]}
			/>
			<path d="M340 1488h400" stroke={OR} stroke-width="3" />
			<Details
				d={d}
				x={112}
				y={1514}
				l={864}
				h={d.invite ? 252 : 294}
				s={{
					etiquette: { p: "montserrat-800", c: 25, e: 1.5, f: OR },
					fort: { p: "montserrat-700", c: 32, f: BLANC },
					texte: { p: "montserrat-500", c: 29, f: "#f6ebdd" },
					filet: "#6e4310",
				}}
			/>
			{d.invite && (
				<LigneAjustee x={540} y={1812} l={820} p="montserrat-700" c={32} f={OR}>
					{`Pour ${d.invite}`}
				</LigneAjustee>
			)}
			<Marque x={540} y={1878} />
		</>
	);
};

/** Le cadre doré, avec une toque, tant qu'il n'y a pas de photo. */
const Cadre = ({ d }: { d: Parameters<Dessin>[0]["d"] }) => (
	<>
		<linearGradient id="to-cadre" x2="1" y2="1">
			<stop stop-color="#fff0b0" />
			<stop offset=".5" stop-color="#c98a1e" />
			<stop offset="1" stop-color="#ffe08a" />
		</linearGradient>
		<g transform={`scale(${K}) translate(488 672) rotate(-41)`}>
			<rect
				x="-100"
				y="-133"
				width="200"
				height="266"
				fill="#7a2a08"
				stroke="url(#to-cadre)"
				stroke-width="13"
			/>
			<rect
				x="-88"
				y="-121"
				width="176"
				height="242"
				fill="none"
				stroke="#fff3c4"
				stroke-width="1.500"
			/>
			<g transform="rotate(41)">
				<path
					fill="#1d0a04"
					stroke="#ffd877"
					stroke-width="2"
					stroke-linejoin="round"
					d="M-34-2v26c0 12 68 12 68 0V-2zM0-34L66-8L0 18L-66-8z"
				/>
				<path d="M58-5v34" stroke="#ffd877" stroke-width="2.500" />
				<circle cx="58" cy="32" r="4" fill="#ffd877" />
				<Ligne x={0} y={62} p="montserrat-800" c={22} f="#ffd877">
					{d.annee}
				</Ligne>
			</g>
		</g>
	</>
);
