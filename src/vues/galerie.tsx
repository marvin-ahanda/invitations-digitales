/** La galerie : les quatre places à remplir, et la rubrique que découvrent les invités. */
import type { Child } from "hono/jsx";
import type { Gere } from "../acces.ts";
import { MES_IMAGES } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import type { Style } from "../style.ts";
import { Champ, Page } from "./page.tsx";

const Fleche = ({ sens, n }: { sens: 1 | -1; n: number }) => (
	<button
		type="button"
		data-sens={sens}
		aria-label={`${sens < 0 ? "Avancer" : "Reculer"} la photo ${n}`}
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d={sens < 0 ? "M14.5 6 8.5 12l6 6" : "m9.5 6 6 6-6 6"} />
		</svg>
	</button>
);
const ChoixFichier = ({ multiple }: { multiple?: boolean }) => (
	<input type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} />
);
/** Une place prise. children : de quoi retirer la photo. */
const Prise = ({
	adresse,
	n,
	children,
}: {
	adresse?: string | undefined;
	n: number;
	children: Child;
}) => (
	<>
		<a href={adresse} target="_blank" rel="noreferrer" aria-label={`Voir la photo ${n}`}>
			<img src={adresse && `${adresse}?mini`} alt={`Photo ${n}`} draggable={false} />
		</a>
		<div class="gestes">
			<Fleche sens={-1} n={n} />
			<label>
				Remplacer
				<ChoixFichier />
			</label>
			{children}
			<Fleche sens={1} n={n} />
		</div>
	</>
);
const Libre = () => (
	<label class="libre">
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M12 5v14M5 12h14" />
		</svg>
		Ajouter une photo
		<ChoixFichier multiple />
	</label>
);
const Compteur = ({ places }: { places: Array<string | null> }) => (
	<p class="compteur" aria-live="polite">
		<b>
			{places.filter(Boolean).length}/{places.length}
		</b>{" "}
		photos
	</p>
);

/** Les quatre places. Le navigateur envoie, déplace et remplace (public/js/cadres.js). */
export const Cadres = ({
	base,
	images,
	places,
	poidsMax,
}: {
	/** Adresse qui reçoit /photos, /ordre et /retirer. */
	base: string;
	/** Adresse des images. */
	images: string;
	places: Array<string | null>;
	/** Taille permise pour une image choisie, en Mo. */
	poidsMax: number;
}) => (
	<div class="mes-photos" data-cadres={base} data-max={poidsMax}>
		<Compteur places={places} />
		<ol>
			{places.map((id, i) => (
				<li data-photo={id ?? ""} class={id ? "pleine" : undefined}>
					{id ? (
						<Prise adresse={`${images}/${id}`} n={i + 1}>
							<form method="post" action={`${base}/retirer`}>
								<button name="photo" value={id}>
									Supprimer
								</button>
							</form>
						</Prise>
					) : (
						<Libre />
					)}
				</li>
			))}
		</ol>
		<p class="etat-envoi" role="status" />
		<noscript>
			<p class="message erreur">Activez JavaScript pour ajouter des photos.</p>
		</noscript>
	</div>
);

/** Ce que le formulaire du carton sait de la galerie. */
export interface AlbumSaisi {
	places: Array<string | null>;
	/** Les places à l'ouverture du formulaire. */
	avant: string;
	poidsMax: number;
}
const Retirer = () => (
	<button type="button" data-enlever>
		Retirer
	</button>
);
/**
 * La galerie dans le formulaire du carton. Chaque photo part aussitôt choisie ; elle rejoint le carton quand le client
 * l'enregistre (public/js/galerie.js). Sans photo, le carton n'a pas de galerie.
 */
export function ChoixGalerie({
	album,
	envoi,
	titre,
	comprise,
	erreur,
}: {
	album: AlbumSaisi;
	/** Où le navigateur envoie chaque photo. */
	envoi: string;
	titre: string;
	/** Le forfait la comprend déjà. */
	comprise: boolean;
	erreur?: string | undefined;
}) {
	const places = Array.from({ length: 4 }, (_, n) => album.places[n] ?? null);
	return (
		<fieldset class="choix-galerie" id="galerie">
			<legend>
				La galerie photos <small>Facultatif</small>
			</legend>
			<p>
				Jusqu'à quatre autres photos, que vos invités découvrent sous le carton. Sans photo ici, le
				carton n'a pas de galerie.
			</p>
			<div class="mes-photos" data-galerie={envoi} data-max={album.poidsMax}>
				<input type="hidden" name="galerie" value={places.join()} autocomplete="off" />
				<input type="hidden" name="galerie_avant" value={album.avant} />
				<ol>
					{places.map((id, i) => (
						<li data-photo={id ?? ""} class={id ? "pleine" : undefined}>
							{id ? (
								<Prise adresse={`${MES_IMAGES}/${id}`} n={i + 1}>
									<Retirer />
								</Prise>
							) : (
								<Libre />
							)}
						</li>
					))}
				</ol>
				<p class="etat-envoi" role="status">
					{erreur && <span class="erreur-champ">{erreur}</span>}
				</p>
				<template data-place="pleine">
					<Prise n={0}>
						<Retirer />
					</Prise>
				</template>
				<template data-place="libre">
					<Libre />
				</template>
				<div class="titre-galerie">
					<Champ
						nom="galerie_titre"
						label="Titre de la galerie"
						value={titre}
						maxlength={60}
						placeholder="Notre galerie"
					/>
				</div>
			</div>
			{!comprise && (
				<p class="conseil-photo">
					La galerie est comprise dans tous les forfaits payants, sans supplément.
				</p>
			)}
		</fieldset>
	);
}

