import { env } from "cloudflare:workers";
import { useContext } from "hono/jsx";
import { EXEMPLES, montrer } from "../exemples.ts";
import type { Forfait } from "../forfaits.ts";
import { COULEURS, MAX_COULEURS } from "../modele.ts";
import { CLES, lireOuverture, Ouverture } from "../ouvertures/index.tsx";
import { ContexteInfos } from "../rendu.tsx";
import { MODELES, nomModele } from "../themes.ts";
import { styleTheme } from "./carte.tsx";
import { Carrousel, Extrait, Extraits } from "./carrousel.tsx";
import { Film } from "./film.tsx";
import { TarifsAccueil } from "./forfait.tsx";
import { BoutonMenu, BoutonMode, Charte, Html, Marque, Message } from "./page.tsx";
import { ImageModele } from "./photo.tsx";

const TITRE = "Une invitation qu'on a envie d'ouvrir";
const RESUME =
	"Choisissez un modèle et son ouverture, écrivez vos noms, envoyez sur WhatsApp. Chaque invité reçoit son carton et vous répond en un geste.";

/** Sépare les milliers, sans coupure de ligne. */
const milliers = (n: number) => String(n).replaceAll(/\B(?=(\d{3})+$)/g, "\u00a0");
/** Garde le signe avec son mot : jamais un « ? » seul en début de ligne. */
const lier = (texte: string) => texte.replaceAll(/ (?=[?!:;»])|(?<=«) /g, "\u00a0");
/** Tous les cartons qu'on peut composer : un modèle, une ouverture, et jusqu'à quatre couleurs de thème. */
const COMBINAISONS = (() => {
	const n = Object.keys(COULEURS).length;
	let palettes = 1,
		tirages = 1;
	for (let k = 1; k <= MAX_COULEURS; k++) {
		tirages = (tirages * (n - k + 1)) / k;
		palettes += tirages;
	}
	return MODELES.length * CLES.length * palettes;
})();

/** Les fêtes, écrites comme des enseignes : police et corps relatif. */
const ENSEIGNES = [
	["Mariage", "great-vibes", 1.7],
	["DOT", "bowlby-one", 1],
	["Baptême", "marcellus", 1.25],
	["GALA", "cinzel", 1.2],
	["Anniversaire", "shrikhand", 1.15],
	["Fiançailles", "pinyon-script", 1.7],
	["Naissance", "yeseva-one", 1.15],
	["Conférence", "lexend", 1],
	["Noces d'or", "great-vibes", 1.6],
	["Hommage", "marcellus", 1.2],
	["Diplôme", "cinzel", 1.1],
] as const;

/** Textes d'exemple, signalés comme tels sur la page. À remplacer par de vrais avis : [prénom, ville, fête, modèle, avis]. */
const TEMOIGNAGES = [
	[
		"Sandrine",
		"Douala",
		"Mariage",
		"ocre",
		"Ma belle-mère a touché la porte et a poussé un cri en nous voyant apparaître. Elle l'a ensuite montrée à tout le quartier.",
	],
	[
		"Collins",
		"Bamenda",
		"Dot",
		"drape",
		"Le rideau rouge s'est ouvert, et les deux familles en ont parlé avant même la cérémonie. Chacun avait son invitation, à son nom.",
	],
	[
		"Estelle",
		"Yaoundé",
		"Baptême",
		"ciel",
		"J'ai collé ma liste depuis Excel. Les messages WhatsApp étaient déjà écrits, il ne me restait qu'à les envoyer.",
	],
	[
		"Arnaud",
		"Kribi",
		"Anniversaire",
		"boss",
		"Je savais qui venait et combien de personnes prévoir. Pour le traiteur, ça change tout.",
	],
	[
		"Mireille",
		"Bafoussam",
		"Hommage",
		"adieu",
		"Pour papa, nous voulions quelque chose de digne. Le carton est resté sobre, et la famille à l'étranger a pu répondre aussi.",
	],
	[
		"Aïssatou",
		"Garoua",
		"Diplôme",
		"toque",
		"À l'entrée, on scannait le QR code et la table s'affichait. Pas de file, pas de liste froissée.",
	],
] as const;

