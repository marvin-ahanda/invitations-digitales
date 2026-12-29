import { ADRESSE } from "../adresse.ts";
import { Fiche, PUBLIQUES } from "../referencement.tsx";
import { env } from "cloudflare:workers";
import { useContext } from "hono/jsx";
import { EXEMPLES } from "../exemples.ts";
import { fcfa } from "../forfaits.ts";
import type { Forfait } from "../forfaits.ts";
import { Ouverture } from "../ouvertures/index.tsx";
import { ContexteInfos } from "../rendu.tsx";
import type { Vente } from "../creations/offres.ts";
import { styleTheme } from "./carte.tsx";
import { Carrousel, Extrait, Extraits } from "./carrousel.tsx";
import { CreationsAccueil } from "./creations.tsx";
import { CommentCaMarche, PourquoiNous } from "./fetes.tsx";
import { ImageExemple } from "./exemple.tsx";
import { Film } from "./film.tsx";
import { TarifsAccueil } from "./forfait.tsx";
import { BoutonMenu, BoutonMode, Charte, Html, Marque, Message } from "./page.tsx";

const TITRE = "Une invitation qu'on a envie d'ouvrir";
const RESUME =
	"Choisissez votre photo, écrivez quelques mots, envoyez sur WhatsApp. Chaque invité ouvre son carton et vous répond en un geste.";

/** Garde le signe avec son mot : jamais un « ? » seul en début de ligne. */
const lier = (texte: string) => texte.replaceAll(/ (?=[?!:;»])|(?<=«) /g, "\u00a0");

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

/** Les fêtes proposées d'emblée : type d'événement, nom, et les deux vignettes qui l'illustrent. */
const FETES = [
	["mariage", "Mariage", "esther-et-ludovic", "mariage-titilayo"],
	["anniversaire", "Anniversaire", "ornella", "ryan"],
	["dot", "Dot", "dot", "mariage-chisom"],
	["bapteme", "Baptême", "naissance-stephen", "eden"],
	["naissance", "Naissance", "naissance-comfort", "naissance-mashud"],
	["diplome", "Diplôme", "diplome-grace", "diplome-princilia"],
	["soiree", "Soirée, gala", "gala-noir", "fete-afro"],
	["hommage", "Hommage", "hommage", "culte-demain"],
] as const;

/** Textes d'exemple, signalés comme tels sur la page. À remplacer par de vrais avis : [prénom, ville, fête, exemple, avis]. */
const TEMOIGNAGES = [
	[
		"Sandrine",
		"Douala",
		"Mariage",
		"esther-et-ludovic",
		"Ma belle-mère a touché la porte et a poussé un cri en nous voyant apparaître. Elle l'a ensuite montrée à tout le quartier.",
	],
	[
		"Collins",
		"Bamenda",
		"Dot",
		"dot",
		"Le rideau rouge s'est ouvert, et les deux familles en ont parlé avant même la cérémonie. Chacun avait son invitation, à son nom.",
	],
	[
		"Estelle",
		"Yaoundé",
		"Premier anniversaire",
		"eden",
		"J'ai collé ma liste depuis Excel. Les messages WhatsApp étaient déjà écrits, il ne me restait qu'à les envoyer.",
	],
	[
		"Arnaud",
		"Kribi",
		"Anniversaire",
		"ryan",
		"Je savais qui venait et combien de personnes prévoir. Pour le traiteur, ça change tout.",
	],
	[
		"Mireille",
		"Bafoussam",
		"Hommage",
		"hommage",
		"Pour papa, nous voulions quelque chose de digne. Le carton est resté sobre, et la famille à l'étranger a pu répondre aussi.",
	],
	[
		"Aïssatou",
		"Garoua",
		"Trente ans",
		"ornella",
		"À l'entrée, on scannait le QR code et la table s'affichait. Pas de file, pas de liste froissée.",
	],
] as const;

