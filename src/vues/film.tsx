import { raw } from "hono/html";
import { EXEMPLES, montrer } from "../exemples.ts";
import { heureLongue } from "../modele.ts";
import { qrCode } from "./carton.tsx";
import { ImageModele } from "./photo.tsx";

/** Les chapitres du film. Chacun dure six secondes (public/accueil.css, « Le film »). */
const CHAPITRES = [
	["L'enveloppe s'ouvre", "Onze ouvertures au choix, chacune au nom de l'invité."],
	["Vos noms apparaissent", "Votre modèle, vos mots et votre photo si vous le voulez."],
	["La date et le lieu", "Un toucher les ajoute à l'agenda et ouvre l'itinéraire."],
	["Chacun répond", "Vous voyez qui vient, et son QR code sert d'entrée."],
] as const;

/** Le carton que montre le film, dans src/exemples.ts. */
const MODELE = "petales";
const Carton = () => (
	<div class="carte">
		<ImageModele cle={MODELE} />
	</div>
);

const Petales = () => (
	<>
		{Array.from({ length: 12 }, (_, n) => (
			<i class="f-petale" style={`--n:${n};--x:${(n * 37 + 5) % 100}`} />
		))}
	</>
);

/** Ils partent du téléphone dans toutes les directions, puis retombent un peu. */
const Confettis = () => (
	<>
		{Array.from({ length: 28 }, (_, n) => {
			const loin = 18 + (n % 5) * 6,
				x = Math.cos(n * 2.4) * loin,
				y = Math.sin(n * 2.4) * loin * 0.6 + 6;
			return (
				<i
					class="f-confetti"
					style={`--x:${x.toFixed(1)}cqw;--y:${y.toFixed(1)}cqw;--t:${n * 90}deg`}
				/>
			);
		})}
	</>
);

/**
 * Un exemple d'invitation en vidéo, dessiné par le navigateur : net à toutes les tailles et presque sans poids.
 * public/js/film.js le joue comme une vidéo. Pour montrer un vrai film à la place, remplacez .scene par une balise <video>.
 */
export function Film({ origine }: { origine: string }) {
	const e = montrer(EXEMPLES[MODELE]),
		[elle, lui] = e.titre.split(" & "),
		[annee, , jour] = e.date.split("-"),
		nomMois = new Date(`${e.date}T12:00Z`).toLocaleDateString("fr", {
			month: "long",
			timeZone: "UTC",
		});
	return (
		<>
			<div class="film">
				<div class="scene" aria-hidden="true">
					<div class="f-plan f-plan-1">
						<div class="f-lumiere" />
						<div class="f-pli">
							<div class="f-dos" />
							<div class="f-fente">
								<div class="f-glisse">
									<Carton />
								</div>
							</div>
							<div class="f-poche" />
							<div class="f-rabat" />
							<div class="f-cachet">
								{elle.slice(0, 1)}&amp;{lui.slice(0, 1)}
							</div>
						</div>
						<p class="f-adresse">
							<small>Une invitation pour</small>
							<span>Tante Rose</span>
						</p>
					</div>
					<div class="f-plan f-plan-2">
						<div class="f-bouquet f-haut" />
						<div class="f-bouquet f-bas" />
						<Petales />
						<p class="f-qui">Avec leurs parents,</p>
						<p class="f-noms">
							<span>{elle}</span> <span>&amp;</span> <span>{lui}</span>
						</p>
						<p class="f-souhait">ont la joie de vous convier à leur mariage</p>
					</div>
					<div class="f-plan f-plan-3">
						<div class="f-lueurs" />
						<p class="f-retenez">Retenez la date</p>
						<div class="f-date">
							<b>{Number(jour)}</b>
							<b>{nomMois}</b>
							<b>{annee}</b>
						</div>
						<p class="f-endroit">
							{e.lieu}, {heureLongue(e.heure)}
						</p>
						<p class="f-gestes">
							<span>Ajouter à l'agenda</span>
							<span>Voir l'itinéraire</span>
						</p>
					</div>
					<div class="f-plan f-plan-4">
						<div class="f-lumiere" />
						<div class="f-telephone">
							<div class="f-ecran">
								<Carton />
								<div class="f-reponse">
									<b>Serez-vous des nôtres ?</b>
									<span class="f-oui">Oui, je viens</span>
									<span class="f-non">Je ne peux pas</span>
								</div>
								<div class="f-merci">
									<b>
										Merci, Tante{"\u00a0"}Rose{"\u00a0"}!
									</b>
									<div class="f-code">{raw(qrCode(origine || "/"))}</div>
									<small>Votre entrée</small>
								</div>
								<i class="f-doigt" />
							</div>
						</div>
						<Confettis />
						<p class="f-fin">
							<span>{e.titre}</span>
							<small>vous attendent</small>
						</p>
					</div>
				</div>
				<div class="voile" />
				<button type="button" class="lecture" aria-label="Lire l'exemple de vidéo d'invitation">
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M7 4.5v15L20 12z" />
					</svg>
				</button>
				<div class="commandes">
					<button type="button" data-film="pause" aria-label="Mettre en pause">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path class="p-pause" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
							<path class="p-lire" d="M8 5v14l11-7z" />
						</svg>
					</button>
					<input
						type="range"
						min="0"
						max="24000"
						step="100"
						value="0"
						aria-label="Avancer dans la vidéo"
					/>
					<output>0:00 / 0:24</output>
					<button type="button" data-film="plein" aria-label="Plein écran">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M4 9V4h5v2H6v3zM15 4h5v5h-2V6h-3zM18 15h2v5h-5v-2h3zM6 15v3h3v2H4v-5z" />
						</svg>
					</button>
				</div>
			</div>
			<ol class="chapitres">
				{CHAPITRES.map(([titre, texte], n) => (
					<li style={`--n:${n}`}>
						<button type="button" data-chapitre={n}>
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
