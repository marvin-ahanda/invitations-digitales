/** La page de l'invité : le carton, puis toutes ses rubriques, et sa réponse à la fin. */
import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import {
	aCouverture,
	couleursTheme,
	dateLongue,
	debut,
	heureLongue,
	JOURS,
	MOIS,
	programme,
	sobre,
	titreComplet,
	ton,
} from "../modele.ts";
import type { Evenement, Invite } from "../modele.ts";
import { Ouverture, styleOuverture } from "../ouvertures/index.tsx";
import type { Erreurs } from "../saisie.ts";
import { stylePolice } from "../polices.ts";
import type { Temoignage } from "../style.ts";
import { AMBIANCES, LIBRES, lireStyle, titreRubrique } from "../style.ts";
import { clePremiere, phraseDessous } from "../themes.ts";
import { Carte, styleTheme } from "./carte.tsx";
import { Decouverte } from "./decouverte.tsx";
import type { ADecouvrir } from "./decouverte.tsx";
import { Album, PhotoSeule } from "./galerie.tsx";
import { Html } from "./page.tsx";
import { Plan } from "./plan.tsx";
import type { LivreInvite } from "../livre.tsx";
import { Livre } from "./livre.tsx";
import { Reponse } from "./reponse.tsx";

/** Seize formes qui tombent, chacune à son rythme. Leur place vient de leur rang : la page est la même à chaque visite. */
const Ambiance = ({ cle }: { cle: string }) => (
	<div class={`ambiance a-${cle}`} aria-hidden="true">
		{Array.from({ length: 16 }, (_, n) => (
			<svg
				viewBox="0 0 24 24"
				style={`left:${(n * 61 + 7) % 100}%;width:${12 + ((n * 7) % 11)}px;animation-duration:${11 + ((n * 5) % 9)}s,${3 + (n % 4)}s;animation-delay:-${(n * 47) % 19}s,-${n % 5}s`}
			>
				<path d={AMBIANCES[cle].trace} />
			</svg>
		))}
	</div>
);

/** La date en grand : le jour, son numéro, l'heure. */
const Quand = ({ e, police }: { e: Evenement; police: (info: string) => string | undefined }) => {
	const d = new Date(`${e.date}T12:00Z`),
		n = d.getUTCDate();
	return (
		<time class="grande-date" datetime={`${e.date}T${e.heure}`} style={police("date")}>
			<span>{JOURS[d.getUTCDay()]} </span>
			<b style={police("date")}>
				{n}
				{n === 1 && <sup>er</sup>}
			</b>
			<i>
				{" "}
				{MOIS[d.getUTCMonth()]} {d.getUTCFullYear()}{" "}
			</i>
			<span style={police("heure")}>{heureLongue(e.heure)}</span>
		</time>
	);
};

/** Ce que disent les proches, chacun signé de sa main, avec son lien. */
const Temoignages = ({
	liste,
	titre,
	police,
}: {
	liste: Array<Temoignage>;
	titre: Child;
	police: string | undefined;
}) => (
	<section class="temoignages" data-rubrique="temoignages">
		{titre}
		{liste.map((t) => (
			<figure>
				<blockquote style={police}>{t.texte}</blockquote>
				<figcaption>
					<b>{t.nom}</b>
					{t.lien && <span>{t.lien}</span>}
				</figcaption>
			</figure>
		))}
	</section>
);

