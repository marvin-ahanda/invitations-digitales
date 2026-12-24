import { PoserSigle } from "./sigle.tsx";

/** Bord irrégulier d'une goutte de cire. */
export const CIRE =
	"M50 1C60 0 67 6 76 9C86 13 91 21 94 31C97 40 101 48 98 58C95 67 95 77 87 85C79 92 69 93 59 97C49 101 40 97 31 94C21 91 12 85 8 75C4 66-1 58 1 47C3 37 5 28 12 20C19 12 28 9 36 5C41 3 45 1 50 1Z";

/** Une enveloppe doublée du décor, fermée par un cachet de cire. */
export const Enveloppe = () => (
	<>
		<span class="ombre" />
		<span class="dos">
			<span class="doublure" />
		</span>
		<span class="depart" />
		<span class="sortie" />
		<svg class="poche" viewBox="0 0 88 61">
			<path class="cote" d="M0 2Q0 0 1.6 1.3L43 33Q45 34.500 43 36L1.600 60.300Q0 61 0 59Z" />
			<path
				class="cote"
				d="M88 2Q88 0 86.400 1.300L45 33Q43 34.500 45 36L86.400 60.300Q88 61 88 59Z"
			/>
			<path
				class="pli"
				d="M1 59.200L40.600 29.700Q44 27.400 47.400 29.700L87 59.200Q88 61 85 61H3Q0 61 1 59.200Z"
			/>
			<path
				class="bas"
				d="M1 60L40.600 30.700Q44 28.400 47.400 30.700L87 60Q88 61 85 61H3Q0 61 1 60Z"
			/>
			<path
				fill="url(#jour)"
				d="M1 60L40.600 30.700Q44 28.400 47.400 30.700L87 60Q88 61 85 61H3Q0 61 1 60Z"
			/>
			<path class="arete" d="M1.500 59.800L40.600 30.900Q44 28.600 47.400 30.900L86.500 59.800" />
		</svg>
		<span class="rabat">
			<svg class="dehors" viewBox="0 0 88 41">
				<path class="ombre-rabat" d="M1 .5H87L47.800 38.200Q44 41.800 40.200 38.200Z" />
				<path
					class="papier"
					d="M2 0H86Q88 0 86.600 1.400L47.600 36.400Q44 39.600 40.400 36.400L1.400 1.400Q0 0 2 0Z"
				/>
				<path
					fill="url(#jour)"
					d="M2 0H86Q88 0 86.600 1.400L47.600 36.400Q44 39.600 40.400 36.400L1.400 1.400Q0 0 2 0Z"
				/>
				<path class="filet" d="M7.500 2.800H80.500L45.800 33.700Q44 35.200 42.200 33.700Z" />
			</svg>
			<span class="dedans" />
			<span class="cachet">
				<svg viewBox="0 0 100 100">
					<path class="cire" d={CIRE} />
					<circle class="creux" cx="50" cy="49.500" r="35" />
					<circle class="lisere" cx="50" cy="49.500" r="35" />
				</svg>
				<PoserSigle />
			</span>
		</span>
	</>
);
