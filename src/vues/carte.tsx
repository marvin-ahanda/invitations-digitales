import { dateLongue, heureLongue, occasion } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { lireModele, tailleTitre } from "../themes.ts";

export const styleTheme = (modele: string) => {
	const { variante: v } = lireModele(modele);
	return `--fond:${v.fond};--encre:${v.encre};--accent:${v.accent};--sur-accent:${v.surAccent}`;
};

/** Le carton. Toutes les tailles suivent sa largeur ; data-image sert à le dessiner en JPEG (public/js/image.js). */
export function Carte({ e, invite, mini }: { e: Evenement; invite?: string; mini?: boolean }) {
	const { theme: t, variante: v } = lireModele(e.modele);
	const fete = occasion(e),
		taille = tailleTitre(e.titre, t, !!fete),
		quand = `${dateLongue(e.date)}, ${heureLongue(e.heure)}`;
	const donnees = {
		modele: e.modele,
		haut: t.haut,
		bas: t.bas,
		largeur: t.largeur,
		police: t.police,
		corps: t.corps,
		interligne: t.interligne,
		encre: v.encre,
		accent: v.accent,
		taille,
		surtitre: e.surtitre,
		titre: e.titre,
		occasion: fete,
		phrase: e.phrase,
		quand,
		lieu: e.lieu,
		code: e.code,
		invite: invite ?? "",
	};
	return (
		<article
			class="carte"
			data-image={mini ? undefined : JSON.stringify(donnees)}
			style={`${styleTheme(e.modele)};--titre:'${t.police}';--corps:'${t.corps}';--taille:${taille}cqw;--interligne:${t.interligne};--haut:${t.haut}%;--bas:${100 - t.bas}%;--cote:${(100 - t.largeur) / 2}%;background-image:url(/decors/${e.modele}${mini ? "-mini" : ""}.webp)`}
		>
			<div class="carte-texte">
				{e.surtitre && <p class="surtitre">{e.surtitre}</p>}
				<h2 class="titre">{e.titre}</h2>
				{fete && <p class="occasion">{fete}</p>}
				{e.phrase && <p class="phrase">{e.phrase}</p>}
				<p class="quand">{quand}</p>
				<p class="lieu">{e.lieu}</p>
				{invite && <p class="pour">Pour {invite}</p>}
			</div>
		</article>
	);
}
