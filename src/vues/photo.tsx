/** La photo du client sur son affiche : une option payante. Il paie et l'envoie sur WhatsApp, le propriétaire du site la pose. */
import type { Child } from "hono/jsx";
import { etatPhoto } from "../modele.ts";
import type { EtatPhoto, Evenement } from "../modele.ts";
import type { Reglages } from "../reglages.ts";
import { AFFICHES, cleAffiche } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { Page } from "./page.tsx";

const Appareil = () => (
	<svg viewBox="0 0 24 24" aria-hidden="true">
		<path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.3l1.3-2h5.8l1.3 2h2.3A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" />
		<circle cx="12" cy="13" r="3.4" />
	</svg>
);

/** Le modèle avec une vraie photo, tel que l'accueil le montre. Sous le carton, son fond continue (outils/modeles.mjs). */
export const ImageModele = ({ cle, differee = true }: { cle: string; differee?: boolean }) => (
	<picture>
		<source srcset={`/modeles/${cle}.avif`} type="image/avif" />
		<img
			src={`/modeles/${cle}.webp`}
			alt=""
			width="540"
			height={cle.includes("-") ? "960" : "1080"}
			loading={differee ? "lazy" : undefined}
			decoding="async"
		/>
	</picture>
);

/** Posé sur la silhouette du carton : il ouvre la fenêtre de l'option. Rien quand la photo y est déjà. */
export function BoutonPhoto({ e }: { e: Evenement }) {
	const cle = cleAffiche(e.modele);
	if (!cle || etatPhoto(e)) {
		return null;
	}
	const [x, y, l, h] = AFFICHES[cle].personne;
	return (
		<button
			type="button"
			class="ma-photo"
			data-offre={cle}
			style={`left:${((x + l / 2) / 10.8).toFixed(1)}%;top:${((y + h * 0.36) / 19.2).toFixed(1)}%`}
		>
			<Appareil />
			Votre photo
		</button>
	);
}

export const Tarif = ({ r }: { r: Reglages }) => (
	<dl class="tarif">
		<div>
			<dt>Prix</dt>
			<dd>{r.prix_photo || <small>Communiqué sur WhatsApp</small>}</dd>
		</div>
		<div>
			<dt>Paiement</dt>
			<dd>
				{r.paiement ? (
					<span>{r.paiement}</span>
				) : (
					<small>Indiqué sur WhatsApp, avant de payer</small>
				)}
			</dd>
		</div>
	</dl>
);
/** Le contenu de l'option, le même dans la fenêtre et sur la page qui suit le formulaire. */
const Offre = ({ r }: { r: Reglages }) => (
	<>
		<ul class="inclus">
			<li>Nous la posons à sa place sur le carton, dans l'harmonie du modèle.</li>
			<li>Chaque invité la découvre en ouvrant son carton, et dans l'aperçu WhatsApp.</li>
			<li>Vous téléchargez l'image finale pour vos statuts et vos groupes.</li>
		</ul>
		<Tarif r={r} />
	</>
);

/** Marque la demande et ouvre WhatsApp dans un nouvel onglet, message prêt. */
export const EnvoiPhoto = ({ e, children }: { e: Evenement; children: Child }) => (
	<form method="post" action={`/evenements/${e.code}/photo`} target="_blank">
		<button class="bouton">{children}</button>
	</form>
);