export const PageGalerie = ({
	e,
	places,
	poidsMax,
}: {
	e: Gere;
	places: Array<string | null>;
	poidsMax: number;
}) => {
	const base = `/evenements/${e.code}/galerie`,
		n = places.filter(Boolean).length;
	return (
		<Page titre="Ma galerie photos" scripts={["cadres"]}>
			<section class="contenu ma-galerie">
				<div>
					<p class="retour">
						<a href={`/evenements/${e.code}`}>{e.titre}</a>
					</p>
					<h1>Ma galerie photos</h1>
					<p>
						Quatre photos au plus, présentées sous votre carton. Votre couverture ne change pas et
						ne compte pas dans ces quatre photos.
					</p>
				</div>
				<div class={e.galerie_active && n ? "etat" : "etat brouillon"}>
					<p>
						{!n
							? "Ajoutez une première photo pour commencer."
							: !e.galerie_active
								? "Vos invités ne voient pas encore cette galerie. Activez-la ci-dessous."
								: e.publie
									? "En ligne : vos invités voient cette galerie sur votre carton."
									: "Prête : vos invités la verront dès que le carton sera publié."}
					</p>
					{n > 0 && !!e.galerie_active && (
						<a href={`/i/${e.code}?vu#album`} target="_blank">
							Voir comme un invité
						</a>
					)}
				</div>
				<Cadres base={base} images={`${base}/photos`} places={places} poidsMax={poidsMax} />
				<small>
					JPEG, PNG ou WebP, {poidsMax} Mo par photo au plus. Elles sont allégées dans votre
					téléphone avant l'envoi. Pour changer l'ordre, glissez une photo ou utilisez les flèches.
				</small>
				<form method="post" class="panneau pile">
					<Champ
						nom="titre"
						label="Titre de la galerie"
						value={e.galerie_titre}
						maxlength={60}
						placeholder="Notre galerie"
					/>
					<label class="case">
						<input type="checkbox" name="active" value="1" checked={!!e.galerie_active} />
						<span>
							Montrer la galerie à mes invités
							<small>Vous pouvez la cacher à tout moment, vos photos restent ici.</small>
						</span>
					</label>
					<div>
						<button class="bouton">Enregistrer</button>
					</div>
				</form>
			</section>
		</Page>
	);
};

const Vignette = ({ adresse, n, total }: { adresse: string; n: number; total: number }) => (
	<a href={adresse} data-grande>
		<img
			src={`${adresse}?mini`}
			alt={`Photo ${n + 1} sur ${total}`}
			width="640"
			height="640"
			loading="lazy"
			decoding="async"
		/>
	</a>
);
/** Ce que les invités voient, sous le carton. Chaque photo s'ouvre en grand (public/js/visionneuse.js). */
export const Album = ({ e, photos, s }: { e: Evenement; photos: Array<string>; s: Style }) => (
	<section
		class="album"
		id="album"
		data-rubrique="galerie"
		data-nombre={photos.length}
		data-disposition={s.disposition || undefined}
		data-cadre={s.cadre || undefined}
	>
		<h2>{e.galerie_titre}</h2>
		<ul>
			{photos.map((adresse, n) => (
				<li>
					<Vignette adresse={adresse} n={n} total={photos.length} />
				</li>
			))}
		</ul>
	</section>
);
/** Une photo de la galerie, posée entre deux rubriques. */
export const PhotoSeule = ({
	adresse,
	n,
	total,
	cadre,
}: {
	adresse: string;
	n: number;
	total: number;
	cadre: string;
}) => (
	<div
		class="album seule"
		id={n ? undefined : "album"}
		data-rubrique="galerie"
		data-cadre={cadre || undefined}
	>
		<ul>
			<li>
				<Vignette adresse={adresse} n={n} total={total} />
			</li>
		</ul>
	</div>
);
