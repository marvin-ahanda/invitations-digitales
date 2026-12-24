/** « Émeraude » : un portrait à deux, des roses de papier et une arche qui porte les noms. */
import {
	Cercle,
	Coeur,
	COUPLES,
	Courbe,
	Image,
	Ligne,
	LigneAjustee,
	majuscule,
	Marque,
	Personne,
	Pile,
	Programme,
} from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";
import { TITRES } from "./titres.ts";

const BLANC = "#ffffff",
	VERT = "#0b5a45",
	OR = "#f3d58a";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 735. */
const K = 1.4694;

export const Emeraude: Dessin = ({ d, photo }) => {
	const noces = /\bmariage\b/i.test(d.fete),
		union = COUPLES.has(d.type),
		anniversaire = /^(?:anniversaire de mariage|noces)/i.test(d.fete),
		rangs = Math.min(d.etapes.length, 6),
		pas = Math.min(84, 420 / rangs);
	return (
		<>
			<Image src="emeraude-fond" />
			<Personne photo={photo}>
				<linearGradient id="em-corps" x2="0" y2="1">
					<stop stop-color="#2fae8a" />
					<stop offset=".7" stop-color="#0d6b50" />
					<stop offset="1" stop-color="#0d6b50" stop-opacity="0" />
				</linearGradient>
				<linearGradient id="em-elle" x2="0" y2="1">
					<stop stop-color="#7fdcbd" />
					<stop offset="1" stop-color="#1c8a69" />
				</linearGradient>
				<path fill="url(#em-corps)" d={SILHOUETTES.emeraude} />
				<path
					fill="url(#em-elle)"
					stroke="#eafff7"
					stroke-opacity=".7"
					stroke-width="3"
					d={SILHOUETTES.emeraude2}
				/>
				<path fill="#063d2d" d={SILHOUETTES.emeraudePetits} />
			</Personne>
			{union && <path fill={VERT} fill-rule="evenodd" d={TITRES.toiEtMoi} />}
			<linearGradient id="em-arche">
				<stop stop-color="#075a42" />
				<stop offset=".45" stop-color="#03281d" />
				<stop offset="1" stop-color="#03211a" />
			</linearGradient>
			<path
				fill="url(#em-arche)"
				d="M120 1920V868a110 110 0 0 1 110-110h257a110 110 0 0 1 110 110v1052z"
			/>
			<g transform={`scale(${K})`}>
				{union && (
					<LigneAjustee x={134} y={135} l={128} p="patrick-hand" c={11.5} f={VERT}>
						POUR TOUJOURS &amp; À JAMAIS
					</LigneAjustee>
				)}
				<circle cx="244" cy="543" r="119.500" fill="#032419" stroke={BLANC} stroke-width="9" />
				{noces ? (
					<>
						<path
							d="M192 482c30-22 74-24 106-2c-34-16-72-14-106 2z"
							fill={BLANC}
							stroke={BLANC}
							stroke-width=".6"
							stroke-linejoin="round"
						/>
						<Cercle
							id="em-haut"
							cx={244}
							cy={572}
							r={88}
							p="montserrat-600"
							c={12.5}
							e={1.3}
							f={BLANC}
						>
							{anniversaire ? "ANNIVERSAIRE DE" : "NOTRE GRAND JOUR"}
						</Cercle>
						<g transform="translate(244 549) scale(.63) translate(-374.500 -800)">
							<path fill={BLANC} fill-rule="evenodd" d={TITRES.mariage} />
						</g>
					</>
				) : (
					<Pile
						x={244}
						y={480}
						l={168}
						h={104}
						rangs={[{ t: d.fete, p: "kaushan", c: 44, f: BLANC, i: 1.05 }]}
					/>
				)}
				<path
					d="M168 602c24-20 46-24 70-18s44 6 60-3c-18 6-36 5-58 1s-46-1-72 20zM180 626c20-18 42-22 66-17s44 5 72-11c-24 11-46 10-70 7s-46 3-68 21z"
					fill={BLANC}
					stroke={BLANC}
					stroke-width=".5"
				/>
				<Courbe
					id="em-onde"
					trace="M176 612c22-16 42-20 64-15s46 6 74-7"
					long={128}
					p="montserrat-600"
					c={12.2}
					e={0.8}
					f={BLANC}
				>
					{d.age
						? `${d.age} ANS${union ? " DE BONHEUR" : ", ÇA SE FÊTE !"}`
						: union
							? "PLEIN DE BONHEUR"
							: "VOUS ÊTES INVITÉS"}
				</Courbe>
				<Coeur x={331} y={518} t={13} fill="none" stroke={BLANC} stroke-width="8" />
				<Coeur x={157} y={583} t={15} fill="none" stroke={BLANC} stroke-width="7" />
				<Coeur x={244} y={641} t={12} fill={BLANC} />
			</g>
			<Pile
				x={359}
				y={980}
				l={440}
				h={86}
				rangs={[{ t: d.e.titre, p: "allison", c: 62, f: BLANC, i: 0.9 }]}
			/>
			<Pile
				x={359}
				y={1070}
				l={400}
				h={136}
				rangs={[
					{
						t: [d.e.surtitre, d.e.phrase].filter(Boolean).join(" "),
						p: "montserrat-400",
						c: 21,
						f: BLANC,
						i: 1.5,
					},
				]}
			/>
			<path d="M190 1240h140M388 1240h140" stroke={OR} stroke-width="2" />
			<Coeur x={359} y={1240} t={22} fill={OR} />
			<Pile
				x={359}
				y={1262}
				l={412}
				h={d.invite ? 420 : 500}
				rangs={[
					{ t: majuscule(d.jourSemaine), p: "montserrat-500", c: 34, f: BLANC, i: 1.3 },
					{ t: d.jour, p: "montserrat-800", c: 118, f: OR, i: 1.02 },
					{ t: `${d.mois} ${d.annee}`, p: "montserrat-600", c: 38, f: BLANC, i: 1.3, apres: 10 },
					{ t: `à ${d.heure}`, p: "montserrat-700", c: 38, f: OR, i: 1.3, apres: 24 },
					{ t: d.lieu, p: "montserrat-500", c: 31, f: BLANC, i: 1.35 },
				]}
			/>
			{d.invite && (
				<Pile
					x={359}
					y={1700}
					l={412}
					h={96}
					rangs={[
						{ t: "Pour", p: "montserrat-400", c: 24, f: BLANC, i: 1.3 },
						{ t: d.invite, p: "montserrat-700", c: 31, f: BLANC, i: 1.25 },
					]}
				/>
			)}
			<Marque x={359} y={1868} />
			<linearGradient id="em-voile" x2="0" y2="1">
				<stop stop-color="#01251a" stop-opacity="0" />
				<stop offset=".35" stop-color="#01251a" stop-opacity=".5" />
				<stop offset="1" stop-color="#01251a" stop-opacity=".62" />
			</linearGradient>
			<path fill="url(#em-voile)" d="M597 1080h483v840H597z" />
			{d.etapes.length > 0 && (
				<>
					<Ligne x={650} y={1210} a="start" p="montserrat-800" c={29} e={2} f={OR}>
						PROGRAMME
					</Ligne>
					<Programme
						d={d}
						x={650}
						y={1270}
						l={380}
						pas={pas}
						max={6}
						heure={{ p: "montserrat-700", c: 30, f: BLANC }}
						titre={{ p: "montserrat-500", c: 30, f: BLANC }}
					/>
				</>
			)}
			{d.theme && (
				<Pile
					x={650}
					y={d.etapes.length ? 1282 + pas * rangs : 1200}
					l={380}
					h={180}
					a="start"
					cale={0}
					rangs={[
						{ t: "THÈME", p: "montserrat-800", c: 29, e: 2, f: OR, i: 1.3, apres: 6 },
						{ t: d.theme, p: "montserrat-500", c: 31, f: BLANC, i: 1.35, pastilles: d.couleurs },
					]}
				/>
			)}
		</>
	);
};
