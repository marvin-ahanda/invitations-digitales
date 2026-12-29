/** La photo de la première page. Le client la choisit, la place et en change lui-même (public/js/photo.js). */
import type { Child } from "hono/jsx";
import { capaciteLisible, fcfa, premierAvec } from "../forfaits.ts";
import type { Forfait } from "../forfaits.ts";
import type { Evenement } from "../modele.ts";
import { lireCadrage } from "../premiere/cadrage.ts";
import { CATALOGUE } from "../premiere/modeles/catalogue.ts";

const Appareil = () => (
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.3-2h5.8l1.3 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
		<circle cx="12" cy="13" r="3.4" />
	</svg>
);

/** Sous un carton sans photo : il ouvre le choix du fichier. exemple : une autre personne tient la place du client. */
export const BoutonPhoto = ({ exemple = false }: { exemple?: boolean }) => (
	<>
		<label class="ma-photo" for="fichier-photo">
			<Appareil />
			{exemple ? "Mettre ma photo" : "Ajouter ma photo"}
		</label>
		{exemple && (
			<p class="photo-exemple">
				La photo montrée est un exemple.
				<br />
				Sans la vôtre, le carton porte des initiales.
			</p>
		)}
	</>
);

/** Les réglages de la photo, dans l'ordre de cadrage.d : nom, bornes et pas. */
const REGLAGES = [
	["Vers la gauche ou la droite", -420, 420, 10],
	["Vers le haut ou le bas", -420, 420, 10],
	["Taille", 0.6, 1.8, 0.02],
] as const;

/** Ce que le formulaire sait de la photo. Une image complète la cache, mais le carton la garde. */
export const PhotoGardee = ({ e }: { e: Evenement }) => (
	<>
		<input type="hidden" name="portrait_id" value={e.portrait_id ?? ""} />
		<input type="hidden" name="silhouette_id" value={e.silhouette_id ?? ""} />
		<input type="hidden" name="cadrage" value={e.cadrage} />
	</>
);

/** Le premier champ du formulaire : tout le carton part de cette photo. */
export function ChoixPhoto({
	e,
	envoi,
	comprise,
	grille,
	erreur,
}: {
	e: Evenement;
	/** Où le navigateur envoie la photo. */
	envoi: string;
	/** Le forfait la comprend déjà, ou la question ne se pose pas. */
	comprise: boolean;
	grille: Array<Forfait>;
	erreur?: string | undefined;
}) {
	const d = lireCadrage(e.cadrage)?.d ?? [0, 0, 1],
		premier = premierAvec(grille, "photo");
	return (
		<fieldset class="choix-photo" data-envoi={envoi} data-posee={e.portrait_id ? "" : undefined}>
			<legend>Votre photo</legend>
			<p>
				C'est elle que vos invités voient en premier. Prenez-la nette, avec le visage bien visible
				et la tête entière.
			</p>
			<div class="depot">
				<input
					type="file"
					id="fichier-photo"
					accept="image/jpeg,image/png,image/webp"
					aria-describedby="etat-photo"
				/>
				<Appareil />
				<span>
					<b data-choisir>{e.portrait_id ? "Changer de photo" : "Choisir ma photo"}</b>
					<small>
						Le site détache les personnes du fond et les pose dans le modèle de votre choix. Rien à
						nous envoyer.
					</small>
				</span>
			</div>
			<p class="etat-photo" id="etat-photo" role="status">
				{erreur && <span class="erreur-champ">{erreur}</span>}
			</p>
			<div class="placer">
				{REGLAGES.map(([nom, min, max, step], n) => (
					<label class="reglage">
						{nom}
						<input type="range" data-reglage={n} min={min} max={max} step={step} value={d[n]} />
					</label>
				))}
				<div class="actions">
					<button type="button" class="lien" data-recentrer>
						Remettre à sa place
					</button>
					<button type="button" class="lien" data-retirer-photo>
						Retirer la photo
					</button>
				</div>
			</div>
			{!comprise && premier && (
				<p class="conseil-photo">
					{" "}
					Essayez autant de photos que vous voulez, sans payer. Vos invités verront la vôtre avec un
					forfait, dès {fcfa(premier.prix)} pour tout l'événement.
				</p>
			)}
			<PhotoGardee e={e} />
		</fieldset>
	);
}

/** Une seconde photo, pour les modèles qui en montrent deux. Sans elle, ces modèles restent complets. */
export const ChoixSeconde = ({ e, cle }: { e: Evenement; cle: string }) => {
	const posee = !!lireCadrage(e.cadrage)?.deux,
		deux = CATALOGUE[cle]?.deux;
	return (
		<div class="seconde" hidden={!e.portrait_id || !deux} data-posee={posee ? "" : undefined}>
			<h3>
				Une seconde photo <small>facultative</small>
			</h3>
			<p>
				Ce modèle en montre une ou deux, des mêmes personnes. Avec une seule, il est déjà complet.
			</p>
			<div class="un-deux">
				{[1, 2].map((n) => (
					<figure>
						<img
							src={`/modeles/apercus/${deux ? cle : "satin"}${n === 2 ? "-2" : ""}.webp`}
							data-apercu={n}
							width={270}
							height={480}
							alt={`Ce modèle avec ${n === 1 ? "une photo" : "deux photos"}`}
							loading="lazy"
						/>
						<figcaption>{n === 1 ? "Avec 1 photo" : "Avec 2 photos"}</figcaption>
					</figure>
				))}
			</div>
			<div class="depot">
				<input
					type="file"
					id="fichier-seconde"
					accept="image/jpeg,image/png,image/webp"
					aria-describedby="etat-seconde"
				/>
				<Appareil />
				<span>
					<b data-choisir>{posee ? "Changer la seconde photo" : "Ajouter une seconde photo"}</b>
				</span>
			</div>
			<p class="etat-photo" id="etat-seconde" role="status" />
			<button type="button" class="lien" data-retirer-seconde>
				Garder une seule photo
			</button>
		</div>
	);
};

/** La fenêtre qui réserve la photo aux forfaits payants : le carton du client, sans puis avec elle. */
export const FenetrePhoto = ({
	grille,
	children,
}: {
	grille: Array<Forfait>;
	/** Les deux réponses possibles. */
	children: Child;
}) => {
	const f = premierAvec(grille, "photo");
	return (
		<dialog id="offre" class="offre" aria-labelledby="offre-titre">
			<div class="avant-apres" aria-hidden="true">
				<figure>
					<div data-sans />
					<figcaption>Gratuit</figcaption>
				</figure>
				<figure class="apres">
					<div data-avec />
					<figcaption>Votre photo</figcaption>
				</figure>
			</div>
			<div>
				<p class="option">Réservé aux forfaits payants</p>
				<h2 id="offre-titre">Vos invités verront-ils votre photo ?</h2>
				<ul class="inclus">
					<li>Votre photo en première page, et dans l'aperçu WhatsApp</li>
					<li>Quatre autres photos dans la galerie du carton</li>
					<li>Un lien au nom de chaque invité, et votre liste d'invités</li>
				</ul>
				{f && (
					<dl class="tarif">
						<div>
							<dt>À partir de</dt>
							<dd>
								{fcfa(f.prix)}{" "}
								<small>
									{" "}
									forfait {f.nom}. {capaciteLisible(f.capacite)}
								</small>
							</dd>
						</div>
					</dl>
				)}
				{children}
			</div>
			<form method="dialog" class="fermer">
				<button aria-label="Fermer">
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M6 6l12 12M18 6L6 18" />
					</svg>
				</button>
			</form>
		</dialog>
	);
};
