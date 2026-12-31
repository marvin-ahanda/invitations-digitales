import { env } from "cloudflare:workers";
import { Affiche } from "../affiches/index.tsx";
import { ContexteMarque, ContexteNom } from "../affiches/pieces.tsx";
import { melanger } from "../couleur.ts";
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
import { lireCadrage } from "../premiere/cadrage.ts";
import { carreDe, Premiere } from "../premiere/index.tsx";
import { allure, allureDecor, styleNom } from "../style.ts";
import { AFFICHES, cleAffiche, clePremiere, imageFond, tailleTitre } from "../themes.ts";

export const styleTheme = (e: Pick<Evenement, "modele"> & { style?: string }) => {
	const { theme: t, variante: v } = allure(e);
	return `--fond:${v.fond};--encre:${v.encre};--accent:${v.accent};--sur-accent:${v.surAccent};--doux:${melanger(v.fond, v.encre, 0.07)};--filet:${melanger(v.fond, v.accent, 0.45)};--titre:'${t.police}';--corps:'${t.corps}';--graisse:${t.graisse ?? 400}${t.capitales ? ";--casse:uppercase" : ""}`;
};

/** Longueur de chaque mot. */
const mots = (titre: string) => titre.split(/\s+/).map((m) => m.length);
/** L'adresse d'une image du carton. Elle change avec l'image. */
const adresse = (e: Evenement, id: string) => `${e.images ?? `/i/${e.code}/image`}/${id}`;
/** Le calque de la photo du client, cadré par le propriétaire du site pour ce modèle. */
const photoDe = (e: Evenement) => (etatPhoto(e) === "posee" ? adresse(e, e.calque_id!) : undefined);

/** La photo choisie par le client, sa silhouette, son cadrage et, s'il y en a une, la seconde. Les invités la voient si le forfait la comprend. */
export function portraitDe(e: Evenement, essai = false) {
	const cadrage = e.portrait_id && (essai || peut(e, "photo")) ? lireCadrage(e.cadrage) : null;
	if (!cadrage) {
		return null;
	}
	const { deux } = cadrage;
	return {
		photo: adresse(e, e.portrait_id!),
		silhouette: e.silhouette_id ? adresse(e, e.silhouette_id) : "",
		cadrage,
		seconde: deux
			? { photo: adresse(e, deux.p), silhouette: deux.s && adresse(e, deux.s), cadrage: deux.c }
			: null,
	};
}

/** Le carton. Toutes les tailles suivent sa largeur ; data-image sert à le dessiner en JPEG (public/js/image.js). */
export function Carte({
	e,
	invite,
	mini,
	leger,
	essai = false,
	repere,
	edition = false,
}: {
	e: Evenement;
	invite?: string;
	/** Début des repères de son dessin, quand la page en réunit plusieurs. */
	repere?: string;
	/** Le client regarde son propre carton : il y voit sa photo même avant de l'avoir payée. */
	essai?: boolean;
	mini?: boolean;
	/** Dans une longue liste, une affiche se réduit à son fond et à son titre : la dessiner prend une milliseconde. */
	leger?: boolean;
	/** Dans le formulaire, chaque texte de la première page se touche. */
	edition?: boolean;
}) {
	const cle = cleAffiche(e.modele),
		page = clePremiere(e.modele);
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
	if (page) {
		const portrait = portraitDe(e, essai);
		if (leger) {
			return (
				<article class="carte premiere legere" style={styleTheme(e)}>
					{portrait && <img src={`${portrait.photo}?mini`} alt="" loading="lazy" />}
					<h2 class="titre">{e.titre}</h2>
				</article>
			);
		}
		const carre = carreDe(page, portrait);
		return (
			<article
				class="carte premiere"
				data-image={mini ? undefined : JSON.stringify({ carre })}
				style={styleTheme(e)}
			>
				<ContexteMarque.Provider value={!peut(e, "sans_filigrane")}>
					<Premiere
						e={e}
						cle={page}
						cadrage={null}
						edition={edition}
						repere={repere ?? (mini ? "v" : "p")}
						{...portrait}
					/>
				</ContexteMarque.Provider>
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
