/** La page « Personnaliser » : à gauche les choix, à côté le carton entier qui les suit (public/js/personnaliser.js). */
import type { Child } from "hono/jsx";
import { peut } from "../forfaits.ts";
import { aCouverture, couleursTheme, programme, ton } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import {
	allure,
	AMBIANCES,
	APPARITIONS,
	CADRES,
	corriger,
	DISPOSITIONS,
	ECRITURES,
	LIBRES,
	lireStyle,
	MAX_TEXTE_RUBRIQUE,
	MAX_TITRE_RUBRIQUE,
	PALETTES,
	PRESENTATIONS,
	RUBRIQUES,
} from "../style.ts";
import { cleAffiche } from "../themes.ts";
import { Page } from "./page.tsx";

const noms = (x: Record<string, { nom: string } | string>) =>
	Object.entries(x).map(([k, v]): [string, string] => [k, typeof v === "string" ? v : v.nom]);

/** Un choix parmi quelques mots. */
const Pastilles = ({
	nom,
	titre,
	choisi,
	choix,
	dessin,
}: {
	nom: string;
	titre: string;
	choisi: string;
	choix: Array<[string, string]>;
	dessin?: (cle: string) => Child;
}) => (
	<fieldset class={dessin ? "options dessinees" : "options"}>
		<legend>{titre}</legend>
		{choix.map(([k, texte]) => (
			<label>
				<input type="radio" name={nom} value={k} checked={k === choisi} />
				<span>
					{dessin?.(k)}
					{texte}
				</span>
			</label>
		))}
	</fieldset>
);

/** Chaque disposition en schéma, dans un carré de 40. */
const SCHEMAS: Record<string, string> = {
	grille: "M5 4h13v15H5ZM22 4h13v15H22ZM5 22h13v15H5ZM22 22h13v15H22Z",
	mosaique: "M4 4h32v19H4ZM4 26h9v11H4ZM15.5 26h9v11h-9ZM27 26h9v11h-9Z",
	bande: "M10 6h20v28H10ZM0 9h7v22H0ZM33 9h7v22h-7Z",
	polaroids: "m4 7 14-3 3 15-14 3ZM22 8l14 2-3 15-13-2ZM6 25l13-1 1 13-13 1Z",
	colonne: "M9 2h22v11H9ZM9 15h22v11H9ZM9 28h22v10H9Z",
	reparties: "M9 9h22v9H9ZM9 27h22v9H9ZM12 3h16v1.5H12ZM12 21.5h16V23H12Z",
};
const Schema = ({ cle }: { cle: string }) => (
	<svg viewBox="0 0 40 40" aria-hidden="true">
		<path d={SCHEMAS[cle]} />
	</svg>
);

const FLECHES = { haut: "M6 15l6-6 6 6", bas: "m6 9 6 6 6-6" };
const Deplacer = ({ sens, nom }: { sens: keyof typeof FLECHES; nom: string }) => (
	<button
		type="button"
		data-sens={sens === "haut" ? "-1" : "1"}
		aria-label={`${nom} : ${sens === "haut" ? "monter" : "descendre"}`}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d={FLECHES[sens]} />
		</svg>
	</button>
);

