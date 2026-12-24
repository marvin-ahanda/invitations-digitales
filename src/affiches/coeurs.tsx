/** « Cœurs rouges » : deux visages, un grand titre blanc et des cases de date. */
import { COUPLES, Details, Image, Ligne, LigneAjustee, Marque, Personne, Pile } from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { SILHOUETTES } from "./silhouettes.ts";
import { TITRES } from "./titres.ts";

const BLANC = "#ffffff",
	ROUGE = "#f0141e";
/** Le haut garde les places et les tailles de l'affiche d'origine, large de 735. */
const K = 1.469;

const Case = ({ x, y, c, children }: { x: number; y: number; c: number; children: string }) => (
	<>
		<rect x={x} y={y} width="108.5" height="101" rx="8" fill="#747374" />
		<Ligne x={x + 54} y={y + 50.5 + c * 0.35} p="outfit-600" c={c} f="#171415">
			{children}
		</Ligne>
	</>
);

export const Coeurs: Dessin = ({ d, photo, photo2 }) => (
	<>
		<Image src="coeurs-fond" />
		<Personne photo={photo}>
			<radialGradient id="co-lueur" cx="560" cy="430" r="620" gradientUnits="userSpaceOnUse">
				<stop stop-color="#e0141f" stop-opacity=".85" />
				<stop offset=".55" stop-color="#8d0d15" stop-opacity=".4" />
				<stop offset="1" stop-color="#8d0d15" stop-opacity="0" />
			</radialGradient>
			<linearGradient id="co-corps" x2="0" y2="1">
				<stop stop-color="#1d1013" />
				<stop offset="1" stop-color="#050505" />
			</linearGradient>
			<path fill="url(#co-lueur)" d="M0 0h1080v1250H0z" />
			<linearGradient id="co-elle" x2=".6" y2="1">
				<stop stop-color="#4a0b12" />
				<stop offset=".7" stop-color="#140506" />
				<stop offset="1" stop-color="#050505" />
			</linearGradient>
			<g stroke="#ff6a6a" stroke-opacity=".5" stroke-width="3">
				<path fill="url(#co-corps)" d={SILHOUETTES.coeurs} />
				<path fill="url(#co-elle)" d={SILHOUETTES.coeurs2} />
			</g>
			<path fill="url(#co-bas)" d="M0 760h1080v540H0z" />
			<linearGradient id="co-bas" x2="0" y2="1">
				<stop stop-color="#060505" stop-opacity="0" />
				<stop offset=".45" stop-color="#060505" stop-opacity=".9" />
				<stop offset="1" stop-color="#060505" />
			</linearGradient>
		</Personne>
		<Image src="coeurs-dessus" />
		<linearGradient id="co-boule" x2="0" y2="1">
			<stop stop-color="#ff0505" />
			<stop offset="1" stop-color="#6c0000" />
		</linearGradient>
		<path fill={BLANC} fill-rule="evenodd" d={TITRES.notezLaDate} />
		<g transform={`scale(${K})`}>
			{photo2 && (
				<>
					<clipPath id="co-losange">
						<path d="M682 233L795 346L691 441L585 324Z" />
					</clipPath>
					<image
						href={photo2}
						x="585"
						y="232"
						width="150"
						height="208"
						clip-path="url(#co-losange)"
					/>
					<path
						d="M740 291L683 239L591 324L691 434L740 390"
						fill="none"
						stroke={BLANC}
						stroke-width="10"
						stroke-linejoin="round"
					/>
				</>
			)}
			<path
				d="M451 637A95 95 0 1 1 573 637M455 633A95 95 0 1 1 588 640"
				fill="none"
				stroke={BLANC}
				stroke-width="1.7"
			/>
			{d.noms.length === 2 ? (
				<>
					<LigneAjustee x={518} y={536} l={138} p="outfit-800" c={28} e={-1} f={BLANC}>
						{`${d.noms[0]} &`}
					</LigneAjustee>
					<LigneAjustee x={518} y={564} l={146} p="outfit-800" c={28} e={-1} f={BLANC}>
						{d.noms[1]}
					</LigneAjustee>
				</>
			) : (
				<Pile
					x={518}
					y={492}
					l={146}
					h={88}
					rangs={[{ t: d.e.titre, p: "outfit-800", c: 28, e: -1, f: BLANC, i: 1 }]}
				/>
			)}
			<circle cx="517" cy="646" r="61" fill="url(#co-boule)" />
			<Ligne x={517} y={663} p="yeseva-one" c={56} e={-3} f={BLANC}>
				{d.noms.map((n) => n.charAt(0).toLowerCase()).join("")}
			</Ligne>
			<Case x={147} y={722} c={70}>
				{d.jour}
			</Case>
			<Case x={302} y={725} c={70}>
				{d.numeroMois}
			</Case>
			<Case x={458} y={725} c={30}>
				{d.annee}
			</Case>
			<g fill="#7d7c7d">
				<circle cx="280.500" cy="762" r="9.500" />
				<circle cx="280.500" cy="790" r="9.500" />
				<circle cx="436.500" cy="762" r="9.500" />
				<circle cx="436.500" cy="790" r="9.500" />
			</g>
			<LigneAjustee x={364} y={857} l={520} p="outfit-500" c={28} e={20} f={ROUGE}>
				{(d.occasion || (COUPLES.has(d.type) ? "Histoire d'amour" : d.fete)).toUpperCase()}
			</LigneAjustee>
		</g>
		<Pile
			x={540}
			y={1296}
			l={800}
			h={120}
			rangs={[
				{ t: d.e.surtitre, p: "outfit-600", c: 33, f: BLANC, i: 1.3, apres: 2 },
				{ t: d.e.phrase, p: "outfit-400", c: 32, f: "#d9d5d6", i: 1.3 },
			]}
		/>
		<path d="M150 1440h350M580 1440h350" stroke={ROUGE} stroke-width="2" />
		<path
			fill={ROUGE}
			transform="translate(522 1422) scale(.36)"
			d="M50 84C16 60 10 42 16 29C24 13 43 16 50 32C57 16 76 13 84 29C90 42 84 60 50 84Z"
		/>
		<Details
			d={d}
			x={124}
			y={1474}
			l={850}
			h={d.invite ? 276 : 324}
			s={{
				etiquette: { p: "outfit-700", c: 27, e: 1, f: "#ff3a43" },
				fort: { p: "outfit-600", c: 35, f: BLANC },
				texte: { p: "outfit-400", c: 33, f: "#e6e2e3" },
				filet: "#5c1a1e",
			}}
		/>
		{d.invite && (
			<LigneAjustee x={540} y={1808} l={760} p="outfit-600" c={34} f={BLANC}>
				{`Pour ${d.invite}`}
			</LigneAjustee>
		)}
		<Marque x={540} y={1880} />
	</>
);
