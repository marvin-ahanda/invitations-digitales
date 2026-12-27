/** Le formulaire d'une création : une étape à la fois avec public/js/creations.js, tout d'un coup sans lui. */
import {
	aPartirDe,
	ETAPES_BRIEF,
	EVALUATION,
	FORMATS_ACCEPTES,
	MAX_TEXTE,
	OFFRES,
	SUR_DEVIS,
	TYPES,
} from "../creations/offres.ts";
import type { Genre, Offre, Question, Vente } from "../creations/offres.ts";
import type { Child } from "hono/jsx";
import { liste, texte } from "../saisie.ts";
import type { Erreurs, Formulaire } from "../saisie.ts";
import { ChampWhatsapp } from "./compte.tsx";
import { StyleCreations, VueStyle } from "./creations.tsx";
import { Champ, Page } from "./page.tsx";

const Faute = ({ erreur, nom }: { erreur: string | undefined; nom: string }) =>
	erreur ? (
		<p class="erreur-champ" id={`${nom}-erreur`}>
			{erreur}
		</p>
	) : null;

/** Une question et ses réponses à toucher. « autre » ouvre un champ pour préciser. */
function Reponses({
	nom,
	q,
	v,
	erreurs,
	images,
}: {
	nom: string;
	q: Question;
	v: Formulaire;
	erreurs: Erreurs;
	images: Record<string, string>;
}) {
	const pris = q.plusieurs ? liste(v, `${nom}[]`) : [texte(v, nom)],
		detaillees = Object.values(q.choix!).some((c) => c.detail);
	return (
		<div
			class={`question large${q.images ? " en-images" : detaillees ? " detaillee" : ""}`}
			role={q.plusieurs ? "group" : "radiogroup"}
			aria-labelledby={`q-${nom}`}
			data-question={q.nom}
			data-une={q.plusieurs && q.requis ? "" : undefined}
		>
			<p class="etiquette" id={`q-${nom}`}>
				{q.nom}
				{!q.requis && <small> Facultatif</small>}
			</p>
			{q.aide && <small>{q.aide}</small>}
			<div class="reponses-a-toucher">
				{Object.entries(q.choix!).map(([cle, c]) => (
					<label>
						<input
							type={q.plusieurs ? "checkbox" : "radio"}
							name={q.plusieurs ? `${nom}[]` : nom}
							value={cle}
							checked={pris.includes(cle)}
							required={!q.plusieurs && q.requis}
							data-exigeant={c.exigeant && ""}
						/>
						<span>
							{q.images && <VueStyle cle={cle} images={images} />}
							<b>{c.nom}</b>
							{c.detail && <small>{c.detail}</small>}
						</span>
					</label>
				))}
			</div>
			{q.choix!["autre"] && (
				<input
					class="precision"
					name={`${nom}_autre`}
					aria-label={`${q.nom} : précisez`}
					placeholder="Précisez"
					maxlength={120}
					value={texte(v, `${nom}_autre`)}
				/>
			)}
			<Faute erreur={erreurs[nom]} nom={nom} />
		</div>
	);
}
/** Une question du brief : des réponses à toucher, un nombre ou un texte libre. */
function UneQuestion(p: Parameters<typeof Reponses>[0]) {
	const { nom, q, v, erreurs } = p,
		commun = { nom, label: q.nom, erreur: erreurs[nom], "data-question": q.nom },
		aide = q.aide ?? (q.requis || q.jusqua ? undefined : "Facultatif");
	if (q.choix) {
		return <Reponses {...p} />;
	}
	if (q.jusqua) {
		return (
			<Champ
				{...commun}
				type="number"
				inputmode="numeric"
				min={0}
				max={q.jusqua}
				placeholder="0"
				value={texte(v, nom)}
			/>
		);
	}
	return q.lignes === 1 ? (
		<Champ
			{...commun}
			large
			value={texte(v, nom)}
			maxlength={120}
			placeholder={q.exemple}
			{...(aide ? { aide } : null)}
		/>
	) : (
		<Champ nom={nom} label={q.nom} erreur={erreurs[nom]} large {...(aide ? { aide } : null)}>
			<textarea
				id={nom}
				name={nom}
				rows={q.lignes}
				maxlength={MAX_TEXTE}
				placeholder={q.exemple}
				required={q.requis}
				data-question={q.nom}
				aria-invalid={erreurs[nom] ? "true" : undefined}
			>
				{texte(v, nom)}
			</textarea>
		</Champ>
	);
}

