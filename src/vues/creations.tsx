/** « Nos créations exclusives » : la rubrique de l'accueil, et une page pour chaque prestation. */
import { aPartirDe, OFFRES, ouverte, SUR_DEVIS, questionsDe } from "../creations/offres.ts";
import { fcfa } from "../forfaits.ts";
import type { CreationLiee } from "../creations/base.ts";
import type { Exemple } from "../creations/catalogue.ts";
import type { Genre, Offre, Vente } from "../creations/offres.ts";
import type { Evenement } from "../modele.ts";
import { Film } from "./film.tsx";
import { Page } from "./page.tsx";

export const StyleCreations = () => <link rel="stylesheet" href="/creations.css" />;

/** L'image d'un style de vidéo : celle que l'administration a choisie, ou une affiche dessinée par le site. */
export const VueStyle = ({
	cle,
	images = {},
}: {
	cle: string;
	images?: Record<string, string>;
}) => (
	<span class={`vue-style vs-${cle}`} aria-hidden="true">
		{images[cle] ? (
			<img src={`/creations/image/${images[cle]}?mini`} alt="" loading="lazy" decoding="async" />
		) : (
			<span>
				<small>Save the date</small>
				<b>A&nbsp;&amp;&nbsp;S</b>
				<small>12.06</small>
			</span>
		)}
	</span>
);
const Pochette = () => (
	<div class="scene-musique" aria-hidden="true">
		<i class="disque" />
		<div class="pochette">
			<small>Leur chanson</small>
			<b>Aïcha &amp; Samuel</b>
		</div>
		<p>
			{Array.from({ length: 28 }, (_, n) => (
				<i style={`--n:${n};--h:${28 + ((n * 47) % 72)}%`} />
			))}
		</p>
	</div>
);
const Ecran = () => (
	<div class="scene-video" aria-hidden="true">
		<div>
			{["cinematique", "afrochic", "romantique"].map((cle, n) => (
				<span style={`--n:${n}`}>
					<VueStyle cle={cle} />
				</span>
			))}
		</div>
		<i />
	</div>
);
const SCENES = { musique: Pochette, video: Ecran };
const Points = ({ offre }: { offre: Offre }) => (
	<ul class="coches">
		{OFFRES[offre].points.map((x) => (
			<li>{x}</li>
		))}
	</ul>
);
const FERMEE = "Cette prestation est en pause. Elle revient bientôt.";

/** Les deux prestations et le pack, sur l'accueil et sur /creations. « suite » garde le carton d'où l'on vient. */
export const CartesCreations = ({ vente, suite = "" }: { vente: Vente; suite?: string }) => (
	<>
		<ul class="cartes-creations">
			{(["musique", "video"] as const).map((g) => {
				const o = OFFRES[g],
					Scene = SCENES[g];
				return (
					<li>
						<Scene />
						<div>
							<h3>{o.nom}</h3>
							<p class="accroche">{o.accroche}</p>
							<p class="prix-depart">
								À partir de <b>{fcfa(vente[g].prix)}</b>
							</p>
							<p>{o.texte}</p>
							<Commander genre={g} vente={vente} suite={suite} />
							<a class="savoir" href={`/creations/${g}${suite}`}>
								Découvrir la prestation
							</a>
						</div>
					</li>
				);
			})}
		</ul>
		{ouverte(vente, "pack") && (
			<div class="bande-pack">
				<div>
					<h3>{OFFRES.pack.nom}</h3>
					<p>
						La musique et la vidéo ensemble, à partir de {fcfa(vente.pack.prix)}. Vous décrivez
						votre événement une seule fois.
					</p>
				</div>
				<a class="bouton second" href={`/creations/pack/commander${suite}`}>
					{OFFRES.pack.bouton}
				</a>
			</div>
		)}
		<p class="sur-devis">{SUR_DEVIS}</p>
	</>
);
export const CreationsAccueil = ({ vente }: { vente: Vente }) => (
	<section class="rayon" id="creations">
		<h2>Nos créations exclusives</h2>
		<p>
			Une chanson à votre histoire, une invitation qui se regarde. Créées à la main pour vous, avec
			ou sans carton.
		</p>
		<CartesCreations vente={vente} />
	</section>
);