export const QUESTIONS = [
	[
		`C'est quoi, ${env.NOM_SITE} ?`,
		`${env.NOM_SITE} crée des invitations digitales qui s'ouvrent comme de vraies : une enveloppe, une double porte, un cadeau à déballer. Vous choisissez votre photo, vous écrivez vos mots, vous envoyez sur WhatsApp, et vous suivez les réponses de vos invités au même endroit.`,
	],
	[
		"Quand est-ce que je paie ?",
		"Au moment d'envoyer, pas avant. Vous créez votre carton, avec votre photo et votre galerie, et vous le regardez en entier comme le verront vos invités. S'il vous plaît, vous prenez le forfait qui correspond à leur nombre. Vous payez une seule fois par événement, sans abonnement. Les prix sont juste au-dessus, dans la section Tarifs.",
	],
	[
		"Comment créer mon carton ?",
		"Touchez « Créer mon carton ». Choisissez votre photo, puis écrivez le nom, la date, le lieu et le programme. L'aperçu suit chaque mot, et vous faites tout vous-même, sur votre téléphone.",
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
		"Oui, et c'est elle qu'on voit en premier. Choisissez-la dans votre téléphone : le site détache la personne du fond, place son nom et accorde les couleurs. Rien à envoyer, rien à attendre. C'est compris dans tous les forfaits, comme la galerie de quatre photos.",
	],
	[
		"Comment savoir qui vient ?",
		"Chaque carton se termine par la même question : serez-vous des nôtres ? Vos invités répondent oui ou non, disent combien ils seront et vous laissent un message. Vous êtes prévenu à chaque réponse.",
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
		"Oui. Changez l'heure, le lieu ou la photo quand vous voulez : les liens déjà envoyés montrent aussitôt la nouvelle version.",
	],
	[
		"Puis-je commander une chanson ou une vidéo sans carton ?",
		"Oui. La musique personnalisée et l'invitation vidéo se commandent seules, ou ensemble avec le Pack Immersion. Vous décrivez votre projet, vous recevez un devis, et vous payez seulement s'il vous convient. Votre création arrive sur votre WhatsApp.",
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

export function Accueil({
	origine,
	grille,
	vente,
}: {
	origine: string;
	grille: Array<Forfait>;
	vente: Vente;
}) {
	const { utilisateur, auxiliaire } = useContext(ContexteInfos),
		connecte = !!utilisateur || auxiliaire,
		tarifs = grille.length ? "#tarifs" : "/tarifs";
	/** Sans compte aussi : il ne se demande qu'à la fin, pour voir le carton. */
	const creer = "/evenements/nouveau",
		pour = (type: string) => `${creer}?type=${type}`;
	return (
		<Html
			titre={`${PUBLIQUES["/"].titre} | ${env.NOM_SITE}`}
			tete={
				<>
					<meta name="description" content={PUBLIQUES["/"].resume} />
					<link rel="canonical" href={`${ADRESSE}/`} />
					<meta property="og:site_name" content={env.NOM_SITE} />
					<meta property="og:title" content={TITRE} />
					<meta property="og:description" content={RESUME} />
					<meta property="og:image" content={`${origine}/partage.jpg`} />
					<meta property="og:type" content="website" />
					<Fiche grille={grille} questions={QUESTIONS} />
					<Charte />
					<link rel="stylesheet" href="/ouvertures.css" />
					<link rel="stylesheet" href="/film.css" />
					<link rel="stylesheet" href="/creations.css" />
					<link rel="stylesheet" href="/fetes.css" />
					<link rel="stylesheet" href="/accueil.css" />
					<script src="/js/accueil.js" type="module" />
				</>
			}
		>
			<header class="entete">
				<Marque />
				<nav class="rubriques" aria-label="Rubriques">
					<a href="#exemples">Exemples</a>
					<a href="#creations">Musique et vidéo</a>
					<a href="#temoignages">Témoignages</a>
					<a href={tarifs}>Tarifs</a>
					<a href="#questions">Questions</a>
				</nav>
				<div class="actions">
					<BoutonMode />
					<a class="touche discrete" href="#exemples">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M4 5h7v14H4zM14.5 5H20v6h-5.5zM14.5 14H20v5h-5.5z" />
						</svg>
						<span>Voir des exemples</span>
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
							<a href="#exemples">Exemples de cartons</a>
							<a href="#etapes">Comment ça marche</a>
							<a href="#creations">Musique et vidéo personnalisées</a>
							<a href="#pourquoi">Pourquoi nous choisir</a>
							<a href="#temoignages">Témoignages</a>
							<a href={tarifs}>Tarifs</a>
							<a href="#questions">Questions fréquentes</a>
							{!!utilisateur?.admin && <a href="/admin">Administration</a>}
							{utilisateur && <a href="/mes-creations">Mes créations</a>}
							{!!utilisateur?.a_forfait && <a href="/code-promo">Code promo</a>}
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
						<small>Vous payez seulement pour l’envoyer</small>
					</a>
					<nav class="fetes" aria-label="Commencer par votre événement">
						{FETES.map(([type, nom, ...vignettes]) => (
							<a href={pour(type)}>
								<span aria-hidden="true">
									{vignettes.map((x) => (
										<Extrait cle={`mini-${x}`} />
									))}
								</span>
								{nom}
							</a>
						))}
						<a href={creer}>Une autre fête</a>
					</nav>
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

				<section class="rayon" id="exemples">
					<h2>Exemples de cartons</h2>
					<p>
						Une photo, quelques mots&nbsp;: voilà ce que vous pouvez créer. Touchez un carton pour
						l'ouvrir comme un invité.
					</p>
					<ul class="cartons">
						{Object.entries(EXEMPLES).map(([cle, { fete, e }]) => (
							<li>
								<div class="vitrine" inert>
									<div class="carte" style={styleTheme(e)}>
										<ImageExemple cle={cle} />
									</div>
									<template>
										<Ouverture e={e} invite={null} marque={`-${e.ouverture}`} mini />
									</template>
								</div>
								<p>
									<b>{e.titre}</b>
									{fete}
								</p>
								<a href={`/exemples/${cle}`} aria-label={`Ouvrir le carton ${e.titre}, ${fete}`}>
									<span class="touche discrete">Ouvrir</span>
								</a>
							</li>
						))}
					</ul>
					<div class="avec-photo">
						<div class="avant-apres" aria-hidden="true">
							<figure>
								<ImageExemple cle="photo" />
								<figcaption>Votre photo</figcaption>
							</figure>
							<figure class="apres">
								<ImageExemple cle="esther-et-ludovic" />
								<figcaption>Votre carton</figcaption>
							</figure>
						</div>
						<div>
							<h3>Il part de votre photo</h3>
							<p>
								Choisissez-la dans votre téléphone. Le site détache la personne du fond, place son
								nom et accorde les couleurs. Vous voyez le résultat tout de suite, et vous changez
								ce que vous voulez.
							</p>
							<p>
								Votre photo est comprise dans tous les forfaits.{" "}
								<a href={tarifs}>Voir les tarifs</a>
							</p>
							<a class="touche vive" href={creer}>
								Créer mon carton
							</a>
						</div>
					</div>
					<div class="video" id="video">
						<h2>L’invitation en vidéo</h2>
						<p>
							Le «&nbsp;save the date&nbsp;» de Mathieu et Julie, en 45 secondes. Votre vidéo et vos
							photos deviennent un film, avec vos noms, la date et le programme en musique.
						</p>
						<Film />
						<p class="suite-film">
							Prénoms, date et lieux d'exemple. Le vôtre est créé à la main, à partir de{" "}
							{fcfa(vente.video.prix)}. <a href="/creations/video">Découvrir la prestation</a>
						</p>
					</div>
				</section>

				<section class="rayon" id="etapes">
					<h2>Comment ça marche</h2>
					<p>Quatre étapes, sur votre téléphone. Vous payez seulement à la dernière.</p>
					<CommentCaMarche />
				</section>

				<CreationsAccueil vente={vente} />

				<section class="rayon" id="pourquoi">
					<h2>Pourquoi nous choisir</h2>
					<p>Ce que vous trouverez ici, et que vos invités remarqueront.</p>
					<PourquoiNous />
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
									<ImageExemple cle={cle} />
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

				{!!grille.length && <TarifsAccueil grille={grille} />}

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
								{FETES.slice(n * 4, n * 4 + 4).map(([type, nom]) => (
									<li>
										<a href={`/invitations/${type}`}>{nom}</a>
									</li>
								))}
							</ul>
						</nav>
					))}
					<nav aria-labelledby="pied-decouvrir">
						<h2 id="pied-decouvrir">Découvrir</h2>
						<ul>
							<li>
								<a href="/invitations">Toutes les invitations</a>
							</li>
							<li>
								<a href="#exemples">Exemples</a>
							</li>
							<li>
								<a href="#etapes">Comment ça marche</a>
							</li>
							<li>
								<a href="#pourquoi">Pourquoi nous choisir</a>
							</li>
							<li>
								<a href="/creations/musique">Musique personnalisée</a>
							</li>
							<li>
								<a href="/creations/video">Invitation vidéo</a>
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
					<span>
						<a href="/confidentialite">Confidentialité</a> ·{" "}
						<a href="/conditions">Conditions d'utilisation</a>
					</span>
					<span>Les noms et les lieux des exemples sont imaginaires.</span>
				</p>
				<div class="geant" aria-hidden="true">
					{env.NOM_SITE}
				</div>
			</footer>
		</Html>
	);
}