/** La fenêtre de paiement. Dans le formulaire, children enregistre d'abord le carton ; ailleurs, il ouvre WhatsApp. */
export const FenetrePhoto = ({
	cle,
	r,
	children,
}: {
	cle: string;
	r: Reglages;
	children: Child;
}) => (
	<dialog id="offre" class="offre" aria-labelledby="offre-titre">
		<div class="avant-apres" aria-hidden="true">
			<figure class="avant">
				<div />
				<figcaption>Sans photo</figcaption>
			</figure>
			<figure class="apres">
				<ImageModele cle={cle} />
				<figcaption>Avec une photo</figcaption>
			</figure>
		</div>
		<div>
			<p class="option">Option payante</p>
			<h2 id="offre-titre">Votre photo sur ce carton</h2>
			<Offre r={r} />
			{children}
			<form method="dialog">
				<button class="lien">Continuer sans photo</button>
			</form>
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

/** Ce que le client lit selon l'avancement : titre, explication, et le bouton qui ouvre WhatsApp. */
const SUIVI: Record<EtatPhoto, [titre: string, texte: string, bouton: string]> = {
	"": [
		"Votre photo sur ce carton",
		"Votre carton est enregistré, et vous pouvez l'envoyer tel quel. Avec cette option payante, votre photo y prend sa place.",
		"Payer et envoyer sur WhatsApp",
	],
	demandee: [
		"Votre photo est demandée",
		"Envoyez-la sur WhatsApp avec votre paiement, si ce n'est pas déjà fait. Envoyée comme «\u00A0Document\u00A0», elle garde toute sa qualité.",
		"Ouvrir WhatsApp",
	],
	payee: [
		"Paiement reçu, merci",
		"Nous posons votre photo sur le carton. Vous la verrez ici dès que c'est fait.",
		"Nous écrire sur WhatsApp",
	],
	posee: [
		"Votre photo est sur le carton",
		"Vos invités la découvrent en ouvrant leur invitation. Pour en changer, écrivez-nous.",
		"Nous écrire sur WhatsApp",
	],
	a_replacer: [
		"Votre photo est à replacer",
		"Vous avez changé de modèle : elle doit être cadrée de nouveau. Prévenez-nous sur WhatsApp.",
		"Prévenir sur WhatsApp",
	],
};
const ETAPES: Array<[etat: EtatPhoto, nom: string]> = [
	["demandee", "Vous payez et envoyez votre photo sur WhatsApp"],
	["payee", "Nous confirmons votre paiement"],
	["posee", "Votre photo est posée, vous la voyez sur votre carton"],
];

/** Rappel sous le carton, sur la page de l'événement. */
export function SuiviPhoto({ e }: { e: Evenement }) {
	const etat = etatPhoto(e);
	return (
		<a
			class={etat ? "bouton second suivi" : "bouton second"}
			href={`/evenements/${e.code}/fichiers`}
		>
			{etat ? SUIVI[etat][0] : "Ajouter ma photo"}
		</a>
	);
}

/** Suite du formulaire pour une affiche, et suivi de la photo ensuite. */
export function PagePhoto({ e, r }: { e: Evenement; r: Reglages }) {
	const etat = etatPhoto(e),
		[titre, texte, bouton] = SUIVI[etat],
		rang = ETAPES.findIndex(([x]) => x === etat);
	return (
		<Page titre={titre}>
			<section class="contenu envoi photo">
				<div class="avant-apres">
					<figure>
						<Carte e={e} />
						<figcaption>Votre carton</figcaption>
					</figure>
					{!etat && (
						<figure class="apres">
							<ImageModele cle={cleAffiche(e.modele)} differee={false} />
							<figcaption>Avec une photo</figcaption>
						</figure>
					)}
				</div>
				<div>
					{!etat && <p class="option">Option payante</p>}
					<h1>{titre}</h1>
					<p>{texte}</p>
					{!etat && <Offre r={r} />}
					{etat === "demandee" && <Tarif r={r} />}
					{etat !== "a_replacer" && (
						<ol>
							{ETAPES.map(([x, nom], n) => (
								<li
									class={n < rang || etat === "posee" ? "fait" : undefined}
									aria-current={x === etat && etat !== "posee" ? "step" : undefined}
								>
									{nom}
								</li>
							))}
						</ol>
					)}
					<div class="actions">
						<EnvoiPhoto e={e}>{bouton}</EnvoiPhoto>
						<a href={`/evenements/${e.code}`}>
							{etat ? "Voir mon carton" : "Continuer sans photo"}
						</a>
					</div>
					{!etat && (
						<small>
							Vous pourrez l'ajouter plus tard, depuis la page de votre carton. Votre photo ne passe
							pas par ce site : vous nous l'envoyez sur WhatsApp.
						</small>
					)}
				</div>
			</section>
		</Page>
	);
}
