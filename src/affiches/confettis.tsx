/** « Confettis » : un grand mot gris derrière l'enfant, des cœurs et une pluie d'or. */
import { Details, Image, Ligne, LigneAjustee, Marque, Personne, Pile } from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";
import { mesure } from "./texte.ts";

const BORDEAUX = "#550f28";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 697. */
const K = 1.5495;

const ACCENT = /[ÀÂÄÇÉÈÊËÎÏÔÖÙÛÜ]/;

/** Un mot en capitales étiré jusqu'à remplir un cadre. */
const Geant = ({
	y,
	h,
	x = 62,
	l = 582,
	children,
}: {
	y: number;
	h: number;
	x?: number;
	l?: number;
	children: string;
}) => {
	const c = h / 0.7;
	return (
		<g
			transform={`translate(${x + l / 2} ${y + h}) scale(${(l / mesure(children, "montserrat-900", c)).toFixed(3)} 1)`}
		>
			<Ligne x={0} y={0} p="montserrat-900" c={c} f="url(#cf-gris)">
				{children}
			</Ligne>
		</g>
	);
};

export const Confettis: Dessin = ({ d, photo }) => {
	const anniversaire = d.type === "anniversaire",
		mots = d.fete
			.toUpperCase()
			.split(/[ ,]+/)
			.filter((m) => m.length > 2)
			.slice(0, 2);
	return (
		<>
			<radialGradient id="cf-fond" cx=".5" cy=".3" r=".9">
				<stop stop-color="#ffffff" />
				<stop offset=".7" stop-color="#fbfdfd" />
				<stop offset="1" stop-color="#eaf3f2" />
			</radialGradient>
			<linearGradient id="cf-gris" x2="0" y2="1">
				<stop stop-color="#cfcfcf" />
				<stop offset="1" stop-color="#b4b4b5" />
			</linearGradient>
			<path fill="url(#cf-fond)" d="M0 0h1080v1920H0z" />
			<g transform={`scale(${K})`}>
				<LigneAjustee x={345} y={199} l={420} p="montserrat-700" c={33.4} f={BORDEAUX}>
					{`${d.jour} ${d.mois}`}
				</LigneAjustee>
				<Ligne x={345} y={262.5} p="montserrat-700" c={46} e={anniversaire ? 26 : 18} f={BORDEAUX}>
					{anniversaire ? "JOYEUX" : "INVITATION"}
				</Ligne>
				{anniversaire ? (
					<>
						<Geant y={270} h={116}>
							ANNI
						</Geant>
						<Geant y={411} h={163}>
							VER
						</Geant>
						<Geant y={599} h={159} l={202}>
							SA
						</Geant>
						<Geant y={599} h={159} x={413} l={231}>
							IRE
						</Geant>
					</>
				) : (
					mots.map((m, n) => {
						// Un accent dépasse des capitales : le mot descend d'autant.
						const [haut, h] = n ? [411, 347] : mots.length > 1 ? [270, 116] : [330, 260],
							accent = ACCENT.test(m) ? h * 0.2 : 0;
						return (
							<Geant y={haut + accent} h={h - accent}>
								{m}
							</Geant>
						);
					})
				)}
			</g>
			<radialGradient id="cf-sol">
				<stop stop-color="#8b9094" stop-opacity=".5" />
				<stop offset="1" stop-color="#8b9094" stop-opacity="0" />
			</radialGradient>
			<ellipse cx="515" cy="1238" rx="330" ry="34" fill="url(#cf-sol)" />
			<Personne photo={photo}>
				<linearGradient id="cf-corps" x2="0" y2="1">
					<stop stop-color="#7d1c3d" />
					<stop offset="1" stop-color="#430a1e" />
				</linearGradient>
				<path fill="url(#cf-corps)" d={SILHOUETTES.confettis} />
			</Personne>
			<Image src="confettis-dessus" />
			<g transform={`scale(${K})`}>
				<LigneAjustee
					x={177}
					y={668}
					l={236}
					a="start"
					tourne={-90}
					p="montserrat-700"
					c={33.2}
					f={BORDEAUX}
				>
					{d.noms[0]}
				</LigneAjustee>
			</g>
			<Pile
				x={520}
				y={1270}
				l={780}
				h={122}
				rangs={[
					{ t: d.e.surtitre, p: "montserrat-700", c: 27, f: BORDEAUX, i: 1.25 },
					{ t: d.e.phrase, p: "montserrat-700", c: 27, f: BORDEAUX, i: 1.25 },
					{
						t: d.age ? `${d.age} ${d.age === "1" ? "an" : "ans"} déjà !` : "",
						p: "montserrat-800",
						c: 34,
						f: BORDEAUX,
						i: 1.2,
					},
				]}
			/>
			<rect x="80" y="1424" width="920" height={d.invite ? 344 : 382} rx="34" fill={BORDEAUX} />
			<Details
				d={d}
				x={128}
				y={1456}
				l={824}
				h={d.invite ? 280 : 318}
				s={{
					etiquette: { p: "montserrat-800", c: 25, e: 1, f: "#f0c25a" },
					fort: { p: "montserrat-700", c: 32, f: "#ffffff" },
					texte: { p: "montserrat-500", c: 29, f: "#f8e9ee" },
					filet: "#8c4560",
				}}
			/>
			{d.invite && (
				<LigneAjustee x={540} y={1816} l={820} p="montserrat-700" c={33} f={BORDEAUX}>
					{`Pour ${d.invite}`}
				</LigneAjustee>
			)}
			<Marque x={540} y={1878} sombre />
		</>
	);
};
