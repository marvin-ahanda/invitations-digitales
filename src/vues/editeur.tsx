import { env } from "cloudflare:workers";
import type { Semblable } from "../doublons.ts";
import { EXEMPLES } from "../exemples.ts";
import type { Modele } from "../exemples.ts";
import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import {
	aCouverture,
	COULEURS,
	dateLongue,
	etatPhoto,
	exemple,
	FUSEAUX,
	IDEES_THEME,
	lienWhatsapp,
	MAX_COULEURS,
	programme,
	ton,
	TYPES,
} from "../modele.ts";
import type { Etape, Evenement } from "../modele.ts";
import { CLES, lireOuverture, Ouverture } from "../ouvertures/index.tsx";
import type { Forfait } from "../forfaits.ts";
import { peut } from "../forfaits.ts";
import type { Erreurs } from "../saisie.ts";
import { AFFICHES, cleAffiche, DECORS, nomModele } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { ChoixForfait } from "./forfait.tsx";
import { Champ, Page } from "./page.tsx";
import { BoutonPhoto, FenetrePhoto, ImageModele } from "./photo.tsx";

/** Suggestions sous le champ qui nomme un événement « Autre ». */
const NOMS_TYPES = [
	"Fiançailles",
	"Noces d'or",
	"Première communion",
	"Confirmation",
	"Départ à la retraite",
	"Réunion de famille",
	"Pendaison de crémaillère",
	"Kermesse",
	"Concert",
	"Inauguration",
	"Levée de deuil",
];

/**
 * Ces listes sont les mêmes pour tout le monde. Dessinées une seule fois, au démarrage, elles ne prennent rien
 * sur les 10 ms de calcul que l'offre gratuite accorde par visite. Les vignettes des ouvertures reçoivent les
 * couleurs du carton dans le navigateur (public/js/editeur.js).
 */
const LISTES = {
	affiches: (
		<>
			{Object.entries(EXEMPLES).map(([cle, x]) => (
				<label>
					<input type="radio" name="modele" value={x.e.modele} data-ouverture={x.e.ouverture} />
					<ImageModele cle={cle} />
					<span>{AFFICHES[cle].nom}</span>
				</label>
			))}
		</>
	).toString(),
	decors: (
		<>
			{DECORS.map((m) => (
				<label>
					<input type="radio" name="modele" value={m} />
					<img src={`/decors/${m}-mini.webp`} alt="" width="360" height="640" loading="lazy" />
					<span>{nomModele(m)}</span>
				</label>
			))}
		</>
	).toString(),
	ouvertures: (
		<>
			{CLES.map((cle) => (
				<div>
					<input type="radio" id={`ouverture-${cle}`} name="ouverture" value={cle} />
					<div class="vitrine" inert>
						<Ouverture e={exemple({ ouverture: cle })} invite={null} marque={`-${cle}`} />
					</div>
					<label for={`ouverture-${cle}`}>{lireOuverture(cle).nom}</label>
				</div>
			))}
		</>
	).toString(),
	types: (
		<>
			{Object.entries(TYPES).map(([c, t]) => (
				<option value={c}>{c === "autre" ? "Autre : je le nomme moi-même" : t.nom}</option>
			))}
		</>
	).toString(),
	nomsTypes: (
		<>
			{NOMS_TYPES.map((x) => (
				<option value={x} />
			))}
		</>
	).toString(),
	idees: (
		<>
			{IDEES_THEME.map((x) => (
				<button type="button" class={x.sobre ? undefined : "festif"} data-couleurs={x.couleurs}>
					{x.nom}
				</button>
			))}
		</>
	).toString(),
	couleurs: (
		<>
			{Object.entries(COULEURS).map(([c, x]) => (
				<label>
					<input type="checkbox" name="couleurs[]" value={c} />
					<span style={`background:${x.teinte}`} />
					{x.nom}
				</label>
			))}
		</>
	).toString(),
	fuseaux: (
		<>
			{Object.entries(FUSEAUX).map(([c, n]) => (
				<option value={c}>{n}</option>
			))}
		</>
	).toString(),
};
const PHRASES = JSON.stringify(
	Object.fromEntries(Object.entries(TYPES).map(([c, t]) => [c, t.phrase])),
);
/** Une de ces listes, avec les choix du client marqués. */
const liste = (nom: keyof typeof LISTES, marque: "checked" | "selected", ...choix: Array<string>) =>
	raw(choix.reduce((html, x) => html.replace(`value="${x}"`, `$& ${marque}=""`), LISTES[nom]));

