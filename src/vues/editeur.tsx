import { env } from "cloudflare:workers";
import type { Semblable } from "../doublons.ts";
import { ECRITURES } from "../ecritures.ts";
import { raw } from "hono/html";
import type { Child } from "hono/jsx";
import {
	aCouverture,
	COULEURS,
	dateLongue,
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
import { figurant } from "../exemples.ts";
import { CLES, lireOuverture, Ouverture } from "../ouvertures/index.tsx";
import type { Forfait } from "../forfaits.ts";
import { peut } from "../forfaits.ts";
import type { Erreurs } from "../saisie.ts";
import { allure, corriger, lireStyle, MAX_GRAND_TITRE, PALETTES } from "../style.ts";
import type { Style } from "../style.ts";
import { CATALOGUE } from "../premiere/modeles/catalogue.ts";
import { INTITULES } from "../premiere/modeles/mots.ts";
import { clePremiere, CONSEILS, MODELES } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { CartonEnAttente, REPRENDRE } from "./choix.tsx";
import { ChoixGalerie } from "./galerie.tsx";
import type { AlbumSaisi } from "./galerie.tsx";
import { Ecritures, MesCouleurs, Palettes } from "./habits.tsx";
import { Champ, Page } from "./page.tsx";
import { Atelier, ChoixPolices, Temoins, TextesPage } from "./retouches.tsx";
import { BoutonPhoto, ChoixPhoto, ChoixSeconde, FenetrePhoto, PhotoGardee } from "./photo.tsx";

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
	),
	CONSEILLES = JSON.stringify(CONSEILS),
	TITRES = JSON.stringify(INTITULES);
/** Une de ces listes, avec les choix du client marqués. */
const liste = (nom: keyof typeof LISTES, marque: "checked" | "selected", ...choix: Array<string>) =>
	raw(choix.reduce((html, x) => html.replace(`value="${x}"`, `$& ${marque}=""`), LISTES[nom]));

const nomPalette = (s: Style) =>
	s.palette === "libre"
		? "Mes couleurs"
		: s.palette
			? PALETTES[s.palette].nom
			: "Couleurs de la page";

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
		<button type="button" class="lien" data-retirer-ligne>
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
	nom: "ouverture" | "palette" | "ecriture";
	choisi: string;
	ouvert?: boolean;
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
	// Tant que le client n'a pas mis sa photo, une personne d'exemple montre où elle ira.
	const vide = !e.portrait_id && !aCouverture(e) && !!clePremiere(e.modele),
		exemplaire = vide && MODELES.includes(e.modele);
	return (
		<>
			<Carte e={exemplaire ? { ...x, ...figurant(e.type) } : x} essai edition />
			{vide && <BoutonPhoto exemple={exemplaire} />}
			<template data-ton={ton(e)}>
				<Ouverture e={x} invite={{ nom: "Nom de l'invité", jeton: "" }} />
			</template>
		</>
	);
}

/** Des premières pages, avec la photo et les mots du client. Le formulaire les demande par trois, quand elles sont à l'écran. */
export const PAR_LOT = 4;
export const Pages = ({ e, cles }: { e: Evenement; cles: Array<string> }) => (
	<>
		{cles
			.filter((cle) => Object.hasOwn(CATALOGUE, cle))
			.slice(0, PAR_LOT)
			.map((cle) => (
				<Carte
					e={{ ...e, modele: `photo-${cle}` }}
					mini
					essai
					repere={`v${MODELES.indexOf(`photo-${cle}`)}-`}
				/>
			))}
	</>
);

const seProposeA = (cle: string, type: string) => CATALOGUE[cle].types.includes(type);
const nombreDe = (type: string) =>
	Object.keys(CATALOGUE).filter((cle) => seProposeA(cle, type)).length;
