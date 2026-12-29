/** Les pages /invitations (src/fetes.ts), et les deux rubriques qu'elles partagent avec l'accueil. */
import { FETES } from "../fetes.ts";
import type { Fete } from "../fetes.ts";
import { fcfa } from "../forfaits.ts";
import type { Forfait } from "../forfaits.ts";
import { FicheFete } from "../referencement.tsx";
import { ImageExemple } from "./exemple.tsx";
import { Page } from "./page.tsx";

/** « ? », « ! » et « : » ne commencent jamais une ligne. */
const lie = (x: string) => x.replaceAll(/ (?=[?!:;»])|(?<=«) /g, "\u00A0");

const ETAPES = [
	[
		"Choisissez votre photo",
		"Prenez-la dans votre téléphone. Le site détache la personne du fond, place son nom et accorde les couleurs.",
	],
	[
		"Écrivez vos mots",
		"Le nom, la date, le lieu, le programme. L'aperçu suit chaque mot, et vous changez ce que vous voulez.",
	],
	[
		"Regardez votre carton",
		"Ouvrez-le comme le fera un invité. Créez votre compte gratuit pour le garder et le voir aussi longtemps que vous voulez.",
	],
	[
		"Envoyez, puis suivez",
		"Prenez le forfait qui correspond à vos invités, envoyez sur WhatsApp, et lisez les réponses au même endroit.",
	],
] as const;
export const CommentCaMarche = () => (
	<ol class="etapes-carton">
		{ETAPES.map(([titre, texte]) => (
			<li>
				<h3>{titre}</h3>
				<p>{lie(texte)}</p>
			</li>
		))}
	</ol>
);

const RAISONS = [
	[
		"M4 5h16v14H4zM4 15l4.5-4.5 4 4 2.5-2.5 5 5M15.5 9h.01",
		"Vous partez de votre photo",
		"Votre visage en première page, avec vos couleurs et votre écriture. Personne d'autre n'aura le même carton.",
	],
	[
		"M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12ZM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z",
		"Vous voyez avant de payer",
		"Le carton entier s'ouvre devant vous. Vous payez seulement quand il vous plaît et que vous voulez l'envoyer.",
	],
	[
		"M12 3.5a8.5 8.5 0 0 0-7.3 12.8L3.5 20.5l4.3-1.1A8.5 8.5 0 1 0 12 3.5ZM8.5 12h7M8.5 9h4",
		"Tout passe par WhatsApp",
		"Vos invités touchent un lien. Rien à installer, aucun compte à créer.",
	],
	[
		"M4.5 12.5l4.5 4.5L19.5 6.5",
		"Vous savez qui vient",
		"Chacun répond en un geste. Vous donnez un vrai chiffre au traiteur, pas une estimation.",
	],
	[
		"M3.5 8.5V6h17v2.5a3.5 3.5 0 0 0 0 7V18h-17v-2.5a3.5 3.5 0 0 0 0-7ZM14 9.5v5",
		"Un prix par événement",
		"Un seul paiement en francs CFA, sans abonnement. Le prix dépend du nombre d'invités, rien d'autre.",
	],
	[
		"M12 21s7-6.2 7-11.5a7 7 0 1 0-14 0C5 14.8 12 21 12 21ZM12 7a2.6 2.6 0 1 0 0 5.2A2.6 2.6 0 0 0 12 7Z",
		"Pensé au Cameroun",
		"La dot, les noms des deux familles, la veillée au village, le pagne du jour : vos usages ont leur place sur le carton.",
	],
] as const;
export const PourquoiNous = () => (
	<ul class="raisons">
		{RAISONS.map(([trace, titre, texte]) => (
			<li>
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d={trace} />
				</svg>
				<h3>{titre}</h3>
				<p>{lie(texte)}</p>
			</li>
		))}
	</ul>
);

const Style = () => <link rel="stylesheet" href="/fetes.css" />;
const Vignettes = ({ sauf }: { sauf?: string }) => (
	<ul class="fetes-liens">
		{Object.entries(FETES)
			.filter(([cle]) => cle !== sauf)
			.map(([cle, f]) => (
				<li>
					<a href={`/invitations/${cle}`}>
						<ImageExemple cle={f.image} />
						<span>{f.nom}</span>
					</a>
				</li>
			))}
	</ul>
);

export const PageFetes = () => (
	<Page titre="Toutes les invitations" tete={<Style />}>
		<article class="contenu fete">
			<div class="fete-tete">
				<h1>Une invitation digitale pour chaque événement</h1>
				<p>
					Choisissez ce que vous préparez : vous trouverez quoi écrire, des exemples de textes et
					les réponses aux questions les plus courantes.
				</p>
			</div>
			<Vignettes />
			<section>
				<h2>Comment ça marche</h2>
				<CommentCaMarche />
			</section>
			<section>
				<h2>Pourquoi nous choisir</h2>
				<PourquoiNous />
			</section>
		</article>
	</Page>
);

export const PageFete = ({ cle, f, grille }: { cle: string; f: Fete; grille: Array<Forfait> }) => {
	const prix = grille.map((x) => x.prix).filter(Boolean),
		creer = `/evenements/nouveau?type=${f.type}`;
	return (
		<Page
			titre={f.titre}
			tete={
				<>
					<Style />
					<FicheFete cle={cle} f={f} />
				</>
			}
		>
			<article class="contenu fete">
				<div class="fete-presentation">
					<div>
						<p class="retour">
							<a href="/invitations">Toutes les invitations</a>
						</p>
						<h1>{lie(f.h1)}</h1>
						<p>{lie(f.intro)}</p>
						<a class="bouton" href={creer}>
							Créer mon carton
						</a>
						<small>
							Vous le voyez avant de payer.
							{prix.length > 0 && (
								<>
									{" "}
									<a href="/tarifs">À partir de {fcfa(Math.min(...prix))}</a> par événement.
								</>
							)}
						</small>
					</div>
					<figure>
						<ImageExemple cle={f.image} />
						<figcaption>{lie(f.legende)}</figcaption>
					</figure>
				</div>
				<section>
					<h2>{lie(f.quoi)}</h2>
					<ul class="fete-conseils">
						{f.conseils.map(([titre, texte]) => (
							<li>
								<h3>{lie(titre)}</h3>
								<p>{lie(texte)}</p>
							</li>
						))}
					</ul>
				</section>
				<section>
					<h2>Exemples de textes</h2>
					<p>À reprendre tels quels, ou à changer comme vous voulez.</p>
					<div class="fete-textes">
						{f.textes.map(([ton, texte]) => (
							<figure>
								<figcaption>{ton}</figcaption>
								<blockquote>{lie(texte)}</blockquote>
							</figure>
						))}
					</div>
				</section>
				<section>
					<h2>Comment ça marche</h2>
					<CommentCaMarche />
				</section>
				{!f.sobre && (
					<section>
						<h2>Pourquoi nous choisir</h2>
						<PourquoiNous />
					</section>
				)}
				<section>
					<h2>Questions fréquentes</h2>
					<dl class="fete-questions">
						{f.questions.map(([question, reponse]) => (
							<div>
								<dt>{lie(question)}</dt>
								<dd>{lie(reponse)}</dd>
							</div>
						))}
					</dl>
					<a class="bouton" href={creer}>
						Créer mon carton
					</a>
				</section>
				{!f.sobre && (
					<section>
						<h2>Pour vos autres événements</h2>
						<Vignettes sauf={cle} />
					</section>
				)}
			</article>
		</Page>
	);
};
