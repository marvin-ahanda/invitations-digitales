import { FUSEAUX, programme, TYPES } from "../modele.ts";
import type { Etape, Evenement } from "../modele.ts";
import type { Erreurs } from "../saisie.ts";
import { THEMES } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { Champ, Page } from "./page.tsx";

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

export function Editeur({ e, erreurs = {} }: { e: Evenement; erreurs?: Erreurs }) {
	const etapes = programme(e),
		modifier = !!e.code;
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
		<Page titre={modifier ? "Modifier le carton" : "Nouveau carton"} scripts={["editeur"]}>
			<div class="editeur">
				<form
					method="post"
					enctype="multipart/form-data"
					id="editeur"
					novalidate
					data-phrases={JSON.stringify(
						Object.fromEntries(Object.entries(TYPES).map(([c, t]) => [c, t.phrase])),
					)}
				>
					<h1>{modifier ? "Modifier le carton" : "Nouveau carton"}</h1>
					{Object.keys(erreurs).length > 0 && (
						<p class="message erreur" role="alert">
							Rien n'est enregistré : corrigez les champs signalés.
						</p>
					)}

					<fieldset class="modeles">
						<legend>Le décor</legend>
						{Object.entries(THEMES).map(([cle, t]) => (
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

					<fieldset class="grille">
						<legend>Le texte du carton</legend>
						<Champ nom="type" label="Type d'événement" erreur={erreurs["type"]}>
							<select id="type" name="type">
								{Object.entries(TYPES).map(([c, t]) => (
									<option value={c} selected={e.type === c}>
										{t.nom}
									</option>
								))}
							</select>
						</Champ>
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
							placeholder="Domaine des Manguiers"
						/>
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
							nom="tenue"
							label="Tenue"
							value={e.tenue}
							maxlength={120}
							erreur={erreurs["tenue"]}
							placeholder="Blanc et or"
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
						<Champ
							nom="photo"
							label="Photo"
							large
							type="file"
							accept="image/jpeg,image/png,image/webp"
							erreur={erreurs["photo"]}
						/>
						{e.photo_version && (
							<label class="case large">
								<input type="checkbox" name="retirer_photo" value="1" /> Retirer la photo actuelle
							</label>
						)}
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

					<div class="actions">
						<button class="bouton">Enregistrer</button>
						<a href={modifier ? `/evenements/${e.code}` : "/evenements"}>Annuler</a>
					</div>
				</form>
				<aside aria-label="Aperçu du carton">
					<div id="apercu">
						<Carte e={{ ...e, titre: e.titre || "Vos noms", lieu: e.lieu || "Votre lieu" }} />
					</div>
				</aside>
			</div>
		</Page>
	);
}
