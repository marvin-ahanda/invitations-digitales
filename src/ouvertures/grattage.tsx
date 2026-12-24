/** Chemin de la pièce quand la carte se gratte toute seule, dans un carton de 90 sur 160. */
const ZIGZAG =
	"M-0 4L17 4.6L35 6.9L53 10.1L70 11.1L88 13.1L70 14.7L53 17.7L36 19.4L19 21L1 23.8L20 26.8L38 28.4L56 29L74 32L93 33.8L73 35.6L54 38.5L35 39.9L16 40.2L-3 42.7L16 45.7L35 44.5L54 46.9L73 49.5L92 50.2L74 51.7L56 55.3L37 56.5L19 61.1L0 63.1L19 65.2L37 65.9L55 68.1L74 67.5L92 69.4L74 72.6L56 74.8L38 77.3L20 79.5L2 82.2L19 84.6L37 86.3L54 86.1L71 88L88 88.7L72 88.8L55 92.4L38 93.7L22 96.3L5 96.2L21 99.4L37 99.7L54 102.1L70 105.1L86 106.7L69 106.8L51 109.9L33 110.7L16 112.2L-2 115.1L17 116.2L35 121L54 121.5L72 124.5L91 127.8L72 129.1L54 132.3L35 131.3L17 134.1L-2 135.9L16 137.7L34 140.4L52 141.9L70 143.6L88 144.1L71 144.9L53 146.9L36 148.3L19 151.5L1 151.8";
const VAGUES = Array.from(
	{ length: 23 },
	(_, n) => `M-6 ${n * 7.5}q12 -7 24 0t24 0t24 0t24 0t24 0`,
).join("");

/** Une feuille de métal à gratter posée sur le carton. Le doigt est suivi par public/js/grattage.js ; un simple toucher la gratte seule. */
export const Grattage = () => (
	<>
		<span class="ombre" />
		<span class="ticket" />
		<span class="depart" />
		<span class="sortie" />
		<svg class="feuille" viewBox="0 0 90 160">
			<linearGradient id="feuille" x2="1" y2="1">
				{["0", ".22", ".38", ".56", ".74", "1"].map((o, n) => (
					<stop class={n % 2 ? "clair" : "metal"} offset={o} />
				))}
			</linearGradient>
			<mask id="gratte" maskUnits="userSpaceOnUse" x="0" y="0" width="90" height="160">
				<path fill="#fff" d="M0 0H90V160H0Z" />
				<path class="trait" pathLength="1" d={ZIGZAG} />
			</mask>
			<g mask="url(#gratte)">
				<path fill="url(#feuille)" d="M0 0H90V160H0Z" />
				<path class="vagues" d={VAGUES} />
				<path class="filet" d="M5 5H85V155H5Z" />
				<circle class="rond" cx="45" cy="80" r="24" />
				<circle class="filet" cx="45" cy="80" r="21.500" />
				<svg class="sigle" x="25" y="60" width="40" height="40" viewBox="0 0 100 100">
					<use href="#sigle" />
				</svg>
			</g>
		</svg>
		<svg class="piece" viewBox="0 0 100 100">
			<circle class="metal" cx="50" cy="50" r="49" />
			<circle class="filet" cx="50" cy="50" r="41" />
			<circle fill="url(#jour)" cx="50" cy="50" r="49" />
			<path
				class="etoile"
				d="M50 19L59 39.500L81 41.600L64.300 56.200L69.400 78L50 66.400L30.600 78L35.700 56.200L19 41.600L41 39.500Z"
			/>
		</svg>
	</>
);