const Deroule = () => (
	<section class="deroule-creation">
		<h2>Comment ça se passe</h2>
		<ol>
			<li>
				<b>Vous racontez</b>
				<span>Quelques questions sur votre événement. Cela prend cinq minutes, sans payer.</span>
			</li>
			<li>
				<b>Vous recevez un devis</b>
				<span>
					Un prix clair, une date de livraison. Vous acceptez, vous refusez ou vous demandez une
					précision.
				</span>
			</li>
			<li>
				<b>Nous créons</b>
				<span>
					L'aperçu arrive sur votre WhatsApp. Vous dites ce qui vous plaît et ce qui doit changer.
				</span>
			</li>
			<li>
				<b>Vous partagez</b>
				<span>La version finale arrive sur WhatsApp, prête à envoyer à vos invités.</span>
			</li>
		</ol>
	</section>
);

/** L'adresse d'un lecteur YouTube, d'après un lien de partage. */
export const lecteurYoutube = (lien: string): string | null => {
	const id =
		/^https:\/\/(?:www\.|m\.|music\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})(?:[?&#/]|$)/.exec(
			lien,
		)?.[1];
	return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
};
/** Des réalisations de l'administration. Un lien YouTube se joue ici ; les autres s'ouvrent dans leur application. */
const Exemples = ({ exemples, genre }: { exemples: Array<Exemple>; genre: Genre }) =>
	exemples.length ? (
		<section class="realisations">
			<h2>{genre === "musique" ? "Écoutez nos créations" : "Regardez nos créations"}</h2>
			<ul>
				{exemples.map((x) => {
					const lecteur = lecteurYoutube(x.lien);
					return (
						<li>
							<div class={`lecteur ${genre}`}>
								{x.image_id ? (
									<img src={`/creations/image/${x.image_id}?mini`} alt="" loading="lazy" />
								) : (
									<i class="disque" aria-hidden="true" />
								)}
								<a
									href={x.lien}
									target="_blank"
									rel="noopener noreferrer"
									data-lecteur={lecteur ?? undefined}
									data-titre={x.titre}
									aria-label={`${genre === "musique" ? "Écouter" : "Regarder"} ${x.titre}`}
								>
									<svg viewBox="0 0 24 24" aria-hidden="true">
										<path d="M8 5v14l11.5-7Z" />
									</svg>
								</a>
							</div>
							<b>{x.titre}</b>
							{x.detail && <small>{x.detail}</small>}
						</li>
					);
				})}
			</ul>
		</section>
	) : null;

export const PageCreations = ({ vente, suite }: { vente: Vente; suite: string }) => (
	<Page titre="Nos créations exclusives" tete={<StyleCreations />}>
		<section class="contenu creations-exclusives">
			<div class="tete-creations">
				<h1>Nos créations exclusives</h1>
				<p>
					Une chanson à votre histoire, une invitation qui se regarde. Créées à la main pour vous,
					avec ou sans carton.
				</p>
			</div>
			<CartesCreations vente={vente} suite={suite} />
			<Deroule />
		</section>
	</Page>
);

const Commander = ({ genre: g, vente, suite }: { genre: Genre; vente: Vente; suite: string }) =>
	ouverte(vente, g) ? (
		<a class="bouton" href={`/creations/${g}/commander${suite}`}>
			{OFFRES[g].bouton}
		</a>
	) : (
		<p class="attente">{FERMEE}</p>
	);

