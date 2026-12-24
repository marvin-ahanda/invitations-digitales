import { ton } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import type { Allure } from "../themes.ts";

const COEUR = "M50 84C16 60 10 42 16 29C24 13 43 16 50 32C57 16 76 13 84 29C90 42 84 60 50 84Z";
const ETOILE =
	"M50 8L62.3 34.8Q63.6 37.4 66.4 37.8L92 41.4L73 61.6Q71 63.8 71.4 66.6L75.6 92L52.8 79.2Q50 77.6 47.2 79.2L24.4 92L28.6 66.6Q29 63.8 27 61.6L8 41.4L33.6 37.8Q36.4 37.4 37.7 34.8Z";
const ECLAT = "M50 6C54 38 62 46 94 50C62 54 54 62 50 94C46 62 38 54 6 50C38 46 46 38 50 6Z";
const TOQUE = "M50 24L94 42L50 60L6 42ZM24 56L50 67L76 56V70C68 80 32 80 24 70ZM86 47H90V68H86Z";
const RAMEAU =
	"M49 92C49 70 48 40 50 8C52 40 51 70 51 92ZM50 34C34 32 27 22 26 10C40 12 49 20 50 34ZM50 34C66 32 73 22 74 10C60 12 51 20 50 34ZM50 56C32 54 24 44 22 31C37 33 48 42 50 56ZM50 56C68 54 76 44 78 31C63 33 52 42 50 56ZM50 78C33 77 25 67 23 55C38 56 48 64 50 78ZM50 78C67 77 75 67 77 55C62 56 52 64 50 78Z";
const SYMBOLES: Record<string, string> = {
	mariage: COEUR,
	dot: COEUR,
	naissance: COEUR,
	anniversaire: ETOILE,
	diplome: TOQUE,
	bapteme: RAMEAU,
	hommage: RAMEAU,
};

const NOM = String.raw`(\p{Lu})[\p{L}'’-]*(?: \p{Lu}[\p{L}'’-]*)?`;
const COUPLE = new RegExp(`^${NOM} (?:&|et) ${NOM}$`, "u");
/** « Aïcha & Samuel » → « A&S ». Rien quand le titre n'est pas fait de deux noms. */
export function initiales(titre: string): string {
	const m = COUPLE.exec(titre.trim());
	return m ? `${m[1]}&${m[2]}` : "";
}

/** Ce que portent le cachet, la porte ou la reliure : les initiales du couple, sinon un symbole selon l'événement. */
export function Sigle({ e, theme, marque }: { e: Evenement; theme: Allure; marque: string }) {
	const lettres = initiales(e.titre);
	return (
		<svg width="0" height="0" style="position:absolute" aria-hidden="true">
			<symbol id={`sigle${marque}`} viewBox="0 0 100 100" overflow="visible">
				{lettres ? (
					<text
						x="50"
						y={50 + theme.sigle * 0.37}
						text-anchor="middle"
						font-family={`${theme.police},serif`}
						font-size={theme.sigle}
						font-weight={theme.graisse}
					>
						{lettres}
					</text>
				) : (
					<path d={SYMBOLES[ton(e)] ?? ECLAT} transform="translate(16 16) scale(.68)" />
				)}
			</symbol>
			{/* Un jour qui vient du haut, posé sur les surfaces unies. */}
			<linearGradient id={`jour${marque}`} x2="0" y2="1">
				<stop stop-color="#fff" stop-opacity=".22" />
				<stop offset=".5" stop-color="#fff" stop-opacity="0" />
				<stop offset="1" stop-opacity=".22" />
			</linearGradient>
		</svg>
	);
}
/** Emplacement du sigle dans une scène. */
export const PoserSigle = () => (
	<svg class="sigle" viewBox="0 0 100 100" fill="currentColor">
		<use href="#sigle" />
	</svg>
);
