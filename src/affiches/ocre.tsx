/** « Ocre et crème » : un couple debout, main dans la main, devant un mur à la chaux. */
import {
	Coeur,
	Details,
	Image,
	LigneAjustee,
	majuscule,
	Marque,
	Personne,
	Pile,
} from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";

const CREME = "#fff6e6";

export const Ocre: Dessin = ({ d, photo }) => {
	// « se disent oui » : une phrase courte devient la suite du titre.
	const courte = d.e.phrase.length <= 26;
	return (
		<>
			<Image src="ocre-fond" />
			<Personne photo={photo}>
				<linearGradient id="oc-corps" x2="0" y2="1">
					<stop stop-color="#7a4424" />
					<stop offset="1" stop-color="#3b1a0a" />
				</linearGradient>
				<path fill="url(#oc-corps)" fill-opacity=".9" d={SILHOUETTES.ocre} />
			</Personne>
			<linearGradient id="oc-haut" x2="0" y2="1">
				<stop stop-color="#4a2410" stop-opacity=".62" />
				<stop offset="1" stop-color="#4a2410" stop-opacity="0" />
			</linearGradient>
			<path fill="url(#oc-haut)" d="M0 0h1080v560H0z" />
			<linearGradient id="oc-bas" x2="0" y2="1">
				<stop stop-color="#241006" stop-opacity="0" />
				<stop offset=".3" stop-color="#241006" stop-opacity=".84" />
				<stop offset="1" stop-color="#1b0b04" stop-opacity=".97" />
			</linearGradient>
			<path fill="url(#oc-bas)" d="M0 1120h1080v800H0z" />
			<Pile
				x={540}
				y={56}
				l={960}
				h={430}
				rangs={[
					{
						t: d.occasion.toUpperCase(),
						p: "marcellus",
						c: 34,
						e: 6,
						f: "#f6dcae",
						i: 1.3,
						apres: 6,
					},
					{
						t: d.e.surtitre.toUpperCase(),
						p: "marcellus",
						c: 29,
						e: 6,
						f: CREME,
						i: 1.4,
						apres: 6,
					},
					{ t: d.e.titre, p: "great-vibes", c: 168, f: CREME, i: 1.1, apres: courte ? 0 : 26 },
					{
						t: d.e.phrase,
						p: courte ? "great-vibes" : "gilda-display",
						c: courte ? 96 : 36,
						f: "#f6dcae",
						i: 1.15,
					},
				]}
			/>
			<LigneAjustee x={540} y={1400} l={900} p="gilda-display" c={58} f={CREME}>
				{`${majuscule(d.date)}, ${d.heure}`}
			</LigneAjustee>
			<path d="M200 1440h300M580 1440h300" stroke="#d9a860" stroke-width="2" />
			<Coeur x={540} y={1440} t={30} fill="#d9a860" />
			<Details
				d={d}
				x={110}
				y={1480}
				l={860}
				h={d.invite ? 262 : 300}
				sansDate
				s={{
					etiquette: { p: "marcellus", c: 30, e: 3, f: "#e6b76c" },
					fort: { p: "gilda-display", c: 36, f: CREME },
					texte: { p: "gilda-display", c: 34, f: CREME },
					filet: "#7a5230",
				}}
			/>
			{d.invite && (
				<LigneAjustee x={540} y={1800} l={860} p="gilda-display" c={36} f="#f6dcae">
					{`Pour ${d.invite}`}
				</LigneAjustee>
			)}
			<Marque x={540} y={1872} />
		</>
	);
};
