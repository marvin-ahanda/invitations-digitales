/** Gérer un carton à plusieurs : l'équipe, le lien de chacun, ce qu'il a fait, et son arrivée. */
import { nomsEquipe } from "../acces.ts";
import type { Action, Gere, LigneJournal } from "../acces.ts";
import type { Invitation } from "../auxiliaires.tsx";
import {
	dateLongue,
	format,
	heureLongue,
	jour,
	lienWhatsapp,
	numeroWhatsapp,
	titreComplet,
} from "../modele.ts";
import type { Evenement } from "../modele.ts";
import type { Erreurs } from "../saisie.ts";
import { Carrousel } from "./carrousel.tsx";
import { Carte } from "./carte.tsx";
import { Champ, Page, Simple } from "./page.tsx";

export interface Auxiliaire {
	id: number;
	jeton: string;
	nom: string;
	telephone: string;
	rejoint_le: number | null;
	vu_le: number | null;
	appareils: number;
}

const initiale = (nom: string) => String.fromCodePoint(nom.codePointAt(0) ?? 32).toUpperCase();
/** « Paul, Marie et Rose », ou « Paul, Marie et 4 autres ». */
function enumerer(noms: Array<string>): string {
	const tous = noms.length > 4 ? [...noms.slice(0, 3), `${noms.length - 3} autres`] : noms;
	return tous.length > 1 ? `${tous.slice(0, -1).join(", ")} et ${tous.at(-1)}` : (tous[0] ?? "");
}

/** Sur la page du carton : qui le gère. C'est d'ici que le créateur ajoute ses auxiliaires. */
export function Equipe({ e }: { e: Gere }) {
	const auxiliaires = nomsEquipe(e),
		autres = auxiliaires.filter((n) => n !== e.auxiliaire),
		pastilles = [e.createur, ...auxiliaires].slice(0, 5);
	return (
		<div class="equipe">
			<span class="pastilles" aria-hidden="true">
				{pastilles.map((n) => (
					<span>{initiale(n)}</span>
				))}
				{!auxiliaires.length && <span class="libre">+</span>}
			</span>
			<p>
				{e.auxiliaire_id ? (
					<>
						<b>{e.createur} vous a confié ce carton.</b>
						{autres.length > 0 && ` Vous le gérez aussi avec ${enumerer(autres)}.`}
					</>
				) : auxiliaires.length ? (
					<b>Vous gérez ce carton avec {enumerer(auxiliaires)}.</b>
				) : (
					<>
						<b>Faites-vous aider.</b> Un auxiliaire gère ce carton avec vous : les invités, les
						réponses, l'accueil.
					</>
				)}
			</p>
			<a
				class={auxiliaires.length ? "bouton petit second" : "bouton petit"}
				href={`/evenements/${e.code}/auxiliaires`}
			>
				{e.auxiliaire_id
					? "Qui a fait quoi"
					: auxiliaires.length
						? "Gérer les auxiliaires"
						: "Ajouter un auxiliaire"}
			</a>
		</div>
	);
}

/** Message du créateur à son auxiliaire. Ni « tu » ni « vous » : on ne sait pas comment ils se parlent. */
const messageLien = (e: Evenement, nom: string, lien: string) =>
	`Bonjour ${nom},\n\nVoici un lien pour gérer avec moi l'invitation « ${titreComplet(e)} », ${dateLongue(e.date)} :\n${lien}\n\nIl s'ouvre sans mot de passe. Il est personnel, merci de ne pas le partager.`;

const EN_LIGNE = 10 * 60_000;
function presence(a: Auxiliaire): { texte: string; enLigne: boolean } {
	if (!a.rejoint_le || !a.vu_le) {
		return { texte: "N'a pas encore ouvert son lien", enLigne: false };
	}
	const ecart = Date.now() - a.vu_le,
		minutes = Math.round(ecart / 60_000),
		heures = Math.round(minutes / 60),
		jours = Math.round(heures / 24);
	if (a.appareils && ecart < EN_LIGNE) {
		return { texte: "En ligne", enLigne: true };
	}
	const quand =
		minutes < 1
			? "à l'instant"
			: `il y a ${minutes < 60 ? `${minutes} min` : heures < 24 ? `${heures} h` : `${jours} jour${jours > 1 ? "s" : ""}`}`;
	return { texte: `Dernière visite ${quand}`, enLigne: false };
}

