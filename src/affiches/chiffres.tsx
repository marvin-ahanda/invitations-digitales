/** « Grands chiffres » : le jour en géant, une personne qui en sort et des traits dessinés à la main. */
import { useContext } from "hono/jsx";
import {
	ContexteNom,
	H,
	L,
	Ligne,
	LigneAjustee,
	majuscule,
	Marque,
	nommer,
	Personne,
	Pile,
	Programme,
} from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";
import { ajuster } from "./texte.ts";

const BRUN = "#543226",
	BLANC = "#ffffff";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 624. */
const K = 1.7308;
/** Le mois se coupe autour du jour ; un mois court laisse la seconde place à l'année. */
const COUPES: Record<string, [string, string]> = {
	janvier: ["JAN", "VIER"],
	février: ["FÉVR", "IER"],
	juillet: ["JUIL", "LET"],
	septembre: ["SEPT", "EMBRE"],
	octobre: ["OCTO", "BRE"],
	novembre: ["NOV", "EMBRE"],
	décembre: ["DÉC", "EMBRE"],
};

const Etiquette = ({
	x,
	y,
	l,
	children,
}: {
	x: number;
	y: number;
	l: number;
	children: string;
}) => (
	<g transform={`rotate(-4 ${x} ${y})`}>
		<rect x={x} y={y - 44} width={l} height="58" rx="10" fill={BRUN} />
		<Ligne x={x + l / 2} y={y - 4} p="montserrat-900" c={31} f={BLANC}>
			{children}
		</Ligne>
	</g>
);

export const Chiffres: Dessin = ({ d, photo }) => {
	const [avant, apres] = COUPES[d.mois] ?? [d.mois.toUpperCase(), d.annee],
		numero = d.jour.replace("er", "").padStart(2, "0"),
		anniversaire = d.type === "anniversaire";
	const { l: lettrage, t: titre } = nommer(
			useContext(ContexteNom),
			{ p: "montserrat-500", c: 16.1, f: BRUN },
			d.e.titre.toUpperCase(),
		),
		nom = ajuster(titre, lettrage.p, lettrage.c, 124, 3),
		infos = d.etapes.length > 0;
	return (
		<>
			<pattern id="ch-papier" width="416" height="416" patternUnits="userSpaceOnUse">
				<image href="/affiches/chiffres-tuile.webp" width="416" height="416" />
			</pattern>
			<path fill="#dcdad8" d={`M0 0h${L}v${H}H0z`} />
			<path fill="url(#ch-papier)" d={`M0 0h${L}v${H}H0z`} />
			<path
				fill={BRUN}
				d="M936 0c14 26 14 44 4 66c-20 40-24 74-4 102c26 38 66 34 92 14c16-10 34-12 52-6V0z"
			/>
			<g transform={`scale(${K})`}>
				<g transform="rotate(-9 25 152)">
					<Ligne x={16} y={101} a="start" p="montserrat-500" c={23.7} f={BRUN}>
						{anniversaire ? "JOYEUX" : "INVITATION"}
					</Ligne>
					<LigneAjustee
						x={26}
						y={152}
						l={anniversaire ? 520 : 480}
						a="start"
						p="montserrat-900"
						c={60.2}
						f={BRUN}
					>
						{d.fete.toUpperCase()}
					</LigneAjustee>
				</g>
				<g transform="rotate(-9 341 230)">
					{nom.lignes.map((s, n) => (
						<Ligne
							x={343 + n * 0.5}
							y={230 + n * 22}
							a="start"
							p={lettrage.p}
							c={nom.corps}
							f={lettrage.f}
						>
							{s}
						</Ligne>
					))}
				</g>
				<g
					fill="none"
					stroke={BRUN}
					stroke-width="2"
					stroke-linecap="round"
					stroke-linejoin="round"
				>
					<path d="M209 210l-14-18l1 23l-22-14l12 22l-18 5l17 8l-12 14l18-2" />
					<path d="M444 291c18 14 32 32 43 55M452 294c14 12 24 26 31 40" />
					<path d="M98 651c4 10 9 18 15 24M86 672c6 8 13 14 21 18M75 685c10 6 20 10 30 12M63 704c14 1 28 1 42 0M72 725c12-2 24-5 35-8" />
				</g>
				<filter id="ch-ombre" x="-10%" y="-10%" width="125%" height="125%">
					<feDropShadow dx="5" dy="5" stdDeviation="4" flood-color="#000" flood-opacity=".28" />
				</filter>
				<g transform="rotate(-9 78 800)">
					<Ligne x={103} y={822} a="start" p="montserrat-900" c={441.9} f={BRUN}>
						{numero}
					</Ligne>
				</g>
				<g transform="rotate(-9 77 500)">
					<LigneAjustee x={77} y={500} l={100} a="start" p="montserrat-900" c={30.8} f={BRUN}>
						{avant}
					</LigneAjustee>
				</g>
				<g transform="rotate(-9 482 430)">
					<LigneAjustee x={482} y={430} l={132} a="start" p="montserrat-900" c={31.4} f={BRUN}>
						{apres}
					</LigneAjustee>
				</g>
			</g>
			<Personne photo={photo}>
				<linearGradient id="ch-corps" x2="0" y2="1">
					<stop stop-color="#8a5a3f" />
					<stop offset="1" stop-color="#6b4230" />
				</linearGradient>
				<path
					fill="url(#ch-corps)"
					stroke={BLANC}
					stroke-width="22"
					stroke-linejoin="round"
					paint-order="stroke"
					d={SILHOUETTES.chiffres}
				/>
			</Personne>
			<Etiquette x={84} y={1466} l={286}>
				QUAND ET OÙ ?
			</Etiquette>
			<Pile
				x={84}
				y={1486}
				l={infos ? 430 : 900}
				h={d.theme ? 170 : 300}
				a="start"
				cale={0}
				rangs={[
					{
						t: `${majuscule(d.jourSemaine)} ${d.jour} ${d.mois}`,
						p: "montserrat-800",
						c: 32,
						f: BRUN,
						i: 1.22,
					},
					{ t: `${d.annee}, à ${d.heure}`, p: "montserrat-800", c: 32, f: BRUN, i: 1.22, apres: 4 },
					{ t: d.lieu, p: "montserrat-500", c: 30, f: BRUN, i: 1.25 },
				]}
			/>
			{d.theme && (
				<>
					<Etiquette x={84} y={1722} l={190}>
						THÈME
					</Etiquette>
					<Pile
						x={84}
						y={1742}
						l={infos ? 440 : 900}
						h={74}
						a="start"
						cale={0}
						rangs={[
							{ t: d.theme, p: "montserrat-600", c: 30, f: BRUN, i: 1.2, pastilles: d.couleurs },
						]}
					/>
				</>
			)}
			{infos && (
				<>
					<Etiquette x={580} y={1466} l={322}>
						AU PROGRAMME
					</Etiquette>
					<Programme
						d={d}
						x={580}
						y={1530}
						l={430}
						pas={Math.min(66, 270 / Math.min(d.etapes.length, 5))}
						heure={{ p: "montserrat-800", c: 30, f: BRUN }}
						titre={{ p: "montserrat-600", c: 29, f: BRUN }}
					/>
				</>
			)}
			{d.invite && (
				<Pile
					x={84}
					y={1826}
					l={640}
					h={72}
					a="start"
					rangs={[{ t: `Pour ${d.invite}`, p: "montserrat-700", c: 33, f: BRUN, i: 1.15 }]}
				/>
			)}
			<Marque x={d.invite ? 900 : 540} y={1876} sombre />
		</>
	);
};