export function PageStyle({
	e,
	base,
	photos,
	studio = false,
}: {
	e: Evenement;
	/** Page du carton, ou celle du Studio. */
	base: string;
	/** Photos dans la galerie. */
	photos: number;
	studio?: boolean;
}) {
	const s = lireStyle(e),
		{ variante: v } = allure(e),
		couleurs = s.couleurs ?? corriger(v),
		galerie = peut(e, "galerie"),
		sobre = ton(e) === "hommage",
		libres = LIBRES.filter((k) => s.textes[k] || s.titres[k]);
	// Une rubrique vide ne se montre pas : on dit où la remplir.
	const vides: Record<string, string> = {
		...(e.mot ? null : { mot: "Vide pour l'instant" }),
		...(programme(e).length ? null : { programme: "Vide pour l'instant" }),
		...(e.tenue || couleursTheme(e).length ? null : { theme: "Vide pour l'instant" }),
		...(e.contact ? null : { contact: "Vide pour l'instant" }),
		...(sobre ? { compte: "Jamais montré pour un hommage" } : null),
		...(photos && e.galerie_active && galerie
			? null
			: { galerie: galerie ? "Sans photo, ou cachée" : "Dès le forfait Essentiel" }),
	};
	return (
		<Page
			titre="Personnaliser"
			scripts={["personnaliser"]}
			tete={<link rel="stylesheet" href="/carte.css" />}
		>
			<div class="perso" data-perso={`${base}/style`}>
				<div class="perso-tete">
					<p class="retour">
						<a href={base}>{e.titre}</a>
					</p>
					<h1>Personnaliser</h1>
					<p>
						{aCouverture(e)
							? "La première page est une image faite pour vous : elle garde ses couleurs et ses lettres. Tout le reste de la page suit vos choix."
							: cleAffiche(e.modele)
								? "Sur l'image du modèle, le nom change d'écriture et de couleur. Tout le reste de la page suit vos choix."
								: "Le carton et toute la page de vos invités suivent vos choix."}
					</p>
				</div>
				<aside aria-label="Aperçu du carton">
					<div class="telephone" data-vue>
						<noscript>
							<p>Activez JavaScript pour voir l'aperçu.</p>
						</noscript>
					</div>
				</aside>
				<form method="post" action={`${base}/style`} id="style">
					<details class="choix" name="style" open data-voir="haut">
						<summary>
							<b>Couleurs</b>
							<span>Changer</span>
						</summary>
						<div class="palettes">
							<label>
								<input type="radio" name="palette" value="" checked={!s.palette} />
								<span class="teintes modele">Aa</span>
								Celles du modèle
							</label>
							{Object.entries(PALETTES).map(([k, p]) => (
								<label>
									<input
										type="radio"
										name="palette"
										value={k}
										checked={s.palette === k}
										data-teintes={`${p.fond},${p.encre},${p.accent}`}
									/>
									<span
										class="teintes"
										style={`background:${p.fond};color:${p.accent};--trait-encre:${p.encre}`}
									>
										Aa
									</span>
									{p.nom}
								</label>
							))}
							<label>
								<input type="radio" name="palette" value="libre" checked={s.palette === "libre"} />
								<span class="teintes arc">Aa</span>
								Mes couleurs
							</label>
						</div>
						<div class="mes-couleurs">
							{(
								[
									["fond", "Fond"],
									["encre", "Textes"],
									["accent", "Titres et boutons"],
								] as const
							).map(([k, nom]) => (
								<label>
									<input type="color" name={`couleur_${k}`} value={couleurs[k]} />
									{nom}
								</label>
							))}
							<small>Une couleur trop proche du fond est ajustée, pour que tout se lise.</small>
						</div>
					</details>

					<details class="choix" name="style" data-voir="haut">
						<summary>
							<b>Écriture</b>
							<span>Changer</span>
						</summary>
						<div class="ecritures">
							<label>
								<input type="radio" name="ecriture" value="" checked={!s.ecriture} />
								<span>
									<b>Celle du modèle</b>
								</span>
							</label>
							{Object.entries(ECRITURES).map(([k, x]) => {
								const [, police, graisse] = /^(.+?)(?:-(\d+))?$/.exec(x.police)!;
								return (
									<label>
										<input type="radio" name="ecriture" value={k} checked={s.ecriture === k} />
										<span>
											<i
												style={`font-family:'${police}';font-weight:${graisse ?? 400};font-size:${Math.round(11.5 / x.chasse)}px`}
											>
												{e.titre.length > 24 ? "Vous êtes invités" : e.titre}
											</i>
											{x.nom}
										</span>
									</label>
								);
							})}
						</div>
						<label class="case">
							<input type="checkbox" name="grand" value="1" checked={s.grand} />
							<span>
								Textes plus grands
								<small>Plus faciles à lire pour vos aînés.</small>
							</span>
						</label>
					</details>

					<details class="choix" name="style" data-voir="suite">
						<summary>
							<b>Animations</b>
							<span>Changer</span>
						</summary>
						<div class="pile">
							<Pastilles
								nom="apparition"
								titre="Arrivée des rubriques"
								choisi={s.apparition}
								choix={[["", "Celle du modèle"], ...noms(APPARITIONS)]}
							/>
							<Pastilles
								nom="ambiance"
								titre="Ce qui flotte sur la page"
								choisi={s.ambiance}
								choix={[
									["", "Rien"],
									...noms(AMBIANCES).filter(([k]) => !sobre || AMBIANCES[k].sobre),
								]}
							/>
							<div class="actions">
								<button type="button" class="bouton second petit" data-revoir>
									Revoir l'animation
								</button>
								<a href={`${base}/modifier`}>Changer l'ouverture du carton</a>
							</div>
						</div>
					</details>

					<details class="choix" name="style" data-voir="galerie">
						<summary>
							<b>Place des photos</b>
							<span>Changer</span>
						</summary>
						<div class="pile">
							{!(photos && e.galerie_active && galerie) && (
								<p>
									{galerie ? (
										<>
											Ces choix se verront dès que votre galerie aura des photos et sera montrée.{" "}
											<a href={studio ? `${base}#galerie` : `${base}/galerie`}>Ouvrir la galerie</a>
										</>
									) : (
										<>
											La galerie est comprise dès le forfait Essentiel.{" "}
											{!studio && <a href={`${base}/forfait`}>Voir les forfaits</a>}
										</>
									)}
								</p>
							)}
							<Pastilles
								nom="disposition"
								titre="Disposition"
								choisi={s.disposition || "grille"}
								choix={noms(DISPOSITIONS)}
								dessin={(k) => <Schema cle={k} />}
							/>
							<Pastilles
								nom="cadre"
								titre="Cadre"
								choisi={s.cadre || "tirage"}
								choix={noms(CADRES)}
							/>
							<small>
								Pour placer la galerie plus haut ou plus bas, déplacez-la dans les rubriques.
							</small>
						</div>
					</details>

					<details class="choix" name="style" data-voir="suite">
						<summary>
							<b>Rubriques</b>
							<span>Changer</span>
						</summary>
						<div class="pile">
							<Pastilles
								nom="presentation"
								titre="Présentation"
								choisi={s.presentation || "libre"}
								choix={noms(PRESENTATIONS)}
							/>
							<p>Changez leur ordre avec les flèches. Décochez celles que vous ne voulez pas.</p>
							<ul class="liste-rubriques">
								{s.ordre.map((k) => {
									const r = RUBRIQUES[k],
										libre = LIBRES.includes(k);
									return (
										<li
											data-cle={k}
											data-vide={k in vides ? "" : undefined}
											hidden={libre && !libres.includes(k)}
										>
											<input type="hidden" name="ordre[]" value={k} />
											<input
												type="checkbox"
												name="visible[]"
												value={k}
												aria-label={`Montrer : ${r.nom}`}
												checked={!s.caches.includes(k)}
												disabled={!!r.fixe}
											/>
											<div>
												<b>{r.nom}</b>
												{vides[k] && <small>{vides[k]}</small>}
												{(r.titre || libre) && (
													<input
														name={`titre_${k}`}
														value={s.titres[k] ?? r.titre ?? ""}
														maxlength={MAX_TITRE_RUBRIQUE}
														aria-label={`Titre de la rubrique ${r.nom}`}
														placeholder={libre ? "Liste de mariage, hébergement…" : r.titre}
													/>
												)}
												{libre && (
													<textarea
														name={`texte_${k}`}
														rows={3}
														maxlength={MAX_TEXTE_RUBRIQUE}
														aria-label="Texte de la rubrique"
														placeholder="Ce que vos invités doivent savoir"
													>
														{s.textes[k] ?? ""}
													</textarea>
												)}
											</div>
											<div class="fleches">
												<Deplacer sens="haut" nom={r.nom} />
												<Deplacer sens="bas" nom={r.nom} />
											</div>
										</li>
									);
								})}
							</ul>
							<div class="actions">
								<button
									type="button"
									class="bouton second petit"
									data-ajouter
									hidden={libres.length === LIBRES.length}
								>
									Ajouter une rubrique
								</button>
								<a href={`${base}/modifier`}>Remplir les autres rubriques</a>
							</div>
						</div>
					</details>

					<div class="perso-pied">
						<button class="bouton">
							{studio ? "Enregistrer dans le brouillon" : "Enregistrer"}
						</button>
						<a href={base}>Annuler</a>
						<button class="lien" name="origine" value="1" hidden={!e.style}>
							Revenir au style du modèle
						</button>
					</div>
				</form>
			</div>
		</Page>
	);
}