const Membre = ({ e, a, origine }: { e: Gere; a: Auxiliaire; origine: string }) => {
	const { texte, enLigne } = presence(a),
		lien = `${origine}/auxiliaire/${a.jeton}`,
		adresse = `/evenements/${e.code}/auxiliaires/${a.id}`;
	return (
		<li id={`a${a.id}`}>
			<span class="pastille" aria-hidden="true">
				{initiale(a.nom)}
			</span>
			<div>
				<b>{a.nom}</b>
				<small class={enLigne ? "en-ligne" : undefined}>
					{texte}
					{a.appareils > 1 && `, sur ${a.appareils} appareils`}
				</small>
			</div>
			{a.jeton && (
				<div class="son-lien">
					<label class="champ">
						<span>Son lien personnel</span>
						<input value={lien} readonly />
					</label>
					<div class="outils">
						<a
							class={a.rejoint_le ? "bouton petit whatsapp" : "bouton petit"}
							href={lienWhatsapp(
								numeroWhatsapp(a.telephone, e.indicatif),
								messageLien(e, a.nom, lien),
							)}
							target="_blank"
							rel="noopener noreferrer"
						>
							Envoyer sur WhatsApp
						</a>
						<button type="button" class="bouton petit second" data-copier={lien}>
							Copier le lien
						</button>
					</div>
					<details>
						<summary>Changer son lien ou retirer son accès</summary>
						<form method="post" action={`${adresse}/lien`}>
							<p>
								Téléphone perdu ? Lien parti trop loin ? L'ancien lien cesse de marcher, et vous
								envoyez le nouveau.
							</p>
							<button class="bouton petit second">Changer le lien</button>
						</form>
						<form method="post" action={`${adresse}/retirer`}>
							<p>{a.nom} n'aura plus accès à ce carton. Ce qui est déjà fait reste en place.</p>
							<button class="bouton petit rouge">Retirer {a.nom}</button>
						</form>
					</details>
				</div>
			)}
		</li>
	);
};

/** Ce que dit le journal, au singulier et au pluriel. */
const GESTES: Record<Action, [un: string, plusieurs: string]> = {
	rejoint: ["lien ouvert", "lien ouvert"],
	carton: ["carton modifié", "carton modifié # fois"],
	publie: ["carton mis en ligne", "carton mis en ligne # fois"],
	depublie: ["carton dépublié", "carton dépublié # fois"],
	photo: ["photo demandée", "photo demandée"],
	galerie: ["galerie modifiée", "galerie modifiée # fois"],
	style: ["a changé le style du carton", "a changé le style du carton"],
	tables: ["plan de table modifié", "plan de table modifié # fois"],
	version: ["nouvelle version examinée", "nouvelle version examinée # fois"],
	ajout: ["1 invité ajouté", "# invités ajoutés"],
	modif: ["1 invité modifié", "# invités modifiés"],
	retrait: ["1 invité retiré", "# invités retirés"],
	envoi: ["1 invitation envoyée", "# invitations envoyées"],
	entree: ["1 personne accueillie", "# personnes accueillies"],
	livre: ["livre d'or mis à jour", "livre d'or mis à jour # fois"],
	merci: ["1 remerciement envoyé", "# remerciements envoyés"],
	supprime: ["événement supprimé", "événement supprimé"],
};
/** « Carton modifié, 3 invités ajoutés » : du plus récent au plus ancien. */
const phrase = (gestes: Array<LigneJournal>) =>
	gestes
		.map(
			(l) =>
				GESTES[l.action][l.nombre > 1 ? 1 : 0].replace("#", String(l.nombre)) +
				(l.noms && ` (${l.noms})`),
		)
		.join(", ")
		.replace(/^./u, (lettre) => lettre.toUpperCase());

function Journal({ e, lignes }: { e: Gere; lignes: Array<LigneJournal> }) {
	const NOMS_JOURS: Record<string, string> = {
		[jour(0, e.fuseau)]: "Aujourd'hui",
		[jour(-1, e.fuseau)]: "Hier",
	};
	const heure = format("en-GB", { timeZone: e.fuseau, hour: "2-digit", minute: "2-digit" });
	const qui = (auteur: string) => (auteur === (e.auxiliaire ?? "") ? "Vous" : auteur || e.createur);
	return (
		<div class="journal">
			<h2>Qui a fait quoi</h2>
			{[...Map.groupBy(lignes, (l) => l.jour)].map(([date, duJour]) => (
				<>
					<h3>{NOMS_JOURS[date] ?? dateLongue(date)}</h3>
					<ul>
						{[...Map.groupBy(duJour, (l) => l.auteur)].map(([auteur, gestes]) => (
							<li>
								<b>{qui(auteur)}</b>
								<span>{phrase(gestes)}</span>
								<small>{heureLongue(heure.format(gestes[0].le))}</small>
							</li>
						))}
					</ul>
				</>
			))}
			{!lignes.length && (
				<p class="vide">
					Chaque ajout d'invité, chaque envoi et chaque modification du carton s'affichera ici, avec
					le nom de son auteur.
				</p>
			)}
		</div>
	);
}

