/** Le vrai film montré en exemple : le « save the date » de Mathieu et Julie, servi par src/films.ts. */
const DUREE = 45;
const FILM = "/films/save-the-date";
const COUVERTURE = "/images/save-the-date";
/** À augmenter dès que le film ou sa couverture change : un navigateur garde l'ancien jusqu'à sept jours. */
const VERSION = "?v=2";

/** Les quatre temps du film, avec la seconde où chacun commence. */
const CHAPITRES = [
	[0, "Leur histoire", "Deux alliances, un jardin, et elle a dit oui."],
	[13.4, "Les noms, puis la date", "Mathieu et Julie se marient le samedi 6 février 2027."],
	[24.7, "Le programme", "La mairie, l'église et la soirée, avec l'heure et le lieu."],
	[33.2, "Le thème et l'invitation", "Beige, chocolat et or, puis un mot du couple à ses proches."],
] as const;

/** La couverture du film, qui s'approche lentement sous un reflet doré. */
export const Couverture = () => (
	<div class="couverture-film">
		<img
			src={`${COUVERTURE}-1280.webp${VERSION}`}
			srcset={`${COUVERTURE}-720.webp${VERSION} 720w, ${COUVERTURE}-1280.webp${VERSION} 1280w`}
			sizes="(max-width: 900px) 100vw, 620px"
			width="1280"
			height="720"
			alt="Save the date de Mathieu et Julie, samedi 6 février 2027 à Yaoundé"
		/>
	</div>
);

/** Le lecteur. public/js/film.js le commande ; rien du film ne se télécharge avant qu'on le lance. */
export function Film() {
	return (
		<>
			<div class="film">
				<video
					preload="none"
					playsinline
					width="1280"
					height="720"
					data-couverture={`${COUVERTURE}-1280.webp${VERSION}`}
					aria-label="Save the date de Mathieu et Julie"
				>
					<source
						src={`${FILM}-av1.mp4${VERSION}`}
						type='video/mp4; codecs="av01.0.05M.10, mp4a.40.2"'
					/>
					<source src={`${FILM}.mp4${VERSION}`} type="video/mp4" />
				</video>
				<div class="voile" />
				<button type="button" class="lecture" aria-label="Lire le film de Mathieu et Julie">
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M7 4.5v15L20 12z" />
					</svg>
				</button>
				<p class="panne" role="alert" hidden>
					Le film ne se charge pas. Vérifiez votre connexion, puis touchez à nouveau l'image.
				</p>
				<div class="commandes">
					<button type="button" data-film="pause" aria-label="Lire">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path class="p-pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
							<path class="p-lire" d="M8 5v14l11-7z" />
						</svg>
					</button>
					<input
						type="range"
						min="0"
						max={DUREE}
						step="0.1"
						value="0"
						aria-label="Avancer dans le film"
					/>
					<output>0:00 / 0:{DUREE}</output>
					<button type="button" data-film="son" aria-label="Couper le son">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M4 9v6h4l5 4.5v-15L8 9z" />
							<path
								class="p-son"
								d="M15.5 8.2a5 5 0 0 1 0 7.6M18 5.5a9 9 0 0 1 0 13"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
							/>
							<path
								class="p-muet"
								d="m16 9.5 5 5m0-5-5 5"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								stroke-linecap="round"
							/>
						</svg>
					</button>
					<button type="button" data-film="plein" aria-label="Plein écran">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M4 9V4h5v2H6v3zM15 4h5v5h-2V6h-3zM18 15h2v5h-5v-2h3zM6 15v3h3v2H4v-5z" />
						</svg>
					</button>
				</div>
			</div>
			<ol class="chapitres">
				{CHAPITRES.map(([debut, titre, texte], n) => (
					<li>
						<button type="button" data-debut={debut}>
							<i aria-hidden="true" />
							<span class="numero">{n + 1}</span>
							<span>
								<b>{titre}</b>
								<span>{texte}</span>
							</span>
						</button>
					</li>
				))}
			</ol>
		</>
	);
}