const QUESTIONS = [
	[
		`C'est quoi, ${env.NOM_SITE} ?`,
		`${env.NOM_SITE} crée des invitations digitales qui s'ouvrent comme de vraies : une enveloppe, une double porte, un cadeau à déballer. Vous composez le carton, vous l'envoyez sur WhatsApp, et vous suivez les réponses de vos invités au même endroit.`,
	],
	[
		"Est-ce gratuit ?",
		"Oui, pour un petit comité : le forfait Découverte est gratuit, avec tous les modèles et toutes les ouvertures. Au-delà, vous payez une seule fois par événement, selon le nombre d'invités, sans abonnement. Les prix sont juste au-dessus, dans la section Tarifs.",
	],
	[
		"Comment créer mon carton ?",
		"Touchez « Créer mon carton », ou « Recréer » sous un modèle qui vous plaît. Le modèle est déjà prêt : mettez vos noms, la date, le lieu et votre programme. L'aperçu suit chaque mot.",
	],
	[
		"Comment mes invités le reçoivent-ils ?",
		"Par WhatsApp. Chaque invité a son propre lien, et le message est déjà écrit : vous touchez son nom, vous envoyez. Vous pouvez coller toute votre liste depuis Excel.",
	],
	[
		"Mes invités doivent-ils installer une application ?",
		"Non. Le lien s'ouvre dans leur téléphone, comme une page web. Ils ouvrent l'invitation du doigt, découvrent le carton et répondent, sans créer de compte.",
	],
	[
		"Puis-je mettre ma photo sur le carton ?",
		"Oui, sur les onze modèles de l'accueil. Le montage est compris dans les forfaits payants : vous nous envoyez votre photo sur WhatsApp, nous la posons sur votre carton, et chaque invité la découvre. Rien n'est à déposer sur le site. Sans photo, le carton s'envoie tel quel, gratuitement.",
	],
	[
		"Comment savoir qui vient ?",
		"Vous voyez qui a ouvert son invitation, qui vient, qui ne vient pas, et combien de personnes prévoir. Les réponses reçues de vive voix s'ajoutent en un geste.",
	],
	[
		"Peut-on gérer le carton à plusieurs ?",
		"Oui. Ajoutez des auxiliaires depuis la page de votre carton : un témoin, une sœur, un ami. Chacun reçoit son lien personnel sur WhatsApp et gère tout avec vous, sans créer de compte. Vous voyez qui a fait quoi.",
	],
	[
		"À quoi sert le QR code ?",
		"Il s'affiche sur le téléphone de l'invité qui a dit oui. À l'entrée, vous le scannez : son nom, sa table et ses places apparaissent.",
	],
	[
		"Puis-je modifier le carton après l'envoi ?",
		"Oui. Changez l'heure, le lieu ou le modèle quand vous voulez : les liens déjà envoyés montrent aussitôt la nouvelle version.",
	],
	[
		"Et pour un hommage ou des obsèques ?",
		"Le carton devient sobre : pas de confettis, pas de compte à rebours, et des mots choisis pour ces moments-là.",
	],
	[
		"Mon événement n'est pas dans la liste, que faire ?",
		"Choisissez « Autre » et donnez-lui son nom : première communion, départ à la retraite, kermesse… Votre invitation le reprend partout.",
	],
] as const;

const Fleche = () => (
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d="M5 12h13M12.5 6l6 6-6 6" />
	</svg>
);