export const Auxiliaires = ({
	e,
	equipe,
	journal,
	origine,
	max,
	valeurs,
	erreurs,
}: {
	e: Gere;
	equipe: Array<Auxiliaire>;
	journal: Array<LigneJournal>;
	origine: string;
	max: number;
	valeurs: { nom: string; telephone: string };
	erreurs: Erreurs;
}) => {
	const createur = !e.auxiliaire_id;
	return (
		<Page titre="Auxiliaires" scripts={["gestion"]}>
			<section class="contenu auxiliaires">
				<div>
					<p class="retour">
						<a href={`/evenements/${e.code}`}>{e.titre}</a>
					</p>
					<h1>Auxiliaires</h1>
					{createur ? (
						<p>
							Vos auxiliaires gèrent ce carton avec vous, chacun depuis son téléphone : ils
							modifient le carton, ajoutent et relancent les invités, suivent les réponses et les
							accueillent le jour J.
						</p>
					) : (
						<p>Ceux qui gèrent ce carton avec {e.createur}, et ce que chacun a fait.</p>
					)}
					{createur && equipe.length < max && (
						<form method="post">
							<fieldset class="pile">
								<legend>Ajouter un auxiliaire</legend>
								<Champ
									nom="nom"
									label="Son nom"
									value={valeurs.nom}
									erreur={erreurs["nom"]}
									required
									maxlength={100}
									autocomplete="off"
								/>
								<Champ
									nom="telephone"
									label="Son numéro WhatsApp"
									type="tel"
									value={valeurs.telephone}
									erreur={erreurs["telephone"]}
									maxlength={30}
									autocomplete="off"
									aide="Facultatif. Sans numéro, WhatsApp vous laisse choisir le contact."
								/>
								<button class="bouton">Créer son lien</button>
							</fieldset>
						</form>
					)}
					{createur && (
						<small>
							Un auxiliaire ne peut ni en ajouter ni en retirer d'autres. S'il supprime l'événement,
							vous pouvez le restaurer.
						</small>
					)}
				</div>
				<div>
					<ul class="membres">
						<li>
							<span class="pastille createur" aria-hidden="true">
								{initiale(e.createur)}
							</span>
							<div>
								<b>{createur ? `${e.createur} (vous)` : e.createur}</b>
								<small>A créé ce carton</small>
							</div>
						</li>
						{equipe.map((a) => (
							<Membre e={e} a={a} origine={origine} />
						))}
					</ul>
					{createur && equipe.length >= max && (
						<p>{max} auxiliaires au maximum. Retirez-en un pour en ajouter un autre.</p>
					)}
					{equipe.length + journal.length > 0 && <Journal e={e} lignes={journal} />}
				</div>
			</section>
		</Page>
	);
};

/** Première ouverture du lien. L'aperçu montré par WhatsApp vient d'ici. */
export const Bienvenue = ({
	a,
	plein,
	origine,
}: {
	a: Invitation;
	plein: boolean;
	origine: string;
}) => {
	const titre = `${a.createur} vous confie son carton`;
	return (
		<Page
			titre={titre}
			tete={
				<>
					<meta property="og:title" content={titre} />
					<meta
						property="og:description"
						content={`${titreComplet(a)}, ${dateLongue(a.date)}. Le lien s'ouvre sans mot de passe.`}
					/>
					<meta
						property="og:image"
						content={
							a.publie
								? `${origine}/i/${a.code}/apercu.jpg?v=${a.modifie_le}`
								: `${origine}/partage.jpg`
						}
					/>
				</>
			}
		>
			<div class="seuil">
				<Carrousel />
				<section class="etroit bienvenue">
					<p>Bonjour {a.auxiliaire},</p>
					<h1>{titre}</h1>
					<div class="confie">
						{/* La photo d'un brouillon ne se montre qu'à ceux qui le gèrent déjà. */}
						<Carte e={a.publie ? a : { ...a, calque_id: null, couverture_id: null }} mini />
						<div>
							<h2>{a.titre}</h2>
							<p>{dateLongue(a.date)}</p>
							<ul class="inclus">
								<li>Modifier le carton</li>
								<li>Inviter et relancer</li>
								<li>Suivre les réponses</li>
								<li>Accueillir le jour J</li>
							</ul>
						</div>
					</div>
					{plein ? (
						<p class="message erreur" role="alert">
							Ce lien est déjà ouvert sur {a.appareils} appareils. Demandez-en un nouveau à{" "}
							{a.createur}.
						</p>
					) : (
						<form method="post" class="pile">
							<button class="bouton">Ouvrir le carton</button>
						</form>
					)}
					<small>
						Sans compte ni mot de passe. Ce lien est à vous : ne le transmettez à personne.
					</small>
				</section>
			</div>
		</Page>
	);
};

export const LienPerime = () => (
	<Simple titre="Ce lien ne marche plus">
		<p>
			Il a été remplacé ou retiré par la personne qui vous a confié son carton. Demandez-lui un
			nouveau lien.
		</p>
	</Simple>
);