const LigneEtape = ({ x }: { x?: Etape }) => (
	<div class="etape">
		<input type="time" name="etape_heure[]" value={x?.heure} aria-label="Heure de l'étape" />
		<input
			name="etape_titre[]"
			value={x?.titre}
			maxlength={80}
			placeholder="Cérémonie"
			aria-label="Titre de l'étape"
		/>
		<input
			name="etape_lieu[]"
			value={x?.lieu}
			maxlength={120}
			placeholder="Lieu, s'il est différent"
			aria-label="Lieu de l'étape"
		/>
		<button type="button" class="lien" data-retirer-etape>
			Retirer
		</button>
	</div>
);

/** Une liste de choix repliée derrière ce qui est choisi (public/js/editeur.js met le nom à jour). */
const Choix = ({
	nom,
	choisi,
	ouvert,
	children,
}: {
	nom: "modele" | "ouverture";
	choisi: string;
	ouvert: boolean;
	children: Child;
}) => (
	<details class="choix" open={ouvert}>
		<summary>
			<b data-choisi={nom}>{choisi}</b>
			<span>Changer</span>
		</summary>
		{children}
	</details>
);

/** Ce que l'aperçu écrit tant que le nom manque. Un hommage ne porte pas celui du client. */
const SANS_NOM: Record<string, string> = {
	bapteme: "Son prénom",
	anniversaire: "Votre nom",
	diplome: "Votre nom",
	hommage: "Son nom",
	professionnel: "Votre titre",
};

/** Le carton et, repliée à côté, la scène de l'invité : public/js/editeur.js la joue. */
export function Apercu({ e }: { e: Evenement }) {
	const x = {
		...e,
		titre: e.titre || (SANS_NOM[ton(e)] ?? "Vos noms"),
		lieu: e.lieu || "Votre lieu",
	};
	if (e.type === "autre" && !e.nom_type) {
		x.nom_type = "Votre événement";
	}
	return (
		<>
			<Carte e={x} />
			<BoutonPhoto e={x} />
			<template>
				<Ouverture e={x} invite={{ nom: "Nom de l'invité", jeton: "" }} />
			</template>
		</>
	);
}

/** Un événement n'a qu'un carton : où est l'autre, et quoi faire. */
const DejaUnCarton = ({ e, d }: { e: Evenement; d: Semblable & { ouvrir: boolean } }) => (
	<div class="message erreur pile" role="alert">
		<p>
			<strong>
				{d.ouvrir
					? `Vous avez déjà un carton pour cet événement : «\u00A0${d.titre}\u00A0».`
					: "Un carton existe déjà pour cet événement."}
			</strong>{" "}
			Un événement n'a qu'un seul carton. Rien n'est enregistré.
		</p>
		{d.ouvrir ? (
			<p>
				Ajoutez-y vos invités, ou une autre cérémonie du même jour dans son programme.{" "}
				<a href={`/evenements/${d.code}`}>Ouvrir ce carton</a> ou{" "}
				<a href={`/evenements/${d.code}/forfait`}>accueillir plus d'invités</a>.
			</p>
		) : (
			<p>
				Si vous l'organisez à plusieurs, demandez à la personne qui l'a créé de vous ajouter comme
				auxiliaire.
			</p>
		)}
		<p>
			Ce n'est pas le même événement ?{" "}
			<a
				href={lienWhatsapp(
					env.WHATSAPP,
					`Bonjour, le site refuse mon carton « ${e.titre} » du ${dateLongue(e.date)}, à ${e.lieu} : il le prend pour un autre événement. Pouvez-vous l'autoriser ?`,
				)}
				target="_blank"
				rel="noopener"
			>
				Demander une vérification sur WhatsApp
			</a>
		</p>
	</div>
);