/** La première page : les modèles de la fête choisie. public/js/editeur.js y met la photo du client. */
const ChoixPage = ({ e }: { e: Evenement }) => {
	const { langue, grandTitre } = lireStyle(e),
		titres = INTITULES[e.type];
	return (
		<fieldset class="choix-page" data-titres={TITRES}>
			<legend>Le modèle</legend>
			<p>
				<b data-nombre>{nombreDe(e.type)}</b> modèles pour cette fête. Touchez-les : votre photo et
				vos mots y prennent place.
			</p>
			<div class="pages-photo">
				{!MODELES.includes(e.modele) && (
					<label data-actuelle>
						<input type="radio" name="modele" value={e.modele} checked />
						<span class="vignette">
							{/* Sa version légère, sans dessin : ses dégradés porteraient les mêmes repères que ceux de l'aperçu. */}
							<Carte e={e} mini leger essai />
						</span>
						<b>Page actuelle</b>
						<small>Garder la première page que vos invités connaissent</small>
					</label>
				)}
				{Object.entries(CATALOGUE).map(([cle, f]) => (
					<label
						data-cle={cle}
						data-types={f.types.join(" ")}
						data-deux={f.deux ? "" : undefined}
						hidden={!seProposeA(cle, e.type)}
					>
						<input
							type="radio"
							name="modele"
							value={`photo-${cle}`}
							checked={e.modele === `photo-${cle}`}
						/>
						<span class="vignette">
							<img
								src={`/modeles/apercus/${cle}.webp`}
								width={270}
								height={480}
								alt=""
								loading="lazy"
							/>
						</span>
						<b>{f.nom}</b>
						<small>{f.aide}</small>
						{f.deux && <i>1 ou 2 photos</i>}
					</label>
				))}
			</div>
			<ChoixSeconde e={e} cle={clePremiere(e.modele)} />
			<div
				class="langue-titre"
				role="radiogroup"
				aria-label="Langue du grand titre"
				hidden={!titres}
			>
				<p class="etiquette">Le grand titre</p>
				{(["en", "fr"] as const).map((l) => (
					<label>
						<input
							type="radio"
							name="langue"
							value={l}
							checked={(langue || titres?.origine) === l}
						/>
						<span>
							<b data-titre={l}>{titres?.[l]}</b> {l === "en" ? "en anglais" : "en français"}
						</span>
					</label>
				))}
			</div>
			<Champ
				nom="grand_titre"
				label="Ou votre propre grand titre"
				value={grandTitre}
				maxlength={MAX_GRAND_TITRE}
				placeholder="Le grand jour, Merci Seigneur, On fête ça !"
				aide="Facultatif. Il prend la place du grand titre du modèle."
			/>
		</fieldset>
	);
};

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
	erreurs = {},
	autre,
	studio,
	doublon,
	reprise,
	album,
	visiteur = false,
}: {
	e: Evenement;
	grille: Array<Forfait>;
	/** Nombre d'invités du forfait choisi sur la page des tarifs. Le formulaire n'en montre rien. */
	nombre?: number | undefined;
	erreurs?: Erreurs;
	/** Qui a enregistré ce carton pendant qu'on le modifiait. */
	autre?: string;
	/** Page du Studio, quand le propriétaire du site travaille sur le carton d'un client. */
	studio?: string;
	/** Le carton qui existe déjà pour cet événement. */
	doublon?: Semblable & { ouvrir: boolean };
	/** Titre du carton dont celui-ci reprend le style. */
	reprise?: string | undefined;
	/** La galerie. Le Studio la règle sur sa propre page. */
	album?: AlbumSaisi | undefined;
	/** Sans compte : tout reste dans son navigateur jusqu'à ce qu'il se connecte. */
	visiteur?: boolean;
}) {
	const etapes = programme(e),
		modifier = !!e.code,
		adresse = studio ?? (modifier ? `/evenements/${e.code}` : "/evenements"),
		// Un formulaire qui revient, ou un carton repris, garde les choix de son auteur.
		neuf = !modifier && !doublon && !reprise && !Object.keys(erreurs).length,
		// Un nouveau carton ne parle jamais de forfait : les offres viennent au moment de le partager.
		comprise = !!studio || !modifier || peut(e, "photo"),
		style = lireStyle(e);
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
			scripts={["editeur", ...(neuf && !visiteur ? ["reprise"] : [])]}
			tete={
				<>
					<link rel="stylesheet" href="/ouvertures.css" />
					<link rel="stylesheet" href="/atelier.css" />
				</>
			}
		>
			<div class="editeur">
				<form
					method="post"
					id="editeur"
					novalidate
					data-neuf={neuf ? "" : undefined}
					data-visiteur={visiteur ? "" : undefined}
					data-phrases={PHRASES}
					data-conseils={CONSEILLES}
					data-comprise={comprise ? "" : undefined}
				>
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
					{visiteur && (
						<p class="message" id="carton-repris" hidden>
							Votre carton commencé est là.{" "}
							<button type="button" class="lien">
								Repartir de zéro
							</button>
						</p>
					)}
					{visiteur && (
						<p class="message" id="carton-autre" hidden>
							Un autre carton commencé sur cet appareil vous attend.{" "}
							<a href={REPRENDRE}>Le reprendre</a>. Si vous continuez ici, celui-ci le remplacera.
						</p>
					)}
					{neuf && !visiteur && <CartonEnAttente />}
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
					{reprise && (
						<p class="message">
							Le style et les textes de «&nbsp;{reprise}&nbsp;» sont repris. Choisissez une photo,
							puis écrivez les noms, la date et le lieu du nouvel événement.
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

					<fieldset class="grille votre-fete">
						<legend>Votre fête</legend>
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
					</fieldset>

					{!aCouverture(e) && (
						<>
							<ChoixPhoto
								e={e}
								envoi={visiteur ? "/evenements/detourer" : `${adresse}/portrait`}
								comprise={comprise}
								grille={grille}
								erreur={erreurs["portrait"] ?? erreurs["modele"]}
							/>
							<ChoixPage e={e} />
						</>
					)}
					{aCouverture(e) && (
						<>
							<input type="hidden" name="modele" value={e.modele} />
							<PhotoGardee e={e} />
						</>
					)}
					<TextesPage />
					{album && (
						<ChoixGalerie
							album={album}
							envoi={modifier ? `${adresse}/galerie/attente` : `${adresse}/galerie`}
							titre={e.galerie_titre}
							comprise={!modifier || peut(e, "galerie")}
							erreur={erreurs["galerie"]}
						/>
					)}

					<fieldset class="grille">
						<legend>Le texte du carton</legend>
						<Champ
							nom="age"
							label="Âge ou nombre d'années"
							type="number"
							inputmode="numeric"
							min={1}
							max={999}
							value={e.age || ""}
							erreur={erreurs["age"]}
							aide="Facultatif. La première page peut le montrer en grand."
						/>
						<Champ
							nom="surtitre"
							label="Qui invite"
							value={e.surtitre}
							maxlength={90}
							erreur={erreurs["surtitre"]}
							placeholder="Les familles Mballa et Diop"
						/>
						<Champ
							nom="titre"
							label="Noms ou titre"
							large
							value={e.titre}
							maxlength={60}
							erreur={erreurs["titre"]}
							required
							placeholder="Aïcha & Samuel"
						/>
						{zone(
							"phrase",
							"Phrase d'invitation",
							2,
							160,
							"Vos invités la lisent juste sous la première page, avec « Qui invite ».",
						)}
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
							placeholder="Domaine des Manguiers"
						/>
					</fieldset>

					<fieldset>
						<legend>Les couleurs et l'écriture</legend>
						<div class="pile">
							<Choix nom="palette" choisi={nomPalette(style)}>
								<Palettes s={style} origine="Celles de la page">
									<label data-tiree="fonce" hidden>
										<input type="radio" name="palette" value="fonce" />
										<span class="teintes">Aa</span>
										De ma photo
									</label>
									<label data-tiree="clair" hidden>
										<input type="radio" name="palette" value="clair" />
										<span class="teintes">Aa</span>
										De ma photo, en clair
									</label>
								</Palettes>
								<MesCouleurs couleurs={style.couleurs ?? corriger(allure(e).variante)} />
							</Choix>
							<Choix
								nom="ecriture"
								choisi={style.ecriture ? ECRITURES[style.ecriture].nom : "Écriture de la page"}
							>
								<Ecritures
									choisie={style.ecriture}
									texte={e.titre || "Aïcha & Samuel"}
									origine="Celle de la page"
								/>
							</Choix>
						</div>
						{modifier && (
							<p>
								Animations, ordre des rubriques, place des photos&nbsp;:{" "}
								<a href={`${adresse}/style`}>Personnaliser le style</a>
							</p>
						)}
					</fieldset>

					<ChoixPolices s={style} />

					<fieldset>
						<legend>L'ouverture</legend>
						<p>
							Ce que vos invités touchent pour découvrir le carton.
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
							aide="Facultatif. Sans lui, le plan montre ce que Google trouve pour ce lieu."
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

					<Temoins s={style} montre={ton(e) === "hommage"} erreur={erreurs["temoignages"]} />

					{!modifier && <input type="hidden" name="nombre" value={nombre ?? ""} />}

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
								{studio
									? "Enregistrer dans le brouillon"
									: modifier
										? "Enregistrer"
										: "Enregistrer et voir mon invitation"}
							</button>
							<a href={visiteur ? "/" : adresse}>Annuler</a>
						</div>
					</div>
				</form>
				<aside aria-label="Aperçu du carton">
					<div id="apercu">
						<Apercu e={e} />
					</div>
				</aside>
			</div>{" "}
			{!comprise && (
				<FenetrePhoto grille={grille}>
					<button class="bouton" form="editeur" name="photo" value="1">
						Garder ma photo
					</button>
					<button class="lien" form="editeur" name="photo" value="0">
						Continuer sans photo, gratuitement
					</button>
				</FenetrePhoto>
			)}
			<Atelier />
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