interface Etape {
	titre: string;
	texte: string;
	/** À quelle prestation elle appartient, dans un pack. */
	genre?: Genre;
	corps: Child;
}

export function PageDemande({
	offre,
	vente,
	v,
	erreurs = {},
	images,
	carton,
	envoi,
	connecte,
}: {
	offre: Offre;
	vente: Vente;
	/** Ce qui est déjà rempli : le compte et le carton d'où l'on vient, ou l'envoi refusé. */
	v: Formulaire;
	erreurs?: Erreurs;
	images: Record<string, string>;
	carton: { code: string; titre: string } | null;
	envoi: string;
	connecte: boolean;
}) {
	const o = OFFRES[offre],
		refuse = Object.keys(erreurs).length > 0;
	const etapes: Array<Etape> = [
		{
			titre: "Votre événement",
			texte: "L'essentiel, pour nous mettre dans l'ambiance.",
			corps: (
				<>
					<Reponses
						nom="type"
						q={{
							nom: "Type d'événement",
							requis: true,
							choix: Object.fromEntries(
								Object.entries(TYPES[offre]).map(([cle, nom]) => [cle, { nom }]),
							),
						}}
						v={{ ...v, type_autre: v["nom_type"] ?? "" }}
						erreurs={{ type: erreurs["type"] ?? erreurs["nom_type"] ?? "" }}
						images={images}
					/>
					<Champ
						nom="noms"
						label="Nom de la personne ou des personnes"
						data-question="Pour"
						large
						required
						maxlength={120}
						placeholder="Ornella & Hervé"
						value={texte(v, "noms")}
						erreur={erreurs["noms"]}
					/>
					<Champ
						nom="date"
						label="Date de l'événement"
						data-question="Date"
						type="date"
						value={texte(v, "date")}
						erreur={erreurs["date"]}
						aide="Si vous la connaissez déjà."
					/>
					<Champ
						nom="description"
						label="Décrivez l'événement en quelques mots"
						large
						erreur={erreurs["description"]}
						aide="Facultatif"
					>
						<textarea
							id="description"
							name="description"
							rows={3}
							maxlength={MAX_TEXTE}
							data-question="L'événement"
							placeholder="Un mariage en plein air à Kribi, 150 invités, ambiance chic et familiale."
						>
							{texte(v, "description")}
						</textarea>
					</Champ>
				</>
			),
		},
		...o.genres.flatMap((g) =>
			ETAPES_BRIEF[g].map((x) => ({
				titre: x.titre,
				texte: x.texte,
				genre: g,
				corps: (
					<>
						{Object.entries(x.questions).map(([cle, q]) => (
							<UneQuestion
								nom={`${g}_${cle}`}
								q={
									// Dans un pack, la musique est déjà commandée.
									offre === "pack" && cle === "options"
										? {
												...q,
												choix: Object.fromEntries(
													Object.entries(q.choix!).filter(([c]) => c !== "musique"),
												),
											}
										: q
								}
								v={v}
								erreurs={erreurs}
								images={images}
							/>
						))}
						{offre === "video" && x.questions["options"] && (
							<p class="message large" data-si-musique hidden>
								Le Pack Immersion réunit la vidéo et sa musique dans un seul devis.{" "}
								<a href="/creations/pack/commander">Passer au pack</a>. Vos réponses sont gardées.
							</p>
						)}
						{x.questions["photos"] && (
							<p class="large note-fichiers">
								Rien à envoyer maintenant. Après votre demande, un bouton ouvre WhatsApp avec votre
								numéro de commande. {FORMATS_ACCEPTES}
							</p>
						)}
					</>
				),
			})),
		),
		{
			titre: "Vos coordonnées",
			texte: "Pour vous envoyer le devis, puis votre création.",
			corps: (
				<>
					<Champ
						nom="client"
						label="Nom complet"
						data-question="Nom"
						required
						maxlength={120}
						autocomplete="name"
						value={texte(v, "client")}
						erreur={erreurs["client"]}
					/>
					<ChampWhatsapp
						valeur={texte(v, "telephone")}
						erreur={erreurs["telephone"]}
						aide="Votre création y arrivera. Hors du Cameroun, commencez par + et l'indicatif."
					/>
					<Champ
						nom="email"
						label="E-mail"
						type="email"
						data-question="E-mail"
						autocomplete="email"
						value={texte(v, "email")}
						erreur={erreurs["email"]}
						aide="Facultatif"
					/>
					<Champ
						nom="ville"
						label="Ville"
						data-question="Ville"
						required
						maxlength={80}
						autocomplete="address-level2"
						value={texte(v, "ville")}
						erreur={erreurs["ville"]}
					/>
					<Champ
						nom="pays"
						label="Pays"
						data-question="Pays"
						required
						maxlength={80}
						autocomplete="country-name"
						value={texte(v, "pays") || "Cameroun"}
						erreur={erreurs["pays"]}
					/>
				</>
			),
		},
		{
			titre: "Votre demande",
			texte: "Relisez, puis envoyez. Touchez une étape pour la corriger.",
			corps: (
				<>
					<dl class="recapitulatif large" data-recapitulatif />
					<p class="message large" data-evaluation hidden>
						{EVALUATION}
					</p>
					<div class="depart large">
						<p>
							<b>{o.nom}</b>
							<strong>{aPartirDe(vente[offre].prix)}</strong>
						</p>
						<p>{SUR_DEVIS}</p>
					</div>
					<div class="large">
						<label class="case">
							<input
								type="checkbox"
								name="conditions"
								value="1"
								required
								checked={texte(v, "conditions") === "1"}
							/>
							<span>
								J'accepte les{" "}
								<a href="/conditions#creations" target="_blank" rel="noopener">
									conditions générales
								</a>
								<small>Rien n'est payé maintenant. Le devis viendra d'abord.</small>
							</span>
						</label>
						<Faute erreur={erreurs["conditions"]} nom="conditions" />
					</div>
				</>
			),
		},
	];
	return (
		<Page titre={o.bouton} scripts={["creations"]} tete={<StyleCreations />}>
			<section class="contenu demande-creation">
				<div>
					<p class="retour">
						<a href={offre === "pack" ? "/creations" : `/creations/${offre}`}>{o.nom}</a>
					</p>
					<h1>{o.bouton}</h1>
					<p class="prix-depart">
						{aPartirDe(vente[offre].prix)}
						<span>, sur devis</span>
					</p>
					{carton && (
						<p class="depuis-carton">
							Pour votre carton <b>{carton.titre}</b>
						</p>
					)}
				</div>
				{refuse && (
					<p class="message erreur" role="alert">
						{erreurs["_"] ?? "Il manque quelque chose. Les points à revoir sont signalés en rouge."}
					</p>
				)}
				<form
					method="post"
					action={`/creations/${offre}/commander`}
					data-demande
					data-refus={refuse ? "" : undefined}
					data-connecte={connecte ? "" : undefined}
				>
					<input type="hidden" name="envoi" value={envoi} />
					{carton && <input type="hidden" name="carton" value={carton.code} />}
					<ol class="pas" hidden>
						{etapes.map((x, n) => (
							<li>
								<button type="button" data-pas={n}>
									<i>{n + 1}</i>
									<span>{x.titre}</span>
								</button>
							</li>
						))}
					</ol>
					{etapes.map((x, n) => (
						<fieldset class="grille" data-etape={x.titre}>
							<legend tabindex={-1}>{x.titre}</legend>
							<p class="large">
								{offre === "pack" && x.genre && (
									<span class="etiquette-etat">{OFFRES[x.genre].nom}</span>
								)}{" "}
								{x.texte}
							</p>
							{x.corps}
							<div class="large pied-etape">
								{n > 0 && (
									<button type="button" class="bouton second" data-aller="-1" hidden>
										Retour
									</button>
								)}
								{n < etapes.length - 1 ? (
									<button type="button" class="bouton" data-aller="1" hidden>
										Continuer
									</button>
								) : (
									<button class="bouton">
										{connecte ? o.envoyer : "Créer mon compte et envoyer"}
									</button>
								)}
							</div>
						</fieldset>
					))}
					<p class="brouillon" data-brouillon hidden>
						Vos réponses restent sur cet appareil jusqu'à l'envoi.{" "}
						<button type="button" class="lien" data-effacer>
							Tout effacer
						</button>
					</p>
				</form>
			</section>
		</Page>
	);
}