export function Carton({
	e,
	invite: i,
	origine,
	retour,
	ouvert,
	direct,
	demo = false,
	muet = false,
	essai = false,
	album = [],
	decouverte,
	livre = null,
	erreurs = {},
	valeurs = {},
}: {
	e: Evenement;
	invite: Invite | null;
	origine: string;
	/** Page de gestion de ce carton, proposée sur un brouillon à qui peut le voir. */
	retour: string;
	/** Les réponses sont encore acceptées. */
	ouvert: boolean;
	/** Sans l'ouverture : le carton est déjà déplié. */
	direct: boolean;
	/** Un exemple montré depuis l'accueil : rien ne s'enregistre. */
	demo?: boolean;
	/** Un aperçu : la réponse se voit et s'essaie, rien ne s'enregistre. */
	muet?: boolean;
	/** L'aperçu de qui prépare ce carton : sa photo s'y voit même avant le paiement. */
	essai?: boolean;
	/** Adresses des photos de la galerie, quand les invités la voient. */
	album?: Array<string>;
	/** Son auteur le découvre, avant de se connecter ou de choisir un forfait. */
	decouverte?: ADecouvrir;
	/** Le livre d'or, une fois la fête passée. */
	livre?: LivreInvite | null;
	erreurs?: Erreurs;
	valeurs?: Record<string, string>;
}) {
	const etapes = programme(e),
		fini = !!decouverte && "fini" in decouverte && decouverte.fini,
		couleurs = couleursTheme(e),
		quand = debut(e);
	const hommage = ton(e) === "hommage",
		calme = sobre(e);
	const s = lireStyle(e),
		visibles = s.ordre.filter((k) => !s.caches.includes(k)),
		police = (info: string) => stylePolice(s.polices, info),
		titre = (k: string) => s.titres[k] ?? titreRubrique(e, k),
		entete = (k: string) => <h2 style={police("rubriques")}>{titre(k)}</h2>;
	const resume = `${dateLongue(e.date)}, ${heureLongue(e.heure)}. ${e.lieu}.`;
	const rubriques: Record<string, Child> = {
		invitation: phraseDessous(e.modele) && (e.surtitre || e.phrase) && (
			<section class="invitation" data-rubrique="invitation">
				{e.surtitre && (
					<p class="qui" style={police("qui")}>
						{e.surtitre}
					</p>
				)}
				{e.phrase && <p style={police("phrase")}>{e.phrase}</p>}
				<p class="noms" style={police("nom")}>
					{e.titre}
				</p>
			</section>
		),
		date: (
			<section class="jour" data-rubrique="date">
				<Quand e={e} police={police} />
				{!demo && !!e.code && (
					<div class="boutons">
						<a href={`/i/${e.code}/agenda.ics`}>Ajouter à mon agenda</a>
						<button type="button" data-telecharger>
							Garder l'image
						</button>
					</div>
				)}
			</section>
		),
		compte: quand > Date.now() && !hommage && (
			<div class="compte" id="compte" data-rubrique="compte" data-debut={String(quand)} hidden>
				{[
					["j", "jours"],
					["h", "heures"],
					["m", "minutes"],
				].map(([k, n]) => (
					<p>
						<strong data-u={k} /> {n}
					</p>
				))}
			</div>
		),
		mot: e.mot && (
			<p class="mot" data-rubrique="mot" style={police("mot")}>
				{e.mot}
			</p>
		),
		temoignages: hommage && s.temoignages.length > 0 && (
			<Temoignages
				liste={s.temoignages}
				titre={entete("temoignages")}
				police={police("temoignages")}
			/>
		),
		programme: etapes.length > 0 && (
			<section data-rubrique="programme">
				{entete("programme")}
				<ol class="programme">
					{etapes.map((x) => (
						<li>
							<time>{heureLongue(x.heure)}</time>
							<p style={police("programme")}>
								{x.titre}
								{x.lieu && <small>{x.lieu}</small>}
							</p>
						</li>
					))}
				</ol>
			</section>
		),
		theme: (e.tenue || couleurs.length > 0) && (
			<section class="infos" data-rubrique="theme">
				{entete("theme")}
				{e.tenue && (
					<p class="fort" style={police("tenue")}>
						{e.tenue}
					</p>
				)}
				{couleurs.length > 0 && (
					<ul class="tons">
						{couleurs.map((x) => (
							<li>
								<span style={`background:${x.teinte}`} />
								{x.nom}
							</li>
						))}
					</ul>
				)}
				<p>
					{calme
						? "Si vous le pouvez, habillez-vous dans cet esprit."
						: "Habillez-vous dans l'esprit du thème, à votre façon."}
				</p>
			</section>
		),
		rendezvous: (
			<section class="infos lieu" data-rubrique="rendezvous">
				{entete("rendezvous")}
				<p class="fort" style={police("lieu")}>
					{e.lieu}
				</p>
				{e.adresse && <p style={police("lieu")}>{e.adresse}</p>}
				<Plan e={e} />
			</section>
		),
		galerie: album.length > 0 && s.disposition !== "reparties" && (
			<Album e={e} photos={album} s={s} />
		),
		contact: e.contact && (
			<section class="infos" data-rubrique="contact">
				{entete("contact")}
				<p style={police("contact")}>{e.contact}</p>
			</section>
		),
		reponse: (
			<Reponse
				e={e}
				invite={i}
				origine={origine}
				titre={titre("reponse")}
				sobre={calme}
				hommage={hommage}
				ouvert={ouvert}
				annonce={!livre}
				essai={
					demo
						? "Sur un vrai carton, votre réponse arrive aussitôt chez les hôtes."
						: muet || decouverte
							? "Ceci est un aperçu : rien n'est envoyé."
							: ""
				}
				erreurs={erreurs}
				valeurs={valeurs}
			/>
		),
	};
	for (const k of LIBRES) {
		const texte = s.textes[k],
			nom = s.titres[k];
		rubriques[k] = (texte || nom) && (
			<section class="infos libre" data-rubrique={k}>
				{nom && <h2 style={police("rubriques")}>{nom}</h2>}
				{texte && <p>{texte}</p>}
			</section>
		);
	}
	const suite = visibles.map((k) => rubriques[k]).filter(Boolean);
	if (s.disposition === "reparties") {
		// Une photo entre deux rubriques, régulièrement, et jamais après la dernière.
		const pas = suite.length / (album.length + 1);
		for (const [n, photo] of [...album.entries()].toReversed()) {
			void suite.splice(
				Math.max(1, Math.round((n + 1) * pas)),
				0,
				<PhotoSeule adresse={photo} n={n} total={album.length} cadre={s.cadre} />,
			);
		}
	}
	return (
		<Html
			titre={titreComplet(e)}
			corps={{
				class: "public",
				style: styleTheme(e),
			}}
			tete={
				<>
					<link rel="stylesheet" href="/carton.css" />
					{e.style && <link rel="stylesheet" href="/style.css" />}
					{!demo && <meta name="robots" content="noindex" />}
					<meta name="description" content={resume} />
					<meta property="og:title" content={titreComplet(e)} />
					<meta property="og:description" content={resume} />
					<meta
						property="og:image"
						content={
							demo
								? `${origine}/partage.jpg`
								: `${origine}/i/${e.code}/apercu.jpg?v=${e.modifie_le}`
						}
					/>
					<meta property="og:type" content="website" />
					<noscript>
						<style>{".ouverture{display:none}"}</style>
					</noscript>
					{!direct && <style>{raw(styleOuverture(e.ouverture))}</style>}
					{decouverte && (
						<>
							<link rel="stylesheet" href="/decouverte.css" />
							<script src="/js/decouverte.js" type="module" />
							{!e.code && <script src="/js/compte.js" type="module" />}
						</>
					)}
					<script src="/js/carton.js" type="module" />
					{album.length > 0 && <script src="/js/visionneuse.js" type="module" />}
					{s.apparition && s.apparition !== "aucune" && (
						<script src="/js/apparition.js" type="module" />
					)}
				</>
			}
		>
			{!direct && !fini && <Ouverture e={e} invite={i} />}
			{!e.publie && !decouverte && (
				<p class="bandeau">
					Brouillon : les invités ne voient pas encore cette page. <a href={retour}>Retour</a>
				</p>
			)}
			{s.ambiance && <Ambiance cle={s.ambiance} />}
			<main>
				<div class="scene">
					<Carte e={e} essai={essai} {...(i ? { invite: i.nom } : {})} />
					{!!clePremiere(e.modele) && (
						<a class="descendre" href="#suite" aria-label="Voir la suite">
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M12 5v13M6 12.5l6 6 6-6" />
							</svg>
						</a>
					)}
					{i && !!i.nom && (aCouverture(e) || !!clePremiere(e.modele)) && (
						<p class="pour-invite">Pour {i.nom}</p>
					)}
				</div>
				<div
					class={s.grand ? "suite grand" : "suite"}
					id="suite"
					data-apparition={s.apparition || undefined}
					data-presentation={s.presentation || undefined}
				>
					{livre && <Livre e={e} invite={i} l={livre} />}
					{suite}
				</div>
			</main>
			{demo ? (
				<>
					<aside class="et-vous">
						<h2>Et votre carton ?</h2>
						<p>Une photo, quelques mots, et il est prêt à partir sur WhatsApp.</p>
						<a class="touche" href="/evenements/nouveau">
							Créer mon carton
						</a>
						<a href="/#exemples">Voir les autres exemples</a>
					</aside>
					<nav class="demo" aria-label="Exemple de carton">
						<a href="/#exemples" aria-label="Retour aux exemples">
							<svg viewBox="0 0 24 24" aria-hidden="true">
								<path d="M14.5 6 8.5 12l6 6" />
							</svg>
						</a>
						<span>Exemple de carton</span>
						<a class="touche" href="/evenements/nouveau">
							Créer le mien
						</a>
					</nav>
				</>
			) : (
				ouvert &&
				!decouverte &&
				(!i || i.reponse === "attente") && (
					<a class="repondre" href="#reponse">
						Répondre
					</a>
				)
			)}
			{decouverte && <Decouverte e={e} d={decouverte} />}
		</Html>
	);
}