export function Accueil({ origine, grille }: { origine: string; grille: Array<Forfait> }) {
	const { utilisateur, auxiliaire } = useContext(ContexteInfos),
		connecte = !!utilisateur || auxiliaire,
		tarifs = grille.length ? "#tarifs" : "/tarifs";
	/** Sans compte, on en crée un d'abord : la suite est gardée. */
	const vers = (chemin: string) =>
		utilisateur ? chemin : `/compte/inscription?suite=${encodeURIComponent(chemin)}`;
	const creer = vers("/evenements/nouveau"),
		recreer = (cle: string) => vers(`/evenements/nouveau?comme=${cle}`);
	const modeles = Object.entries(EXEMPLES),
		fetes = modeles.filter(([, m]) => m.fete);
	return (
		<Html
			titre={`Invitations digitales | ${env.NOM_SITE}`}
			tete={
				<>
					<meta name="description" content={RESUME} />
					<meta property="og:title" content={TITRE} />
					<meta property="og:description" content={RESUME} />
					<meta property="og:image" content={`${origine}/partage.jpg`} />
					<meta property="og:type" content="website" />
					<Charte />
					<link rel="stylesheet" href="/ouvertures.css" />
					<link rel="stylesheet" href="/accueil.css" />
					<script src="/js/accueil.js" type="module" />
				</>
			}
		>
			<header class="entete">
				<Marque />
				<nav class="rubriques" aria-label="Rubriques">
					<a href="#modeles">Modèles</a>
					<a href="#video">Vidéo</a>
					<a href="#temoignages">Témoignages</a>
					<a href={tarifs}>Tarifs</a>
					<a href="#questions">Questions</a>
				</nav>
				<div class="actions">
					<BoutonMode />
					<a class="touche discrete" href="#modeles">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M4 5h7v14H4zM14.5 5H20v6h-5.5zM14.5 14H20v5h-5.5z" />
						</svg>
						<span>Voir les modèles</span>
					</a>
					{connecte ? (
						<a class="touche vive" href="/evenements">
							Mes cartons
						</a>
					) : (
						<a class="touche vive" href="/compte/connexion">
							Se connecter
						</a>
					)}
					<details class={connecte ? "menu" : "menu visiteur"}>
						<BoutonMenu />
						<div>
							<a href="#modeles">Modèles à recréer</a>
							<a href="#video">Exemple en vidéo</a>
							<a href="#temoignages">Témoignages</a>
							<a href={tarifs}>Tarifs</a>
							<a href="#questions">Questions fréquentes</a>
							{!!utilisateur?.admin && <a href="/admin">Administration</a>}
							{connecte ? (
								<form method="post" action="/compte/deconnexion">
									<button>Se déconnecter</button>
								</form>
							) : (
								<a href="/compte/inscription">Créer un compte</a>
							)}
						</div>
					</details>
				</div>
			</header>
			<main>
				<Message />
				<section class="heros">
					<Carrousel />
					<h1>
						<span>Une invitation</span> <span>qu’on a envie d’ouvrir</span>
					</h1>
					<a class="appel" href={creer}>
						<Extraits />
						<span class="bouton-appel">
							Créer mon carton <Fleche />
						</span>
						<small>Gratuit pour commencer, sans application à installer</small>
					</a>
					<nav class="fetes" aria-label="Commencer par votre événement">
						{fetes.map(([cle, { fete }], n) => (
							<a href={recreer(cle)}>
								<span aria-hidden="true">
									<Extrait cle={cle} />
									<Extrait cle={modeles[(n + 4) % modeles.length][0]} />
								</span>
								{fete}
							</a>
						))}
						<a href={creer}>Une autre fête</a>
					</nav>
					<dl class="chiffres">
						<div>
							<dt>cartons différents à composer</dt>
							<dd data-compte={COMBINAISONS}>{milliers(COMBINAISONS)}</dd>
						</div>
						<div>
							<dt>pour créer le premier</dt>
							<dd>0&nbsp;F</dd>
						</div>
					</dl>
					<div class="noms">
						<p>Pour toutes vos fêtes</p>
						<div class="enseignes" aria-hidden="true">
							{[0, 1].map(() => (
								<p>
									{ENSEIGNES.map(([nom, police, corps]) => (
										<span style={`font-family:'${police}';font-size:${corps}em`}>{nom}</span>
									))}
								</p>
							))}
						</div>
					</div>
				</section>

				<section class="rayon" id="modeles">
					<h2>Modèles à recréer</h2>
					<p>
						Onze cartons complets, onze façons de les ouvrir. Touchez un carton pour revoir son
						ouverture. Il vous plaît&nbsp;? <a href={creer}>Faites-en le vôtre</a>
					</p>
					<div class="galerie">
						<ul class="cartons">
							{modeles.map(([cle, m]) => {
								const e = montrer(m);
								return (
									<li>
										<div class="vitrine" inert>
											<div class="carte" style={styleTheme(e.modele)}>
												<ImageModele cle={cle} />
											</div>
											<template>
												<Ouverture e={e} invite={null} marque={`-${e.ouverture}`} mini />
											</template>
										</div>
										<button
											type="button"
											class="rejouer"
											aria-label={`Rejouer l'ouverture : ${lireOuverture(e.ouverture).nom}`}
										/>
										<a
											class="recreer"
											href={recreer(cle)}
											aria-label={`Recréer le modèle ${nomModele(e.modele)}`}
										>
											Recréer
										</a>
									</li>
								);
							})}
							<li class="autre-fete">
								<a href={creer}>
									Une autre fête&nbsp;?
									<b>Choisir un décor libre</b>
								</a>
							</li>
						</ul>
						<div class="avec-photo">
							<div class="avant-apres" aria-hidden="true">
								<figure>
									<ImageModele cle="ocre-silhouette" />
									<figcaption>Vos noms</figcaption>
								</figure>
								<figure class="apres">
									<ImageModele cle="ocre" />
									<figcaption>Votre photo</figcaption>
								</figure>
							</div>
							<div>
								<h3>Et avec votre photo&nbsp;?</h3>
								<p>
									Mettez vos noms, la date et le lieu, puis envoyez-nous votre photo sur WhatsApp.
									Nous la posons à sa place, et vos invités vous découvrent en ouvrant le carton.
								</p>
								<p>
									Le montage est compris dans tous les forfaits payants.{" "}
									<a href={tarifs}>Voir les tarifs</a>
								</p>
								<a class="touche vive" href={creer}>
									Choisir un modèle
								</a>
							</div>
						</div>
					</div>
					<div class="video" id="video">
						<h2>L’invitation en vidéo</h2>
						<p>Ce que vivent vos invités, en 24 secondes</p>
						<Film origine={origine} />
					</div>
				</section>

				<section class="rayon" id="temoignages">
					<h2>Témoignages</h2>
					<p>
						Six fêtes, six façons d'inviter. Textes d'exemple, en attendant les avis de nos premiers
						clients.
					</p>
					<ul class="avis">
						{TEMOIGNAGES.map(([prenom, ville, fete, cle, texte]) => (
							<li>
								<figure>
									<ImageModele cle={cle} />
									<p>
										<b>{fete}</b>
										<small>Exemple</small>
									</p>
									<blockquote>{lier(texte)}</blockquote>
									<figcaption>
										<span aria-hidden="true">{prenom.slice(0, 1)}</span>
										<b>{prenom}</b> {ville}
									</figcaption>
								</figure>
							</li>
						))}
					</ul>
				</section>

				{!!grille.length && <TarifsAccueil grille={grille} connecte={!!utilisateur} />}

				<section class="rayon" id="questions">
					<h2>Questions fréquentes</h2>
					<div class="questions">
						{QUESTIONS.map(([question, reponse], n) => (
							<details name="questions" open={!n}>
								<summary>{lier(question)}</summary>
								<p>{lier(reponse)}</p>
							</details>
						))}
					</div>
				</section>

				<section class="finale">
					<Extraits />
					<h2>
						<span>Votre prochaine fête</span> <span>commence ici.</span>
					</h2>
					<a class="bouton-appel" href={creer}>
						Créer mon carton <Fleche />
					</a>
				</section>
			</main>
			<footer class="pied">
				<div class="colonnes">
					<div>
						<Marque />
						<p>Des invitations digitales qu'on a envie d'ouvrir.</p>
					</div>
					{(["Célébrer", "Partager"] as const).map((titre, n) => (
						<nav aria-labelledby={`pied-${n}`}>
							<h2 id={`pied-${n}`}>{titre}</h2>
							<ul>
								{fetes.slice(n * 5, n * 5 + 5).map(([cle, { fete }]) => (
									<li>
										<a href={recreer(cle)}>{fete}</a>
									</li>
								))}
							</ul>
						</nav>
					))}
					<nav aria-labelledby="pied-decouvrir">
						<h2 id="pied-decouvrir">Découvrir</h2>
						<ul>
							<li>
								<a href="#modeles">Modèles</a>
							</li>
							<li>
								<a href="#video">Vidéo</a>
							</li>
							<li>
								<a href="#temoignages">Témoignages</a>
							</li>
							<li>
								<a href={tarifs}>Tarifs</a>
							</li>
							<li>
								<a href="#questions">Questions</a>
							</li>
						</ul>
					</nav>
					<nav aria-labelledby="pied-compte">
						<h2 id="pied-compte">Votre compte</h2>
						<ul>
							{utilisateur ? (
								<li>
									<a href="/evenements">Mes cartons</a>
								</li>
							) : (
								<>
									<li>
										<a href="/compte/inscription">Créer un compte</a>
									</li>
									<li>
										<a href="/compte/connexion">Se connecter</a>
									</li>
								</>
							)}
						</ul>
					</nav>
				</div>
				<p>
					<span>
						© {new Date().getUTCFullYear()} {env.NOM_SITE}
					</span>
					<span>Les noms et les lieux des modèles sont imaginaires.</span>
				</p>
				<div class="geant" aria-hidden="true">
					{env.NOM_SITE}
				</div>
			</footer>
		</Html>
	);
}
