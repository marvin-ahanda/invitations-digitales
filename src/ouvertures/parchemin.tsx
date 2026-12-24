import { CIRE } from "./enveloppe.tsx";
import { PoserSigle } from "./sigle.tsx";

/** Un parchemin scellé : le ruban tombe, les rouleaux s'écartent et le carton apparaît sur la feuille. */
export const Parchemin = () => (
	<>
		<span class="ombre" />
		<span class="feuille" />
		<span class="depart" />
		<span class="sortie" />
		<span class="rouleau haut" />
		<span class="rouleau bas" />
		<span class="lien-ruban">
			<svg class="pans" viewBox="0 0 60 60">
				<path d="M26 0L4 52L17 47L22 59L33 4Z" />
				<path class="sombre" d="M34 0L56 50L44 46L40 58L27 4Z" />
			</svg>
			<span class="cachet">
				<svg viewBox="0 0 100 100">
					<path class="cire" d={CIRE} />
					<circle class="creux" cx="50" cy="49.500" r="35" />
				</svg>
				<PoserSigle />
			</span>
		</span>
	</>
);