export const PageCreation = ({
	genre: g,
	vente,
	exemples,
	images,
	origine,
	suite,
}: {
	genre: Genre;
	vente: Vente;
	exemples: Array<Exemple>;
	images: Record<string, string>;
	origine: string;
	suite: string;
}) => {
	const o = OFFRES[g],
		Scene = SCENES[g],
		styles = Object.entries(questionsDe("video")["style"].choix!).filter(([x]) => x !== "autre"),
		univers = Object.entries(questionsDe("musique")["univers"].choix!).filter(
			([x]) => x !== "autre",
		);
	return (
		<Page
			titre={o.nom}
			scripts={["creations", ...(g === "video" ? ["film"] : [])]}
			tete={
				<>
					{g === "video" && <link rel="stylesheet" href="/film.css" />}
					<StyleCreations />
					<meta name="description" content={`${o.accroche} ${aPartirDe(vente[g].prix)}.`} />
				</>
			}
		>
			<section class="contenu creations-exclusives">
				<div class={`presentation ${g}`}>
					<div>
						<p class="retour">
							<a href={`/creations${suite}`}>Nos créations exclusives</a>
						</p>
						<h1>{o.accroche}</h1>
						<p>{o.texte}</p>
						<p class="prix-depart">
							À partir de <b>{fcfa(vente[g].prix)}</b>
						</p>
						<Commander genre={g} vente={vente} suite={suite} />
						<small>Demande gratuite. Vous payez seulement si le devis vous convient.</small>
					</div>
					<Scene />
				</div>
				<Exemples exemples={exemples} genre={g} />
				{g === "video" && (
					<section class="demo-film">
						<h2>Un aperçu du mouvement</h2>
						<p>Un exemple de 24 secondes, animé par le site. La vôtre sera créée pour vous.</p>
						<Film origine={origine} />
					</section>
				)}
				<section class="compris">
					<div>
						<h2>Ce que vous recevez</h2>
						<Points offre={g} />
					</div>
					<div>
						<h2>{g === "video" ? "Huit styles pour commencer" : "Votre univers musical"}</h2>
						{g === "video" ? (
							<ul class="styles-video">
								{styles.map(([cle, c]) => (
									<li>
										<VueStyle cle={cle} images={images} />
										{c.nom}
									</li>
								))}
							</ul>
						) : (
							<>
								<ul class="univers">
									{univers.map(([, c]) => (
										<li>{c.nom}</li>
									))}
								</ul>
								<p>
									Vous aimez un autre style&nbsp;? Dites-le dans votre demande, ou envoyez-nous une
									musique qui vous inspire.
								</p>
							</>
						)}
					</div>
				</section>
				<Deroule />
				{ouverte(vente, "pack") && (
					<div class="bande-pack">
						<div>
							<h2>{OFFRES.pack.nom}</h2>
							<p>
								{g === "video"
									? "Et si elle avait sa propre musique ?"
									: "Et si elle avait ses images ?"}{" "}
								Les deux ensemble, à partir de {fcfa(vente.pack.prix)}.
							</p>
						</div>
						<a class="bouton second" href={`/creations/pack/commander${suite}`}>
							{OFFRES.pack.bouton}
						</a>
					</div>
				)}
				<div class="appel-final">
					<p class="sur-devis">{SUR_DEVIS}</p>
					<Commander genre={g} vente={vente} suite={suite} />
				</div>
			</section>
		</Page>
	);
};

/** Sur la page d'un carton : commander une musique ou une vidéo, ou suivre celles déjà commandées. */
export const PanneauCreations = ({
	e,
	creations,
}: {
	e: Pick<Evenement, "code">;
	creations: Array<CreationLiee>;
}) => (
	<section class="panneau creations-carton" aria-labelledby="creations-carton">
		<div>
			<h2 id="creations-carton">Une musique, une vidéo&nbsp;?</h2>
			<p>
				Une chanson ou une invitation vidéo imaginée pour votre événement. Vous la recevez sur
				WhatsApp.
			</p>
		</div>
		<a class="bouton petit" href={`/creations?carton=${e.code}`}>
			Découvrir
		</a>
		{creations.length > 0 && (
			<ul>
				{creations.map((x) => (
					<li>
						<a href={`/mes-creations/${x.reference}`}>{OFFRES[x.offre].nom}</a>{" "}
						<small>{x.finie ? "Livrée" : "En cours"}</small>
					</li>
				))}
			</ul>
		)}
	</section>
);
