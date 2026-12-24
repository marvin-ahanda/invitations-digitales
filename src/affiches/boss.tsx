/** « Boss » : un portrait énergique, un titre au pinceau et un grand disque rouge. */
import { Frise, Image, Ligne, LigneAjustee, majuscule, Marque, Personne, Pile } from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";
import { TITRES } from "./titres.ts";

const BLANC = "#ffffff",
	ROUGE = "#f7202a",
	GRIS = "#5d5a57";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 736. */
const K = 1.4674;

/** Les événements qui ne se « fêtent » pas. */
const SERIEUX = new Set(["hommage", "professionnel"]);

export const Boss: Dessin = ({ d, photo }) => {
	const theme = d.theme ? `Thème : ${d.theme}` : "";
	return (
		<>
			<Image src="boss-fond" />
			<g transform={`scale(${K})`} fill={ROUGE}>
				<path d="M303 51c21 0 35 16 35 36c0 20-16 36-30 41l5 7h-18l5-7c-14-5-32-21-32-41c0-20 14-36 35-36z" />
				<path
					d="M303 134c-6 14 6 22-2 38s-10 16-6 28"
					fill="none"
					stroke={ROUGE}
					stroke-width="1.500"
				/>
				<circle cx="502" cy="66" r="16" />
				<circle cx="492" cy="108" r="7.500" />
			</g>
			{d.type === "anniversaire" ? (
				<>
					<g transform={`scale(${K})`}>
						<Ligne x={341} y={131} a="start" p="arimo" c={33.1} f={ROUGE}>
							JOYEUX
						</Ligne>
					</g>
					<path fill={ROUGE} fill-rule="evenodd" d={TITRES.anniversaire} />
				</>
			) : (
				<Pile
					x={560}
					y={190}
					l={820}
					h={190}
					rangs={[{ t: d.fete, p: "kaushan", c: 150, f: ROUGE, i: 1 }]}
				/>
			)}
			<Personne photo={photo}>
				<linearGradient id="bo-corps" x2="0" y2="1">
					<stop stop-color="#ff4a3d" />
					<stop offset="1" stop-color="#a30d17" />
				</linearGradient>
				<path fill="url(#bo-corps)" d={SILHOUETTES.boss} />
			</Personne>
			<g transform={`scale(${K})`}>
				<path d="M87 445h123M87 511h123" stroke="#8c8684" stroke-width="2.500" />
				<Ligne x={148} y={498} p="open-sans" c={52} f={GRIS}>
					+1
				</Ligne>
				<g fill="none" stroke="#6d6966" stroke-width="3">
					<circle
						cx="537"
						cy="397"
						r="61"
						stroke-dasharray="62 34 74 26 58 30 66 33.300"
						transform="rotate(-100 537 397)"
					/>
					<circle
						cx="537"
						cy="397"
						r="47"
						stroke-width="2"
						stroke-dasharray="54 40 70 24 60 47.300"
						transform="rotate(-20 537 397)"
					/>
				</g>
				<LigneAjustee x={537} y={403} l={82} p="open-sans" c={27.6} f={GRIS}>
					{d.age ? `${d.age} ANS` : "JOUR J"}
				</LigneAjustee>
				<Ligne x={537} y={416} p="open-sans" c={9.5} f={GRIS}>
					{SERIEUX.has(d.type) ? "soyez là !" : "ça se fête !"}
				</Ligne>
			</g>
			<circle
				cx="675"
				cy="1820"
				r="761"
				fill="none"
				stroke="#c9c8c8"
				stroke-opacity=".62"
				stroke-width="98"
			/>
			<circle cx="675" cy="1820" r="653" fill={ROUGE} />
			<Image src="boss-dessus" />
			<Pile
				x={650}
				y={1206}
				l={620}
				h={188}
				rangs={[
					{ t: d.e.titre, p: "montserrat-900", c: 76, f: BLANC, i: 1.08, apres: 4 },
					{ t: d.e.surtitre, p: "montserrat-600", c: 29, f: BLANC, i: 1.3 },
					{ t: d.e.phrase, p: "montserrat-600", c: 29, f: BLANC, i: 1.3 },
				]}
			/>
			<rect x="228" y="1424" width="780" height="152" rx="26" fill={BLANC} />
			<LigneAjustee x={618} y={1486} l={720} p="montserrat-800" c={42} f={ROUGE}>
				{`${majuscule(d.date)} · ${d.heure}`}
			</LigneAjustee>
			<LigneAjustee x={618} y={1540} l={720} p="montserrat-600" c={33} f="#2a2726">
				{d.lieu}
			</LigneAjustee>
			<Frise
				d={d}
				x={110}
				y={1610}
				l={910}
				h={116}
				heure={{ p: "montserrat-800", c: 35, f: BLANC }}
				titre={{ p: "montserrat-600", c: 27, f: BLANC }}
				filet="#ff9a9a"
			/>
			{theme && (
				<Pile
					x={565}
					y={1738}
					l={880}
					h={70}
					rangs={[
						{ t: theme, p: "montserrat-600", c: 29, f: BLANC, i: 1.2, pastilles: d.couleurs },
					]}
				/>
			)}
			{d.invite && (
				<Pile
					x={110}
					y={1822}
					l={600}
					h={76}
					a="start"
					rangs={[{ t: `Pour ${d.invite}`, p: "montserrat-700", c: 32, f: BLANC, i: 1.15 }]}
				/>
			)}
			<Signature x={d.invite ? 880 : 565} />
		</>
	);
};

/** Sur le rouge, le logo est posé sur une plaque blanche. */
const Signature = ({ x }: { x: number }) => (
	<>
		<rect x={x - 130} y="1826" width="260" height="66" rx="33" fill={BLANC} />
		<Marque x={x} y={1870} h={32} sombre />
	</>
);
