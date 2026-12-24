import { PoserSigle } from "./sigle.tsx";

/** Le bouquet : place (en em, depuis son centre), largeur et couleur de chaque ballon, du fond vers l'avant. */
const BOUQUET: Array<[x: number, y: number, l: number, couleur: string]> = [
	[-2.2, -2.1, 2.2, "clair"],
	[2.3, -2, 2.2, "metal"],
	[0.1, -2.9, 2.3, "velours"],
	[-3, 0, 2.1, "metal"],
	[3, 0.1, 2.1, "clair"],
	[-1.2, -0.8, 2.4, "velours"],
	[1.3, -0.7, 2.4, "metal-clair"],
	[0, 1, 2.5, "metal"],
];
/** Les ballons libres : place en % de la largeur, largeur, couleur, durée et départ de la montée. */
const LIBRES: Array<[x: number, l: number, couleur: string, duree: number, depart: number]> = [
	[6, 2.3, "velours", 1.7, 0.35],
	[84, 2.7, "metal", 1.9, 0.2],
	[26, 1.7, "metal-clair", 1.5, 0.75],
	[66, 1.9, "clair", 1.6, 0.6],
	[46, 2.4, "metal", 1.7, 0.8],
	[14, 2, "metal", 1.8, 0.95],
	[90, 1.8, "velours", 1.6, 1],
	[74, 1.5, "metal-clair", 1.5, 1.15],
];
const Ballon = ({ couleur, style }: { couleur: string; style: string }) => (
	<span class="ballon" style={`${style};--c:var(--${couleur})`} />
);

/** Un bouquet de ballons : il s'élève et tire le carton derrière lui. */
export const Ballons = () => (
	<>
		<span class="depart" />
		<span class="sortie" />
		<span class="bouquet">
			<svg class="fils" viewBox="-50 -50 100 110">
				<path
					d={BOUQUET.map(
						([x, y, l]) =>
							`M${x * 10} ${(y + l * 0.62) * 10}Q${x * 5} ${(y + l * 0.62) * 5 + 26} 0 54`,
					).join("")}
				/>
			</svg>
			{BOUQUET.map(([x, y, l, couleur], n) => (
				<Ballon couleur={couleur} style={`--l:${l}em;left:${x}em;top:${y}em;--n:${n}`} />
			))}
			<span class="etiquette">
				<PoserSigle />
			</span>
		</span>
		{LIBRES.map(([x, l, couleur, duree, depart]) => (
			<span
				class="libre"
				style={`left:${x}%;animation-duration:${duree}s;animation-delay:${depart}s`}
			>
				<Ballon couleur={couleur} style={`--l:${l}em`} />
			</span>
		))}
	</>
);