export function Editeur({
	e,
	grille,
	nombre,
	offert = false,
	erreurs = {},
	photo = false,
	modele,
	autre,
	studio,
	doublon,
	reprise,
}: {
	e: Evenement;
	grille: Array<Forfait>;
	/** Nombre d'invités annoncé, pour un nouveau carton. */
	nombre?: number | undefined;
	/** Un compte Pro ne choisit pas de forfait. */
	offert?: boolean;
	erreurs?: Erreurs;
	/** Le client veut sa photo : il passe au forfait qui la comprend dès que le carton est enregistré. */
	photo?: boolean;
	/** Le modèle de l'accueil dont part ce carton : ses textes servent d'exemples dans les champs vides. */
	modele?: Modele;
	/** Qui a enregistré ce carton pendant qu'on le modifiait. */
	autre?: string;
	/** Page du Studio, quand le propriétaire du site travaille sur le carton d'un client. */
	studio?: string;
	/** Le carton qui existe déjà pour cet événement. */
	doublon?: Semblable & { ouvrir: boolean };
	/** Titre du carton dont celui-ci reprend le style. */
	reprise?: string | undefined;
}) {
	const etapes = programme(e),
		modifier = !!e.code,
		// Un modèle choisi n'attend que les noms, la date et le lieu : le reste se replie.
		ouvert = !modifier && !modele && !doublon && !reprise && !Object.keys(erreurs).length;
	const zone = (
		nom: keyof Evenement,
		label: string,
		lignes: number,
		max: number,
		aide?: string,
	) => (
		<Champ nom={nom} label={label} large erreur={erreurs[nom]} {...(aide ? { aide } : {})}>
			<textarea id={nom} name={nom} rows={lignes} maxlength={max}>
				{String(e[nom])}
			</textarea>
		</Champ>
	);
	return (
		<Page
			titre={modifier ? "Modifier le carton" : "Nouveau carton"}
			scripts={["editeur", "offre", "forfait"]}
			tete={<link rel="stylesheet" href="/ouvertures.css" />}
		>
			<div class="editeur">
				<form
					method="post"
					id="editeur"
					novalidate
					data-modifier={modifier ? "" : undefined}
					data-phrases={PHRASES}
				>
					{photo && <input type="hidden" name="photo" value="1" />}
					<input type="hidden" name="droits" value={e.droits} />
					<input type="hidden" name="style" value={e.style} />
					{modifier && (
						<input type="hidden" name="version" value={e.modifie_le} autocomplete="off" />
					)}
					{studio && <input type="hidden" name="studio" value="1" />}
					{modifier && (
						<>
							<input type="hidden" name="code" value={e.code} />
							<input type="hidden" name="calque_id" value={e.calque_id ?? ""} />
							<input type="hidden" name="couverture_id" value={e.couverture_id ?? ""} />
							<input type="hidden" name="couverture_taille" value={e.couverture_taille} />
							<input type="hidden" name="photo_modele" value={e.photo_modele} />
						</>
					)}
					<h1>{modifier ? "Modifier le carton" : "Nouveau carton"}</h1>
					{studio && (
						<p>
							Vous travaillez sur le brouillon de «&nbsp;{e.titre}&nbsp;». Le carton en ligne ne
							bouge pas.
						</p>
					)}
					{aCouverture(e) && (
						<p class="message">
							La première page est une image complète. Un changement de texte se voit sous elle,
							dans les détails, mais pas sur l'image{" "}
							{studio
								? ": importez-en une nouvelle si un nom, une date ou un lieu change."
								: ": écrivez-nous si un nom, une date ou un lieu change, et nous la referons."}
						</p>
					)}
					{modele && (
						<p class="message">
							Le modèle «&nbsp;{nomModele(e.modele)}&nbsp;» est prêt. Écrivez le nom, la date et le
							lieu : l'aperçu suit chaque mot.
						</p>
					)}
					{reprise && (
						<p class="message">
							Le style et les textes de «&nbsp;{reprise}&nbsp;» sont repris. Écrivez les noms, la
							date et le lieu du nouvel événement.
						</p>
					)}
					{doublon && <DejaUnCarton e={e} d={doublon} />}
					{Object.keys(erreurs).length > 0 && (
						<p class="message erreur" role="alert">
							Rien n'est enregistré : corrigez les champs signalés.
						</p>
					)}
					{autre && (
						<p class="message erreur" role="alert">
							{autre} a modifié ce carton pendant que vous y travailliez. Rien n'est encore
							enregistré : touchez de nouveau «&nbsp;Enregistrer&nbsp;» pour garder votre version,
							ou <a href={`/evenements/${e.code}/modifier`}>reprenez la sienne</a>.
						</p>
					)}

					<fieldset>
						<legend>Le modèle</legend>
						<Choix nom="modele" choisi={nomModele(e.modele)} ouvert={ouvert || !!erreurs["modele"]}>
							{e.style && modifier && (
								<p>
									Votre style personnel reste, même si vous changez de modèle.{" "}
									<a href={`${studio ?? `/evenements/${e.code}`}/style`}>Le changer</a>
								</p>
							)}
							<div class="modeles affiches">{liste("affiches", "checked", e.modele)}</div>
							<details class="libres" open={DECORS.includes(e.modele)}>
								<summary>Voir aussi {DECORS.length} décors libres, sans photo</summary>
								<div class="modeles">{liste("decors", "checked", e.modele)}</div>
							</details>
							{erreurs["modele"] && <p class="erreur-champ">{erreurs["modele"]}</p>}
						</Choix>
					</fieldset>

					<fieldset>
						<legend>L'ouverture</legend>
						<p>
							Ce que vos invités touchent pour découvrir le carton. Chaque modèle vient avec la
							sienne, et vous pouvez en changer.
							<span class="conseil">
								{" "}
								Pour un hommage, l'enveloppe, la porte, le livre et la fleur restent les plus
								sobres.
							</span>
						</p>
						<Choix
							nom="ouverture"
							choisi={lireOuverture(e.ouverture).nom}
							ouvert={!!erreurs["ouverture"]}
						>
							<div class="ouvertures">{liste("ouvertures", "checked", e.ouverture)}</div>
							{erreurs["ouverture"] && <p class="erreur-champ">{erreurs["ouverture"]}</p>}
						</Choix>
						<div class="essayer">
							<button type="button" class="bouton second" id="essayer">
								Essayer comme un invité
							</button>
						</div>
					</fieldset>

					<fieldset class="ajout-photo" hidden={!!studio || aCouverture(e)}>
						<legend>Votre photo</legend>
						{etatPhoto(e) ? (
							<p>
								Votre photo est déjà demandée. Son suivi est sur la page de votre carton. Si vous
								changez de modèle, elle devra être replacée.
							</p>
						) : offert || peut(e, "photo") ? (
							<p>
								Votre forfait comprend le montage de votre photo. Vous nous l'enverrez sur WhatsApp
								depuis la page de votre carton.
							</p>
						) : (
							<>
								<p>
									Ce modèle est prévu pour une photo. Vous pouvez envoyer le carton tel quel, ou y
									mettre la vôtre : c'est réservé aux forfaits payants.
								</p>
								<button type="button" class="bouton second" data-offre>
									Ajouter ma photo
								</button>
							</>
						)}
					</fieldset>

					<fieldset class="grille">
						<legend>Le texte du carton</legend>
						<Champ nom="type" label="Type d'événement" erreur={erreurs["type"]}>
							<select id="type" name="type">
								{liste("types", "selected", e.type)}
							</select>
						</Champ>
						<Champ
							nom="nom_type"
							label="Nom de votre événement"
							value={e.nom_type}
							maxlength={40}
							erreur={erreurs["nom_type"]}
							required
							list="noms-types"
							placeholder="Départ à la retraite"
						/>
						<datalist id="noms-types">{raw(LISTES.nomsTypes)}</datalist>
						<Champ
							nom="age"
							label="Âge ou nombre d'années"
							type="number"
							inputmode="numeric"
							min={1}
							max={999}
							value={e.age || ""}
							erreur={erreurs["age"]}
							aide="Facultatif. Certains modèles le montrent en grand."
						/>
						<Champ
							nom="surtitre"
							label="Qui invite"
							value={e.surtitre}
							maxlength={90}
							erreur={erreurs["surtitre"]}
							placeholder={modele?.e.surtitre || "Les familles Mballa et Diop"}
						/>
						<Champ
							nom="titre"
							label="Noms ou titre"
							large
							value={e.titre}
							maxlength={60}
							erreur={erreurs["titre"]}
							required
							placeholder={modele?.e.titre ?? "Aïcha & Samuel"}
						/>
						{zone("phrase", "Phrase d'invitation", 2, 160)}
						<Champ
							nom="date"
							label="Date"
							type="date"
							value={e.date}
							erreur={erreurs["date"]}
							required
						/>
						<Champ
							nom="heure"
							label="Heure"
							type="time"
							value={e.heure}
							erreur={erreurs["heure"]}
							required
						/>
						<Champ
							nom="lieu"
							label="Lieu"
							large
							value={e.lieu}
							maxlength={80}
							erreur={erreurs["lieu"]}
							required
							placeholder={modele?.e.lieu ?? "Domaine des Manguiers"}
						/>
					</fieldset>

					<fieldset class="theme" data-max={MAX_COULEURS}>
						<legend>Le thème</legend>
						<p>
							Vos invités s'habilleront dans cet esprit, chacun à sa façon. Laissez vide s'il n'y en
							a pas.
						</p>
						<Champ
							nom="tenue"
							label="Thème"
							value={e.tenue}
							maxlength={120}
							erreur={erreurs["tenue"]}
							placeholder="Blanc et or"
						/>
						<div class="idees" role="group" aria-label="Idées de thèmes">
							{raw(LISTES.idees)}
						</div>
						<div role="group" aria-labelledby="couleurs-titre">
							<p class="etiquette" id="couleurs-titre">
								Couleurs ({MAX_COULEURS} au maximum)
							</p>
							<div class="palette">{liste("couleurs", "checked", ...e.couleurs.split(","))}</div>
							{erreurs["couleurs"] && <p class="erreur-champ">{erreurs["couleurs"]}</p>}
						</div>
					</fieldset>

					<fieldset class="grille">
						<legend>Les détails, sous le carton</legend>
						<Champ
							nom="adresse"
							label="Adresse"
							value={e.adresse}
							maxlength={160}
							erreur={erreurs["adresse"]}
						/>
						<Champ
							nom="lien_carte"
							label="Lien Google Maps"
							type="url"
							value={e.lien_carte}
							maxlength={500}
							erreur={erreurs["lien_carte"]}
							placeholder="https://maps.app.goo.gl/…"
						/>
						<Champ
							nom="contact"
							label="Contact"
							value={e.contact}
							maxlength={120}
							erreur={erreurs["contact"]}
							placeholder="Nom et téléphone"
						/>
						{zone("mot", "Mot aux invités", 4, 1500)}
						<div class="large" id="etapes">
							<p class="etiquette">Programme</p>
							{(etapes.length ? etapes : [undefined]).map((x) => (
								<LigneEtape {...(x ? { x } : {})} />
							))}
							<button type="button" class="lien" id="ajouter-etape">
								Ajouter une étape
							</button>
							{erreurs["programme"] && <p class="erreur-champ">{erreurs["programme"]}</p>}
						</div>
					</fieldset>

					{!modifier && !offert && (
						<ChoixForfait
							grille={grille}
							{...(nombre ? { nombre } : {})}
							{...(erreurs["nombre"] ? { erreur: erreurs["nombre"] } : {})}
						/>
					)}

					<fieldset class="grille">
						<legend>Les réponses et l'envoi</legend>
						<Champ
							nom="limite_reponse"
							label="Répondre avant le"
							type="date"
							value={e.limite_reponse}
							erreur={erreurs["limite_reponse"]}
							aide="Sans date, les réponses ferment au début de l'événement."
						/>
						<Champ nom="fuseau" label="Fuseau horaire" erreur={erreurs["fuseau"]}>
							<select id="fuseau" name="fuseau">
								{liste("fuseaux", "selected", e.fuseau)}
							</select>
						</Champ>
						<label class="case large">
							<input
								type="checkbox"
								name="inscription_libre"
								value="1"
								checked={!!e.inscription_libre}
							/>
							<span>
								Inscription libre
								<small>
									Toute personne qui a le lien général peut s'inscrire elle-même. Compris dans les
									forfaits payants.
								</small>
							</span>
						</label>
						<Champ
							nom="indicatif"
							label="Indicatif téléphonique"
							value={e.indicatif}
							inputmode="numeric"
							maxlength={5}
							erreur={erreurs["indicatif"]}
							aide="Ajouté aux numéros locaux de vos invités pour WhatsApp."
						/>
						{zone(
							"message_envoi",
							"Message WhatsApp",
							6,
							800,
							"{nom}, {titre} et {lien} sont remplacés pour chaque invité.",
						)}
					</fieldset>

					<div class="pile">
						<div class="actions">
							<button class="bouton">
								{studio ? "Enregistrer dans le brouillon" : "Enregistrer"}
							</button>
							<a href={studio ?? (modifier ? `/evenements/${e.code}` : "/evenements")}>Annuler</a>
						</div>
					</div>
				</form>
				<aside aria-label="Aperçu du carton">
					<div id="apercu">
						<Apercu e={e} />
					</div>
				</aside>
			</div>
			<FenetrePhoto cle={cleAffiche(e.modele) || "ocre"} grille={grille}>
				<button class="bouton" form="editeur" name="photo" value="1">
					Enregistrer et voir le forfait
				</button>
			</FenetrePhoto>
			<dialog id="essai" aria-label="Essai de l'ouverture">
				<form method="dialog">
					<button class="bouton second petit">Fermer</button>
				</form>
				<button type="button" class="bouton" id="rejouer">
					Rejouer
				</button>
			</dialog>
		</Page>
	);
}
