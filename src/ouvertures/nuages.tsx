import { PoserSigle } from "./sigle.tsx";

/** Les boules d'un nuage : centre et rayon, de l'arrière vers l'avant. */
const BOULES = [
	[52, 62, 27],
	[88, 44, 34],
	[128, 50, 31],
	[158, 70, 24],
	[28, 80, 20],
	[74, 78, 26],
	[112, 80, 28],
	[178, 84, 16],
	[146, 86, 19],
];
/** Côté où il s'écarte, place depuis l'astre et largeur, en em. Du fond vers l'avant. */
const BANC: Array<[cote: string, x: number, y: number, l: number]> = [
	["gauche loin", -5.1, -0.5, 4.4],
	["droite loin", 4.7, -1.3, 4],
	["droite loin", 5.6, 1.2, 5.2],
	["gauche loin", -5.8, 1.9, 5],
	["gauche", -3, 1.5, 5.6],
	["droite", 3.1, 1.7, 5.8],
	["bas", 0.2, 2.5, 5.4],
	["gauche", -3.9, 3.1, 6.2],
	["droite", 3.8, 3.3, 6.4],
];
/** Les étoiles, au bout d'un fil : place en % de la largeur, longueur du fil et taille en em. */
const ETOILES: Array<[x: number, fil: number, l: number]> = [
	[9, 2.6, 0.62],
	[22, 1.2, 0.44],
	[36, 2, 0.36],
	[66, 1.5, 0.4],
	[79, 2.9, 0.58],
	[92, 1.7, 0.46],
];

/** Un ciel : les nuages s'écartent, l'astre qu'ils cachaient s'éclaire et le carton en descend. */
export const Nuages = () => (
	<>
		<svg width="0" height="0">
			<radialGradient id="nuage" cx=".66" cy=".24" r=".86">
				<stop stop-color="#fff" />
				<stop offset=".46" style="stop-color:var(--nuage)" />
				<stop offset="1" style="stop-color:var(--nuage-ombre)" />
			</radialGradient>
		</svg>
		<span class="rayons" />
		<span class="halo" />
		<span class="astre">
			<PoserSigle />
		</span>
		<span class="depart" />
		<span class="sortie" />
		{ETOILES.map(([x, fil, l], n) => (
			<span class="etoile" style={`left:${x}%;--fil:${fil}em;--l:${l}em;--n:${n}`}>
				<i />
			</span>
		))}
		{BANC.map(([cote, x, y, l], n) => (
			<span
				class={`nuage ${cote}`}
				style={`left:calc(50% + ${x}em);top:calc(var(--y) + ${y}em);--l:${l}em;--n:${n}`}
			>
				<svg viewBox="0 0 200 104">
					<path d="M28 100a16 16 0 0 1 0-32h150a16 16 0 0 1 0 32Z" />
					<g fill="url(#nuage)">
						{BOULES.map(([cx, cy, r]) => (
							<circle cx={cx} cy={cy} r={r} />
						))}
					</g>
				</svg>
			</span>
		))}
	</>
);
