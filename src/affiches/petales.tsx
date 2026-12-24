/** « Pétales rouges » : deux silhouettes en noir et blanc, un titre à la plume et des pétales de rose. */
import {
	COUPLES,
	Frise,
	Image,
	LigneAjustee,
	majuscule,
	Marque,
	Personne,
	Pile,
} from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";
import { TITRES } from "./titres.ts";

const BLANC = "#ffffff",
	ROUGE = "#ff2a2a";

export const Petales: Dessin = ({ d, photo }) => {
	const theme = d.theme ? `Thème : ${d.theme}` : "";
	return (
		<>
			<Image src="petales-fond" />
			<Personne photo={photo}>
				<radialGradient id="pe-lueur" cx="610" cy="760" r="560" gradientUnits="userSpaceOnUse">
					<stop stop-color="#c3121a" stop-opacity=".7" />
					<stop offset=".6" stop-color="#6d0a10" stop-opacity=".35" />
					<stop offset="1" stop-color="#6d0a10" stop-opacity="0" />
				</radialGradient>
				<linearGradient id="pe-corps" x2="0" y2="1">
					<stop stop-color="#1a0d0f" />
					<stop offset="1" stop-color="#060505" />
				</linearGradient>
				<path fill="url(#pe-lueur)" d="M0 200h1080v1200H0z" />
				<linearGradient id="pe-elle" x2="0" y2="1">
					<stop stop-color="#5c0d14" />
					<stop offset="1" stop-color="#1a0506" />
				</linearGradient>
				<g stroke="#ff8a8a" stroke-opacity=".45" stroke-width="3">
					<path fill="url(#pe-corps)" d={SILHOUETTES.petales} />
					<path fill="url(#pe-elle)" d={SILHOUETTES.petales2} />
				</g>
			</Personne>
			<linearGradient id="pe-bas" x2="0" y2="1">
				<stop stop-color="#050505" stop-opacity="0" />
				<stop offset=".22" stop-color="#050505" stop-opacity=".88" />
				<stop offset="1" stop-color="#050505" />
			</linearGradient>
			<path fill="url(#pe-bas)" d="M0 1230h1080v690H0z" />
			<Image src="petales-dessus" />
			<path fill={BLANC} fill-rule="evenodd" d={TITRES.reservezLaDate} />
			<LigneAjustee x={578} y={1308} l={590} p="montserrat-600" c={15} e={26} f={BLANC}>
				{(d.occasion || (COUPLES.has(d.type) ? "Plein de bonheur" : d.fete)).toUpperCase()}
			</LigneAjustee>
			<Pile
				x={540}
				y={1322}
				l={940}
				h={206}
				rangs={[
					{ t: d.e.titre, p: "great-vibes", c: 112, f: BLANC, i: 1.16 },
					{ t: d.e.surtitre, p: "gilda-display", c: 32, f: "#e8e2e0", i: 1.3 },
					{ t: d.e.phrase, p: "gilda-display", c: 32, f: "#e8e2e0", i: 1.3 },
				]}
			/>
			<path d="M440 1548h200" stroke={ROUGE} stroke-width="2.500" />
			<LigneAjustee x={540} y={1606} l={900} p="gilda-display" c={44} e={1} f={BLANC}>
				{`${majuscule(d.date)} · ${d.heure}`}
			</LigneAjustee>
			<LigneAjustee x={540} y={1654} l={900} p="gilda-display" c={34} f="#e8e2e0">
				{d.lieu}
			</LigneAjustee>
			<Frise
				d={d}
				x={90}
				y={1684}
				l={900}
				h={104}
				heure={{ p: "gilda-display", c: 34, f: ROUGE }}
				titre={{ p: "gilda-display", c: 26, f: BLANC }}
				filet="#5b1517"
			/>
			<Pile
				x={540}
				y={1798}
				l={900}
				h={46}
				rangs={[
					{
						t: theme,
						p: "gilda-display",
						c: 32,
						f: "#e8e2e0",
						...(theme && { pastilles: d.couleurs }),
					},
				]}
			/>
			{d.invite && (
				<Pile
					x={92}
					y={1846}
					l={650}
					h={60}
					a="start"
					rangs={[{ t: `Pour ${d.invite}`, p: "gilda-display", c: 32, f: BLANC, i: 1.12 }]}
				/>
			)}
			<Marque x={d.invite ? 890 : 540} y={1888} h={31} />
		</>
	);
};
