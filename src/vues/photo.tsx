/** La photo du client sur son affiche, comprise dans les forfaits payants. Il l'envoie sur WhatsApp, le propriétaire du site la pose. */
import type { Child } from "hono/jsx";
import type { Dossier } from "../commandes.ts";
import { contenuDe, fcfa, numero, peut, premierAvec, PRODUCTION } from "../forfaits.ts";
import type { Forfait, Production } from "../forfaits.ts";
import { etatPhoto } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { AFFICHES, cleAffiche } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { Champ, Page } from "./page.tsx";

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

/** Posé sur la silhouette du carton : il ouvre la fenêtre des forfaits. Rien quand la photo est déjà comprise ou posée. */
export function BoutonPhoto({ e }: { e: Evenement }) {
	const cle = cleAffiche(e.modele);
	if (!cle || etatPhoto(e) || peut(e, "photo")) {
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

/** Le contenu du montage, le même dans la fenêtre et sur la page de la photo. */
const Promesses = ({ photos = 1 }: { photos?: number }) => (
	<ul class="inclus">
		<li>
			Un graphiste {photos > 1 ? `pose jusqu'à ${photos} photos` : "la pose"} à sa place sur le
			carton, dans l'harmonie du modèle.
		</li>
		<li>Chaque invité la découvre en ouvrant son carton, et dans l'aperçu WhatsApp.</li>
		<li>Vous téléchargez l'image finale pour vos statuts et vos groupes.</li>
	</ul>
);

/** Marque la demande et ouvre WhatsApp dans un nouvel onglet, message prêt. */
const EnvoiPhoto = ({ e, children }: { e: Evenement; children: Child }) => (
	<form method="post" action={`/evenements/${e.code}/photo`} target="_blank">
		<button class="bouton">{children}</button>
	</form>
);

/** La fenêtre qui réserve la photo aux forfaits payants. children mène au choix du forfait. */
export const FenetrePhoto = ({
	cle,
	grille,
	children,
}: {
	cle: string;
	grille: Array<Forfait>;
	children: Child;
}) => {
	const f = premierAvec(grille, "photo");
	return (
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
				<p class="option">Réservé aux forfaits payants</p>
				<h2 id="offre-titre">Votre photo sur ce carton</h2>
				<Promesses />
				{f && (
					<dl class="tarif">
						<div>
							<dt>À partir de</dt>
							<dd>
								{fcfa(f.prix)}{" "}
								<small>
									forfait {f.nom}, jusqu'à {f.capacite} invités
								</small>
							</dd>
						</div>
					</dl>
				)}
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
};

/** Ce que le client lit selon l'avancement du montage : titre, explication, et le bouton qui ouvre WhatsApp. */
const SUIVI: Record<Production, [titre: string, texte: string, bouton: string]> = {
	"": [
		"Envoyez-nous votre photo",
		"Votre forfait comprend le montage. Votre photo ne passe pas par ce site : vous l'envoyez sur WhatsApp.",
		"Envoyer ma photo sur WhatsApp",
	],
	attente: [
		"Nous attendons votre photo",
		"Envoyez-la sur WhatsApp, si ce n'est pas déjà fait.",
		"Ouvrir WhatsApp",
	],
	recue: [
		"Votre photo est bien reçue",
		"Le montage commence bientôt. Vous suivez son avancement ici.",
		"Nous écrire sur WhatsApp",
	],
	en_cours: [
		"Le montage est en cours",
		"Un graphiste travaille sur votre carton.",
		"Nous écrire sur WhatsApp",
	],
	termine: [
		"Le montage est terminé",
		"Nous le relisons une dernière fois avant de vous le présenter.",
		"Nous écrire sur WhatsApp",
	],
	envoye: [
		"Votre montage est prêt",
		"Regardez votre carton, puis validez-le ou demandez une correction.",
		"Nous écrire sur WhatsApp",
	],
	valide: [
		"Votre carton est validé",
		"Vos invités découvrent votre photo en ouvrant leur invitation.",
		"Nous écrire sur WhatsApp",
	],
};
const ETAPES = Object.keys(SUIVI).slice(1) as Array<Production>;
const A_REPLACER = "Votre photo est à replacer";

/** Sous le carton, sur la page de l'événement. */
export const SuiviPhoto = ({ e }: { e: Evenement }) => {
	const etat = etatPhoto(e);
	return (
		<a
			class={etat ? "bouton second suivi" : "bouton second"}
			href={`/evenements/${e.code}/${peut(e, "photo") ? "fichiers" : "forfait"}`}
		>
			{etat === "a_replacer" ? A_REPLACER : etat ? "Suivre ma photo" : "Ajouter ma photo"}
		</a>
	);
};

/** Envoi et suivi de la photo, validation et corrections. */
export function PagePhoto({ e, d }: { e: Evenement; d: Dossier }) {
	const { commande: c } = d,
		contenu = contenuDe(c),
		cle = cleAffiche(e.modele),
		replacer = etatPhoto(e) === "a_replacer",
		[titre, texte, bouton] = SUIVI[c.production],
		rang = ETAPES.indexOf(c.production),
		corrections = contenu.corrections - c.corrections,
		solde = Math.max(0, c.prix - c.paye - c.rembourse);
	return (
		<Page titre={replacer ? A_REPLACER : titre}>
			<section class="contenu envoi photo">
				<div class="avant-apres">
					<figure>
						<Carte e={e} />
						<figcaption>Votre carton</figcaption>
					</figure>
					{!c.production && cle && (
						<figure class="apres">
							<ImageModele cle={cle} differee={false} />
							<figcaption>Avec une photo</figcaption>
						</figure>
					)}
				</div>
				<div>
					<p class="option">Commande {numero(c)}</p>
					<h1>{replacer ? A_REPLACER : titre}</h1>
					<p>
						{replacer
							? "Vous avez changé de modèle : elle doit être cadrée de nouveau. Prévenez-nous sur WhatsApp."
							: texte}
					</p>
					{!cle && (
						<p class="message">
							Votre décor n'a pas de place prévue pour une photo.{" "}
							<a href={`/evenements/${e.code}/modifier`}>Choisissez un modèle avec photo</a>, ou
							écrivez-nous.
						</p>
					)}
					{!c.production && <Promesses photos={contenu.photos} />}
					{(!c.production || c.production === "attente") && (
						<ol>
							<li>Ouvrez WhatsApp : le message est déjà écrit, avec votre numéro de commande.</li>
							<li>
								Joignez {contenu.photos > 1 ? `jusqu'à ${contenu.photos} photos` : "votre photo"},
								nette et bien éclairée.
							</li>
							<li>
								Envoyez-{contenu.photos > 1 ? "les" : "la"} comme «&nbsp;Document&nbsp;» pour garder
								toute la qualité.
							</li>
						</ol>
					)}
					{c.production && (
						<ol>
							{ETAPES.map((x, n) => (
								<li
									class={n < rang || c.production === "valide" ? "fait" : undefined}
									aria-current={n === rang && c.production !== "valide" ? "step" : undefined}
								>
									{PRODUCTION[x]}
								</li>
							))}
						</ol>
					)}
					{c.production === "envoye" && (
						<div class="avis-montage">
							<form method="post" action={`/evenements/${e.code}/forfait/montage`}>
								<button class="bouton" name="avis" value="valide">
									Valider le montage
								</button>
							</form>
							{corrections > 0 ? (
								<details class="panneau">
									<summary>
										Demander une correction ({corrections} restante{corrections > 1 ? "s" : ""})
									</summary>
									<form class="pile" method="post" action={`/evenements/${e.code}/forfait/montage`}>
										<Champ nom="correction" label="Que faut-il changer ?">
											<textarea
												id="correction"
												name="correction"
												rows={4}
												maxlength={1000}
												required
											/>
										</Champ>
										<button class="bouton second">Envoyer ma demande</button>
									</form>
								</details>
							) : (
								<small>Toutes les corrections de votre forfait sont utilisées.</small>
							)}
						</div>
					)}
					{solde > 0 && ["envoye", "valide"].includes(c.production) && (
						<p class="message">
							Il reste {fcfa(solde)} à régler.{" "}
							<a href={`/evenements/${e.code}/forfait`}>Payer le solde</a>
						</p>
					)}
					<div class="actions">
						<EnvoiPhoto e={e}>{replacer ? "Prévenir sur WhatsApp" : bouton}</EnvoiPhoto>
						<a href={`/evenements/${e.code}`}>Voir mon carton</a>
					</div>
				</div>
			</section>
		</Page>
	);
}
