import { env } from "cloudflare:workers";
import { Affiche } from "../affiches/index.tsx";
import { ContexteMarque, ContexteNom } from "../affiches/pieces.tsx";
import { peut } from "../forfaits.ts";
import {
	aCouverture,
	dateLongue,
	etatPhoto,
	heureLongue,
	occasion,
	titreComplet,
} from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { allure, allureDecor, styleNom } from "../style.ts";
import { AFFICHES, cleAffiche, imageFond, tailleTitre } from "../themes.ts";

export const styleTheme = (e: Pick<Evenement, "modele"> & { style?: string }) => {
	const { theme: t, variante: v } = allure(e);
	return `--fond:${v.fond};--encre:${v.encre};--accent:${v.accent};--sur-accent:${v.surAccent};--titre:'${t.police}';--corps:'${t.corps}';--graisse:${t.graisse ?? 400}`;
};

/** Longueur de chaque mot. */
const mots = (titre: string) => titre.split(/\s+/).map((m) => m.length);
/** L'adresse d'une image du carton. Elle change avec l'image. */
const adresse = (e: Evenement, id: string) => `${e.images ?? `/i/${e.code}/image`}/${id}`;
/** Le calque de la photo du client, cadré par le propriétaire du site pour ce modèle. */
const photoDe = (e: Evenement) => (etatPhoto(e) === "posee" ? adresse(e, e.calque_id!) : undefined);

/** Le carton. Toutes les tailles suivent sa largeur ; data-image sert à le dessiner en JPEG (public/js/image.js). */
export function Carte({
	e,
	invite,
	mini,
	leger,
}: {
	e: Evenement;
	invite?: string;
	mini?: boolean;
	/** Dans une longue liste, une affiche se réduit à son fond et à son titre : la dessiner prend une milliseconde. */
	leger?: boolean;
}) {
	const cle = cleAffiche(e.modele);
	if (aCouverture(e)) {
		const [l, h] = e.couverture_taille.split("x").map(Number),
			image = adresse(e, e.couverture_id!),
			filigrane = peut(e, "sans_filigrane") ? "" : env.NOM_SITE,
			petite = mini || leger;
		return (
			<article
				class={petite ? "carte couverture petite" : "carte couverture"}
				data-image={petite ? undefined : JSON.stringify({ couverture: image, filigrane })}
				style={`${styleTheme(e)};--l:${l};--h:${h}`}
			>
				<img
					src={petite ? `${image}?mini` : image}
					width={l}
					height={h}
					alt={`${titreComplet(e)}, ${dateLongue(e.date)}, ${heureLongue(e.heure)}, ${e.lieu}`}
				/>
				{filigrane && <p class="filigrane">{filigrane}</p>}
			</article>
		);
	}
	if (cle && leger) {
		const taille = Math.min(17, 82 / (allure(e).theme.chasse * Math.max(7, ...mots(e.titre))));
		return (
			<article
				class="carte affiche legere"
				style={`${styleTheme(e)};--taille:${taille.toFixed(1)}cqw;background-image:url(${imageFond(e.modele)})`}
			>
				<h2 class="titre">{e.titre}</h2>
			</article>
		);
	}
	if (cle) {
		const photo = photoDe(e);
		return (
			<article
				class="carte affiche"
				data-image={mini ? undefined : JSON.stringify({ carre: AFFICHES[cle].carre })}
				style={styleTheme(e)}
			>
				<ContexteMarque.Provider value={!peut(e, "sans_filigrane")}>
					<ContexteNom.Provider value={styleNom(e)}>
						<Affiche
							e={e}
							cle={cle}
							{...(invite ? { invite } : {})}
							{...(photo ? { photo } : {})}
						/>
					</ContexteNom.Provider>
				</ContexteMarque.Provider>
			</article>
		);
	}
	const { theme: t, variante: v } = allureDecor(e);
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
		graisse: t.graisse ?? 400,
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
		filigrane: peut(e, "sans_filigrane") ? "" : env.NOM_SITE,
	};
	return (
		<article
			class="carte"
			data-image={mini ? undefined : JSON.stringify(donnees)}
			style={`${styleTheme(e)};--encre-texte:${v.encre};--accent-titre:${v.accent};--taille:${taille}cqw;--interligne:${t.interligne};--haut:${t.haut}%;--bas:${100 - t.bas}%;--cote:${(100 - t.largeur) / 2}%;background-image:url(${imageFond(e.modele, mini)})`}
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
			{donnees.filigrane && <p class="filigrane">{donnees.filigrane}</p>}
		</article>
	);
}
