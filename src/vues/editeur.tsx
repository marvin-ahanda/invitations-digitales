import type { Modele } from "../exemples.ts";
import { COULEURS, FUSEAUX, IDEES_THEME, MAX_COULEURS, programme, TYPES } from "../modele.ts";
import type { Etape, Evenement } from "../modele.ts";
import { CLES, lireOuverture, Ouverture } from "../ouvertures/index.tsx";
import type { Erreurs } from "../saisie.ts";
import { THEMES } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { Champ, Page } from "./page.tsx";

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

/** Le carton et, repliée à côté, la scène de l'invité : public/js/editeur.js la joue. */
export function Apercu({ e }: { e: Evenement }) {
	const x = { ...e, titre: e.titre || "Vos noms", lieu: e.lieu || "Votre lieu" };
	if (e.type === "autre" && !e.nom_type) {
		x.nom_type = "Votre événement";
	}
	return (
		<>
			<Carte e={x} />
			<template>
				<Ouverture e={x} invite={{ nom: "Nom de l'invité", jeton: "" }} />
			</template>
		</>
	);
}

export function Editeur({
	e,
	erreurs = {},
	modele,
}: {
	e: Evenement;
	erreurs?: Erreurs;
	/** Le modèle de l'accueil dont part ce carton : ses textes servent d'exemples dans les champs vides. */
	modele?: Modele;
}) {
	const etapes = programme(e),
		modifier = !!e.code;
	// Le décor choisi vient en premier : on le voit sans chercher.
	const decors = Object.entries(THEMES).toSorted(
		([a], [b]) => Number(e.modele.startsWith(`${b}-`)) - Number(e.modele.startsWith(`${a}-`)),
	);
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
			scripts={["editeur"]}
			tete={<link rel="stylesheet" href="/ouvertures.css" />}
		>
			<div class="editeur">
				<form
					method="post"
					id="editeur"
					novalidate
					data-phrases={JSON.stringify(
						Object.fromEntries(Object.entries(TYPES).map(([c, t]) => [c, t.phrase])),
					)}
				>
					<h1>{modifier ? "Modifier le carton" : "Nouveau carton"}</h1>
					{modele && (
						<p class="message">
							Vous partez du modèle «&nbsp;{modele.e.titre}&nbsp;». Mettez vos noms, votre date et
							votre lieu. Le décor, l'ouverture et les textes se changent aussi.
						</p>
					)}
					{Object.keys(erreurs).length > 0 && (
						<p class="message erreur" role="alert">
							Rien n'est enregistré : corrigez les champs signalés.
						</p>
					)}

					<fieldset class="modeles">
						<legend>Le décor</legend>
						{decors.map(([cle, t]) => (
							<div>
								<p>{t.nom}</p>
								{Object.entries(t.variantes).map(([c, v]) => (
									<label title={`${t.nom} ${v.nom}`}>
										<input
											type="radio"
											name="modele"
											value={`${cle}-${c}`}
											checked={e.modele === `${cle}-${c}`}
										/>
										<img
											src={`/decors/${cle}-${c}-mini.webp`}
											alt={v.nom}
											width="360"
											height="640"
											loading="lazy"
										/>
									</label>
								))}
							</div>
						))}
						{erreurs["modele"] && <p class="erreur-champ">{erreurs["modele"]}</p>}
					</fieldset>

					<fieldset class="ouvertures">
						<legend>L'ouverture</legend>
						<p>
							Ce que vos invités touchent pour découvrir le carton.
							<span class="conseil">
								{" "}
								Pour un hommage, l'enveloppe, la porte, le livre et la fleur restent les plus
								sobres.
							</span>
						</p>
						{CLES.map((cle) => (
							<div>
								<input
									type="radio"
									id={`ouverture-${cle}`}
									name="ouverture"
									value={cle}
									checked={e.ouverture === cle}
								/>
								<div class="vitrine" inert>
									<Ouverture e={{ ...e, ouverture: cle }} invite={null} marque={`-${cle}`} />
								</div>
								<label for={`ouverture-${cle}`}>{lireOuverture(cle).nom}</label>
							</div>
						))}
						<div class="essayer">
							<button type="button" class="bouton second" id="essayer">
								Essayer comme un invité
							</button>
						</div>
						{erreurs["ouverture"] && <p class="erreur-champ">{erreurs["ouverture"]}</p>}
					</fieldset>

					<fieldset class="grille">
						<legend>Le texte du carton</legend>
						<Champ nom="type" label="Type d'événement" erreur={erreurs["type"]}>
							<select id="type" name="type">
								{Object.entries(TYPES).map(([c, t]) => (
									<option value={c} selected={e.type === c}>
										{c === "autre" ? "Autre : je le nomme moi-même" : t.nom}
									</option>
								))}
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
						<datalist id="noms-types">
							{NOMS_TYPES.map((x) => (
								<option value={x} />
							))}
						</datalist>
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
							{IDEES_THEME.map((x) => (
								<button
									type="button"
									class={x.sobre ? undefined : "festif"}
									data-couleurs={x.couleurs}
								>
									{x.nom}
								</button>
							))}
						</div>
						<div role="group" aria-labelledby="couleurs-titre">
							<p class="etiquette" id="couleurs-titre">
								Couleurs ({MAX_COULEURS} au maximum)
							</p>
							<div class="palette">
								{Object.entries(COULEURS).map(([c, x]) => (
									<label>
										<input
											type="checkbox"
											name="couleurs[]"
											value={c}
											checked={e.couleurs.split(",").includes(c)}
										/>
										<span style={`background:${x.teinte}`} />
										{x.nom}
									</label>
								))}
							</div>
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
								{Object.entries(FUSEAUX).map(([c, n]) => (
									<option value={c} selected={e.fuseau === c}>
										{n}
									</option>
								))}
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
								<small>Toute personne qui a le lien général peut s'inscrire elle-même.</small>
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
						{!modifier && (
							<p>
								Juste après, vous nous enverrez sur WhatsApp les photos et les vidéos qui serviront
								à créer votre carton.
							</p>
						)}
						<div class="actions">
							<button class="bouton">Enregistrer</button>
							<a href={modifier ? `/evenements/${e.code}` : "/evenements"}>Annuler</a>
						</div>
					</div>
				</form>
				<aside aria-label="Aperçu du carton">
					<div id="apercu">
						<Apercu e={e} />
					</div>
				</aside>
			</div>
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
