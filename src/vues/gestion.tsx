import { Activer } from "./alertes.tsx";
import { html } from "hono/html";
import type { Gere } from "../acces.ts";
import type { CreationLiee } from "../creations/base.ts";
import { enApercu, fcfa, illimite, peut } from "../forfaits.ts";
import type { Forfait } from "../forfaits.ts";
import {
	dateLongue,
	heureLongue,
	jour,
	lienWhatsapp,
	MES_IMAGES,
	titreComplet,
} from "../modele.ts";
import { parler } from "../livre.tsx";
import type { EtatLivre } from "../livre.tsx";
import type { Evenement, Invite, Ligne, Stats } from "../modele.ts";
import { MAX_CONTACTS } from "../saisie.ts";
import type { Erreurs, SaisieInvite } from "../saisie.ts";
import { Equipe } from "./auxiliaires.tsx";
import { Carte } from "./carte.tsx";
import { PanneauCreations, StyleCreations } from "./creations.tsx";
import { Depassement } from "./forfait.tsx";
import { CartonEnAttente } from "./editeur.tsx";
import { DemandeWhatsapp } from "./compte.tsx";
import type { Depasse } from "./forfait.tsx";
import { Champ, Page } from "./page.tsx";

export const s = (n: number) => (n > 1 ? "s" : "");
export const statut = (e: Pick<Evenement, "date" | "publie">) =>
	e.date < jour() ? "Terminé" : e.publie ? "En ligne" : "Brouillon";

/** Un carton de la liste : le sien, ou celui qu'un autre a confié. */
export type Confie = Evenement &
	Stats &
	Pick<Gere, "supprime_par" | "a_valider"> & { confie_par: string | null };

export const Tableau = ({ evenements }: { evenements: Array<Confie> }) => (
	<Page titre="Mes cartons" scripts={["reprise"]}>
		<section class="contenu">
			<div class="ligne">
				<h1>Mes cartons</h1>
				{evenements.length > 0 && (
					<a class="bouton" href="/evenements/nouveau">
						Nouveau carton
					</a>
				)}
			</div>
			<DemandeWhatsapp />
			<CartonEnAttente />
			{evenements.length ? (
				<ul class="cartons">
					{evenements.map((e, n) => (
						<li>
							<a href={`/evenements/${e.code}`}>
								<Carte e={e} mini leger={n > 2} />
								<div>
									<h2>{e.titre}</h2>
									<p>{dateLongue(e.date)}</p>
									{e.confie_par && <p>Confié par {e.confie_par}</p>}
									<p>
										{" "}
										{enApercu(e)
											? "Prenez votre forfait pour l'envoyer"
											: peut(e, "liste") || e.total
												? `${e.oui} réponse${s(e.oui)} positive${s(e.oui)} sur ${e.total} invité${s(e.total)}`
												: "Carton commun, à partager"}
									</p>
									{e.a_valider && (
										<p class="a-faire">
											{e.a_valider === "envoyee"
												? "Nouveau carton à valider"
												: "Nouveau carton à publier"}
										</p>
									)}
									<span class={statut(e) === "En ligne" ? "etiquette-etat oui" : "etiquette-etat"}>
										{e.supprime_par ? `Supprimé par ${e.supprime_par}` : statut(e)}
									</span>
								</div>
							</a>
						</li>
					))}
				</ul>
			) : (
				<div class="vide">
					<p>
						Votre premier carton prend quelques minutes : une photo, vos noms, une date et un lieu.
					</p>
					<a class="bouton" href="/evenements/nouveau">
						Créer mon premier carton
					</a>
				</div>
			)}
		</section>
	</Page>
);

const REPONSES = { attente: "En attente", oui: "Présent", non: "Absent" };
function etat(i: Ligne): string {
	if (i.reponse === "oui") {
		return i.places > 1 ? `Présent, ${i.presents} sur ${i.places}` : "Présent";
	}
	if (i.reponse === "non") {
		return "Absent";
	}
	return i.vu_le ? "Carton ouvert" : i.envoye_le ? "Envoyé" : "À envoyer";
}

/** Un invité de la liste. En gabarit et non en JSX : les 100 lignes d'une page demandent bien moins de calcul. */
const ligne = (e: Evenement, i: Ligne, lien: string) => {
	const adresse = `/evenements/${e.code}/invites/${i.id}`,
		details = [i.telephone, i.numero_table, i.places > 1 ? `${i.places} places` : ""];
	return html`<li>
		<div>
			<a href="${adresse}">${i.nom}</a>
			<small>${details.filter(Boolean).join(", ")}</small>
			${i.message && html`<q>${i.message}</q>`}
		</div>
		<span class="statut ${i.reponse}">${etat(i)}</span>
		<div class="outils">
			<form method="post" action="${adresse}/envoyer" ${e.publie ? html`target="_blank"` : ""}>
				<button class="bouton petit whatsapp">${i.envoye_le ? "Relancer" : "WhatsApp"}</button>
			</form>
			<button type="button" class="lien" data-copier="${lien}${i.jeton}">Copier le lien</button>
		</div>
	</li>`;
};
/** Une réponse au carton commun, à lire. Elle se retire si elle n'a rien à faire là. */
const ligneReponse = (e: Evenement, i: Ligne) =>
	html`<li>
		<div>
			<b>${i.nom}</b>
			<small>${i.telephone}</small>
			${i.message && html`<q>${i.message}</q>`}
		</div>
		<span class="statut ${i.reponse}"
			>${i.reponse === "oui" ? `${i.presents} personne${s(i.presents)}` : REPONSES[i.reponse]}</span
		>
		<div class="outils">
			<form method="post" action="/evenements/${e.code}/invites/${i.id}/supprimer">
				<button class="lien">Retirer</button>
			</form>
		</div>
	</li>`;
const ligneEntree = (e: Evenement, i: Ligne) => {
	const n = i.arrives || i.presents || i.places;
	return html`<li>
		<a href="/entree/${e.code}/${i.jeton}">${i.nom}</a>
		<small>${i.numero_table}</small>
		<span class="statut${i.arrives ? " oui" : ""}"
			>${n} ${i.arrives ? "entré" : "attendu"}${s(n)}</span
		>
	</li>`;
};

/** Le tableau de bord avancé : chaque mesure, son nombre et ce à quoi il se rapporte. */
export const tauxDe = (st: Stats): Array<[nom: string, n: number, sur: number]> => [
	["Cartons ouverts", st.vus, st.total],
	["Réponses reçues", st.oui + st.non, st.total],
	["Réponses positives", st.oui, st.oui + st.non],
	["Personnes attendues", st.personnes, st.inscrits],
	["Accompagnateurs", st.inscrits - st.total, st.inscrits],
	["Entrées le jour J", st.arrives, st.personnes],
];
const Bord = ({ st, base }: { st: Stats; base: string }) => (
	<div class="bord">
		<div class="ligne">
			<h2>Tableau de bord</h2>
			<a class="bouton petit second" href={`${base}/statistiques.csv`}>
				Exporter les statistiques
			</a>
		</div>
		<ul>
			{tauxDe(st).map(([nom, n, sur]) => (
				<li>
					<span>{nom}</span>
					<b>
						{n}
						<small> / {sur}</small>
					</b>
					<progress value={Math.min(n, sur)} max={sur || 1} aria-label={nom} />
				</li>
			))}
		</ul>
	</div>
);

/** Précédents et suivants, quand la liste ne tient pas sur une page. */
export function Pages({ page, pages, ...criteres }: Pagination & Record<string, string | number>) {
	const gardes = Object.entries(criteres).filter(([, v]) => v !== "") as Array<[string, string]>;
	const vers = (n: number) => `?${new URLSearchParams([...gardes, ["page", String(n)]])}`;
	return pages > 1 ? (
		<nav class="pages" aria-label="Pages">
			{page > 1 && <a href={vers(page - 1)}>Précédents</a>}
			<span>
				Page {page} sur {pages}
			</span>
			{page < pages && <a href={vers(page + 1)}>Suivants</a>}
		</nav>
	) : null;
}
interface Pagination {
	page: number;
	pages: number;
}

export function PageEvenement({
	e,
	s: st,
	invites,
	page,
	pages,
	q,
	filtre,
	origine,
	reste,
	apercuPerime,
	offre = null,
	creations = [],
	livre = null,
}: {
	e: Gere;
	s: Stats;
	invites: Array<Ligne>;
	q: string;
	filtre: string;
	origine: string;
	reste: number;
	apercuPerime: boolean;
	/** Le premier forfait qui montre la photo du client, tant que ses invités ne la voient pas. */
	offre?: Forfait | null;
	/** Musiques et vidéos commandées pour ce carton. */
	creations?: Array<CreationLiee>;
	/** Où en est le livre d'or, si le forfait le comprend. */
	livre?: EtatLivre | null;
} & Pagination) {
	const base = `/evenements/${e.code}`;
	const filtres: Array<[string, string, number]> = [
		["", "Tous", st.total],
		["a_envoyer", "À envoyer", st.a_envoyer],
		["attente", "En attente", st.attente],
		["oui", "Présents", st.oui],
		["non", "Absents", st.non],
	];
	const [liste, avancee, fichier, suivi] = (
		["liste", "gestion_avancee", "import_export", "suivi_rsvp"] as const
	).map((x) => peut(e, x));
	const montres = filtres.filter(([c]) => !c || (c === "a_envoyer" ? avancee : suivi)),
		commun = `${origine}/i/${e.code}`;
	const apercu = enApercu(e);
	const placesRestantes = illimite(e.capacite) ? (
		<p>
			Invités illimités. <a href={`${base}/forfait`}>Voir mon forfait</a>
		</p>
	) : (
		<p class={reste > 0 ? undefined : "message erreur"}>
			{reste > 0
				? `Il reste ${reste} place${s(reste)} sur ${e.capacite} dans votre forfait.`
				: `Votre forfait est complet : ${st.inscrits} personnes sur ${e.capacite}.`}{" "}
			<a href={`${base}/forfait`}>{reste > 0 ? "Voir mon forfait" : "Accueillir plus d'invités"}</a>
		</p>
	);
	return (
		<Page titre={e.titre} scripts={["gestion"]} tete={<StyleCreations />}>
			<section class="contenu evenement">
				<aside
					data-apercu={apercuPerime ? `${base}/apercu-lien?version=${e.modifie_le}` : undefined}
				>
					<Carte e={e} />
					{offre && (
						<a class="photo-attend" href={`${base}/forfait`}>
							<Carte e={{ ...e, images: MES_IMAGES }} mini essai />
							<span>
								<b>Votre photo vous attend</b>
								<small>
									Vos invités la verront avec le forfait {offre.nom}, {fcfa(offre.prix)}.
								</small>
								<span class="bouton petit">Montrer ma photo</span>
							</span>
						</a>
					)}
					<a class="bouton second" href={`${base}/modifier`}>
						Modifier le carton
					</a>
					<a class="bouton second" href={`${base}/style`}>
						Personnaliser le style
					</a>
					<a class="bouton second" href={`${base}/${peut(e, "galerie") ? "" : "modifier#"}galerie`}>
						Ma galerie photos
					</a>
					{!e.auxiliaire_id && (
						<a class="bouton second" href={`/creations?carton=${e.code}`}>
							Musique et vidéo
						</a>
					)}
					<button class="bouton second" type="button" data-telecharger>
						Télécharger l'image
					</button>
					{liste && (
						<a class="bouton second" href={`${base}/tables`}>
							Plan de table
						</a>
					)}
					{livre && (
						<a class="bouton second" href={`${base}/livre-d-or`}>
							{parler(e).nom}
							{e.mots > 0 && ` (${e.mots})`}
						</a>
					)}
					<a class="bouton second" href={`${base}/auxiliaires`}>
						Auxiliaires
					</a>
					<a class="bouton second" href={`${base}/forfait`}>
						Forfait et paiement
					</a>
				</aside>
				<div>
					<h1>{e.titre}</h1>
					<p>
						{dateLongue(e.date)}, {heureLongue(e.heure)}, {e.lieu}
					</p>
					{e.a_valider && !e.supprime_par && (
						<a class="prete" href={`${base}/validation`}>
							<strong>
								{e.a_valider === "envoyee"
									? "Votre invitation personnalisée est prête !"
									: "Votre nouveau carton est validé"}
							</strong>
							<span>
								{e.a_valider === "envoyee"
									? "Découvrez votre nouveau carton et vérifiez que tout est conforme à vos attentes."
									: "Publiez-le pour que vos invités le découvrent."}
							</span>
							<span class="bouton">
								{e.a_valider === "envoyee" ? "Découvrir mon carton" : "Le publier"}
							</span>
						</a>
					)}{" "}
					{apercu && !e.supprime_par && (
						<a class="prete" href={`${base}/forfait`}>
							<strong>Votre carton est prêt à partir</strong>
							<span>
								Vous êtes seul à le voir. Prenez votre forfait pour le publier et inviter vos
								proches.
							</span>
							<span class="bouton">Choisir mon forfait</span>
						</a>
					)}
					{livre === "ouvert" && !!e.publie && (
						<a class="prete" href={`${base}/livre-d-or`}>
							<strong>
								{e.mots
									? `${e.mots} mot${s(e.mots)} dans votre ${parler(e).nom.toLowerCase()}`
									: `Votre ${parler(e).nom.toLowerCase()} est ouvert`}
							</strong>
							<span>
								Remerciez vos invités sur WhatsApp : le message est prêt, avec le lien pour vous
								laisser un mot.
							</span>
							<span class="bouton">Ouvrir le livre</span>
						</a>
					)}
					<div class={e.publie ? "etat" : "etat brouillon"}>
						<p>
							{e.supprime_par
								? `${e.supprime_par} a supprimé cet événement. Vos invités ne peuvent plus ouvrir leur carton.`
								: e.publie
									? "En ligne : vos invités peuvent ouvrir leur carton."
									: "Brouillon : vos invités ne peuvent pas encore ouvrir leur carton."}
						</p>
						<div>
							{e.supprime_par ? (
								<a class="danger" href={`${base}/supprimer`}>
									Supprimer définitivement
								</a>
							) : (
								<a href={`/i/${e.code}`} target="_blank">
									Voir comme un invité
								</a>
							)}
							{!!e.publie && (
								<>
									<button type="button" class="lien" data-copier={commun}>
										Copier le lien
									</button>
									<a
										href={lienWhatsapp("", `${titreComplet(e)}\nVotre invitation : ${commun}`)}
										target="_blank"
										rel="noopener noreferrer"
									>
										Partager sur WhatsApp
									</a>
								</>
							)}{" "}
							{(!apercu || e.supprime_par) && (
								<form method="post" action={`${base}/${e.supprime_par ? "restaurer" : "publier"}`}>
									<button class={e.publie ? "lien" : "bouton petit"}>
										{e.supprime_par ? "Restaurer" : e.publie ? "Dépublier" : "Publier"}
									</button>
								</form>
							)}
						</div>
					</div>
					<Equipe e={e} />
					{!apercu && !e.auxiliaire_id && <PanneauCreations e={e} creations={creations} />}
					{e.nouvelles > 0 && (
						<a class="prete nouvelles" href="/notifications">
							<strong>
								{e.nouvelles > 1 ? `${e.nouvelles} nouvelles réponses` : "Une nouvelle réponse"}
							</strong>
							<span class="bouton petit">Voir</span>
						</a>
					)}
					<Activer compact />
					{liste ? (
						<>
							<dl class="chiffres">
								<div>
									<dt>Personnes attendues</dt>
									<dd>{st.personnes}</dd>
								</div>
								<div>
									<dt>Présents</dt>
									<dd>{st.oui}</dd>
								</div>
								<div>
									<dt>Absents</dt>
									<dd>{st.non}</dd>
								</div>
								<div>
									<dt>Sans réponse</dt>
									<dd>{st.attente}</dd>
								</div>
								{suivi && (
									<div>
										<dt>Cartons ouverts</dt>
										<dd>
											{st.vus}
											<small> / {st.total}</small>
										</dd>
									</div>
								)}
							</dl>
							{peut(e, "statistiques") && st.total > 0 && <Bord st={st} base={base} />}
							{peut(e, "qr_evenement") && (
								<details class="qr-evenement">
									<summary>QR code de l'événement</summary>
									<div>
										<img src={`${base}/qr.svg`} alt="QR code du carton" loading="lazy" />
										<p>
											Imprimez-le ou affichez-le : qui le scanne ouvre le carton.{" "}
											<a href={`${base}/qr.svg?telecharger`}>Télécharger</a>
										</p>
									</div>
								</details>
							)}
							<div class="ligne">
								<h2>Invités</h2>
								<div class="outils">
									{reste > 0 && (
										<>
											<a class="bouton petit" href={`${base}/invites/ajouter`}>
												Ajouter
											</a>
											<a class="bouton petit second" href={`${base}/invites/contacts`}>
												Mes contacts
											</a>
											{fichier && (
												<a class="bouton petit second" href={`${base}/invites/importer`}>
													Importer une liste
												</a>
											)}
										</>
									)}
									{st.total > 0 && avancee && (
										<a class="bouton petit second" href={`${base}/tables`}>
											Plan de table
										</a>
									)}
									{st.total > 0 && peut(e, "entree") && (
										<a class="bouton petit second" href={`${base}/entree`}>
											Accueil jour J
										</a>
									)}
									{st.total > 0 && fichier && (
										<a class="bouton petit second" href={`${base}/invites/export.csv`}>
											Exporter
										</a>
									)}
								</div>
							</div>
							{st.total ? (
								<>
									<form class="recherche" role="search">
										<input
											type="search"
											name="q"
											value={q}
											placeholder="Nom, téléphone ou table"
											aria-label="Chercher un invité"
										/>
										{filtre && <input type="hidden" name="filtre" value={filtre} />}
										<button class="bouton petit second">Chercher</button>
									</form>
									<nav class="filtres" aria-label="Filtrer" hidden={montres.length < 2}>
										{montres.map(([c, n, x]) => (
											<a
												href={`${base}${c ? `?filtre=${c}` : ""}`}
												aria-current={c === filtre ? "page" : undefined}
											>
												{n} {x}
											</a>
										))}
									</nav>
									<ul class="invites">
										{invites.map((i) => ligne(e, i, `${origine}/i/${e.code}/`))}
									</ul>
									{!invites.length && <p class="vide">Aucun invité ne correspond.</p>}
									<Pages page={page} pages={pages} q={q} filtre={filtre} />
								</>
							) : (
								<p class="vide">
									{fichier
										? "Choisissez vos invités dans vos contacts, ajoutez-les un par un, ou collez votre liste Excel. Chacun aura son lien personnel."
										: "Choisissez vos invités dans vos contacts, ou ajoutez-les un par un. Chacun aura son lien personnel."}
								</p>
							)}{" "}
							{placesRestantes}
						</>
					) : apercu && !st.total ? (
						<>
							<h2>Invités</h2>
							<p class="vide">
								Votre liste d'invités s'ouvre avec votre forfait : un lien au nom de chacun, prêt à
								partir sur WhatsApp, et leurs réponses ici.
							</p>
						</>
					) : (
						<>
							<h2>Réponses</h2>
							{st.total > 0 ? (
								<>
									<dl class="chiffres">
										<div>
											<dt>Personnes attendues</dt>
											<dd>{st.personnes}</dd>
										</div>
										<div>
											<dt>Oui</dt>
											<dd>{st.oui}</dd>
										</div>
										<div>
											<dt>Non</dt>
											<dd>{st.non}</dd>
										</div>
									</dl>
									<ul class="invites">{invites.map((i) => ligneReponse(e, i))}</ul>
									<Pages page={page} pages={pages} />
								</>
							) : (
								<p class="vide">
									Partagez le lien du carton. À la fin, vos invités disent s'ils viennent, combien
									ils seront, et vous laissent un message. Tout arrive ici.
								</p>
							)}{" "}
							{!apercu && placesRestantes}
							<div class="equipe partage">
								<p>
									<b>Un carton commun pour tous vos invités.</b> Un forfait payant y ajoute votre
									photo, et un lien au nom de chaque invité. Vous pourrez aussi commander une
									musique ou une vidéo.
								</p>
								<a class="bouton petit" href={`${base}/forfait`}>
									Voir les forfaits
								</a>
							</div>
						</>
					)}
					<div class="fin">
						{!e.auxiliaire_id && (
							<a href={`/evenements/nouveau?copie=${e.code}`}>Réutiliser pour un autre événement</a>
						)}
						<a class="danger" href={`${base}/supprimer`}>
							Supprimer l'événement
						</a>
					</div>
				</div>
			</section>
		</Page>
	);
}

export const Confirmer = ({
	e,
	invites,
	paye,
	creations,
}: {
	e: Gere;
	invites: number;
	/** Un forfait a été payé pour cet événement. */
	paye: boolean;
	/** Une musique ou une vidéo est commandée. */
	creations: boolean;
}) => (
	<Page titre="Supprimer l'événement">
		<section class="etroit">
			<h1>Supprimer «&nbsp;{e.titre}&nbsp;»&nbsp;?</h1>
			{e.auxiliaire_id ? (
				<p>
					Vous ne verrez plus ce carton, et les invités ne pourront plus l'ouvrir. {e.createur}{" "}
					pourra encore le restaurer.
				</p>
			) : (
				<p>
					{invites
						? `Le carton, les ${invites} invité${s(invites)} et leurs réponses seront effacés`
						: "Le carton sera effacé"}{" "}
					définitivement.
				</p>
			)}
			{paye && !e.auxiliaire_id && (
				<p>Le forfait payé pour cet événement ne sera ni remboursé, ni reporté sur un autre.</p>
			)}
			{creations && !e.auxiliaire_id && (
				<p>
					La musique ou la vidéo commandée tient toujours : écrivez-nous sur WhatsApp si vous n'en
					voulez plus.
				</p>
			)}
			<form method="post" class="actions">
				<button class="bouton rouge">Supprimer l'événement</button>
				<a href={`/evenements/${e.code}`}>Annuler</a>
			</form>
		</section>
	</Page>
);

export const FicheInvite = ({
	e,
	valeurs: v,
	reponseVue = String(v?.presents || v?.reponse),
	id,
	erreurs = {},
	trop,
}: {
	e: Gere;
	valeurs?: Omit<SaisieInvite, "cle_nom" | "cle_tel"> &
		Partial<Pick<Invite, "reponse" | "presents">>;
	/** La réponse de l'invité à l'ouverture du formulaire : laissée telle quelle, elle n'écrase pas une plus récente. */
	reponseVue?: string;
	id?: number;
	erreurs?: Erreurs;
	trop?: Depasse;
}) => (
	<Page titre={id ? "Modifier un invité" : "Ajouter un invité"}>
		<section class="etroit">
			<p class="retour">
				<a href={`/evenements/${e.code}`}>{e.titre}</a>
			</p>
			<h1>{id ? "Modifier un invité" : "Ajouter un invité"}</h1>
			{trop && <Depassement e={e} trop={trop} />}
			<form method="post" class="pile">
				<Champ
					nom="nom"
					label="Nom"
					value={v?.nom}
					erreur={erreurs["nom"]}
					required
					maxlength={100}
					autofocus={!id}
					aide="Tel qu'il apparaîtra sur l'invitation."
				/>
				<Champ
					nom="telephone"
					label="Téléphone"
					type="tel"
					value={v?.telephone}
					erreur={erreurs["telephone"]}
					maxlength={30}
					aide="Facultatif. Sans numéro, WhatsApp vous laisse choisir le contact."
				/>
				{peut(e, "accompagnateurs") || (v?.places ?? 1) > 1 ? (
					<Champ
						nom="places"
						label="Nombre de places"
						type="number"
						min={1}
						max={20}
						value={v?.places || 1}
						erreur={erreurs["places"]}
						required
						aide="L'invité et ses accompagnateurs."
					/>
				) : (
					<input type="hidden" name="places" value="1" />
				)}
				{peut(e, "gestion_avancee") || v?.numero_table ? (
					<Champ
						nom="numero_table"
						label="Table"
						value={v?.numero_table}
						erreur={erreurs["numero_table"]}
						maxlength={40}
					/>
				) : null}
				{id && v && (
					<Champ
						nom="reponse"
						label="Réponse"
						aide="Changez-la ici si l'invité vous a répondu de vive voix."
					>
						<input type="hidden" name="reponse_vue" value={reponseVue} autocomplete="off" />
						<select id="reponse" name="reponse">
							<option value="attente">En attente</option>
							<option value="non" selected={v.reponse === "non"}>
								Absent
							</option>
							{Array.from({ length: Math.min(20, v.places || 1) }, (_, n) => (
								<option value={n + 1} selected={v.reponse === "oui" && v.presents === n + 1}>
									Présent, {n + 1} personne{s(n + 1)}
								</option>
							))}
						</select>
					</Champ>
				)}
				<div class="actions">
					<button class="bouton">Enregistrer</button>
					{!id && (
						<button class="bouton second" name="encore" value="1">
							Enregistrer et ajouter un autre
						</button>
					)}
				</div>
			</form>
			{id && (
				<form method="post" action={`/evenements/${e.code}/invites/${id}/supprimer`}>
					<button class="lien danger">Retirer de la liste</button>
				</form>
			)}
		</section>
	</Page>
);

/** Où trouver le fichier de contacts. */
const EXPORTER = {
	iPhone:
		"Dans Contacts, touchez Listes en haut, appuyez longuement sur une liste, puis « Exporter ». Enregistrez dans Fichiers.",
	Android: "Dans Contacts, ouvrez Réglages ou « Corriger et gérer », puis « Exporter ».",
	Ordinateur: "Sur contacts.google.com, touchez « Exporter », puis « vCard » ou « CSV Google ».",
};
export const Contacts = ({
	e,
	reste,
	choisis,
	trop,
}: {
	e: Gere;
	reste: number;
	choisis?: Array<[string, string]>;
	trop?: Depasse;
}) => (
	<Page titre="Mes contacts" scripts={["contacts"]}>
		<section class="etroit">
			<p class="retour">
				<a href={`/evenements/${e.code}`}>{e.titre}</a>
			</p>
			<h1>Inviter mes contacts</h1>
			<p>
				Votre répertoire reste sur votre appareil. Seuls les contacts que vous choisissez rejoignent
				la liste.
			</p>
			{trop && <Depassement e={e} trop={trop} />}
			<form
				method="post"
				class="pile"
				data-contacts
				data-reste={illimite(e.capacite) ? undefined : reste}
				data-max={MAX_CONTACTS}
			>
				<div class="panneau pile" data-repertoire hidden>
					<p>
						<strong>Depuis ce téléphone</strong>
						<br />
						Cochez vos invités dans votre répertoire. Vous pourrez y revenir.
					</p>
					<button type="button" class="bouton">
						Ouvrir mon répertoire
					</button>
				</div>
				<details class="panneau" data-fichier>
					<summary>Depuis un fichier de contacts</summary>
					<div class="pile">
						<label class="depot">
							<strong>Choisir un fichier .vcf ou .csv</strong>
							<small>Il n'est pas envoyé : il est lu ici, sur votre appareil.</small>
							<input type="file" accept=".vcf,.csv,text/vcard,text/x-vcard,text/csv" />
						</label>
						<dl class="exporter">
							{Object.entries(EXPORTER).map(([appareil, quoi]) => (
								<>
									<dt>{appareil}</dt>
									<dd>{quoi}</dd>
								</>
							))}
						</dl>
					</div>
				</details>
				<p role="status" />
				<input
					type="hidden"
					name="contacts"
					value={choisis ? JSON.stringify(choisis) : ""}
					autocomplete="off"
				/>
				<div class="choix-contacts pile" hidden>
					<div class="recherche">
						<input
							type="search"
							placeholder="Chercher un contact"
							aria-label="Chercher un contact"
						/>
						<button type="button" class="bouton petit second" data-tout>
							Tout cocher
						</button>
					</div>
					<ul />
					<div class="valider">
						<p data-compte />
						<button class="bouton">Ajouter</button>
					</div>
				</div>
			</form>
		</section>
	</Page>
);

export const Importer = ({
	e,
	brut = "",
	erreurs = [],
	trop,
}: {
	e: Gere;
	brut?: string;
	erreurs?: Array<string>;
	trop?: Depasse;
}) => (
	<Page titre="Importer une liste" scripts={["importer"]}>
		<section class="etroit">
			<p class="retour">
				<a href={`/evenements/${e.code}`}>{e.titre}</a>
			</p>
			<h1>Importer une liste</h1>
			<p>
				Copiez vos colonnes depuis Excel ou Google Sheets, dans cet ordre : nom, téléphone, places,
				table. Seul le nom est obligatoire. Une personne déjà dans la liste n'est pas ajoutée deux
				fois.
			</p>
			{trop && <Depassement e={e} trop={trop} />}
			{erreurs.length > 0 && (
				<div class="message erreur" role="alert">
					<p>Rien n'est ajouté pour l'instant :</p>
					<ul>
						{erreurs.map((x) => (
							<li>{x}</li>
						))}
					</ul>
				</div>
			)}
			<form method="post" class="pile">
				<Champ nom="liste" label="Votre liste">
					<textarea
						id="liste"
						name="liste"
						rows={10}
						required
						placeholder={"Aïcha Mballa ; 677 00 00 00 ; 2 ; Table 4\nPaul Ndiaye ; 699 00 00 00"}
					>
						{brut}
					</textarea>
				</Champ>
				<label class="depot" data-csv hidden>
					<strong>Ou choisir un fichier CSV</strong>
					<small>Il reste sur votre appareil : seul son texte remplit la liste.</small>
					<input type="file" accept=".csv,.txt,text/csv,text/plain" />
				</label>
				<button class="bouton">Ajouter ces invités</button>
			</form>
		</section>
	</Page>
);

export function Porte({
	e,
	s: st,
	q = "",
	invites = [],
	page = 1,
	pages = 1,
	scan,
	arriveA = "",
}: Partial<Pagination> & {
	e: Evenement;
	s?: Stats;
	q?: string;
	invites?: Array<Ligne>;
	scan?: Invite;
	arriveA?: string;
}) {
	if (scan) {
		const i = scan,
			defaut = i.arrives || i.presents || i.places;
		return (
			<Page titre={i.nom}>
				<section class="etroit porte">
					<h1>{i.nom}</h1>
					{i.arrives > 0 && (
						<p class="message erreur">
							Entrée déjà validée à {arriveA} ({i.arrives} personne{s(i.arrives)}).
						</p>
					)}
					<dl class="chiffres">
						<div>
							<dt>Places</dt>
							<dd>{i.places}</dd>
						</div>
						<div>
							<dt>Réponse</dt>
							<dd>{REPONSES[i.reponse]}</dd>
						</div>
						<div>
							<dt>Table</dt>
							<dd>{i.numero_table || "Aucune"}</dd>
						</div>
					</dl>
					{i.places > 0 ? (
						<form method="post" class="pile">
							<Champ
								nom="arrives"
								label="Personnes qui entrent"
								type="number"
								inputmode="numeric"
								min={0}
								max={i.places}
								value={defaut}
								required
							/>
							<button class="bouton">Valider l'entrée</button>
						</form>
					) : (
						<p>
							Cette personne avait répondu non, elle n'a donc pas de place.{" "}
							<a href={`/evenements/${e.code}/invites/${i.id}`}>Lui en donner une</a>, puis scannez
							de nouveau son code.
						</p>
					)}
					<p class="retour">
						<a href={`/evenements/${e.code}/entree`}>Retour à la liste</a>
					</p>
				</section>
			</Page>
		);
	}
	return (
		<Page titre="Accueil jour J">
			<section class="etroit porte">
				<p class="retour">
					<a href={`/evenements/${e.code}`}>{e.titre}</a>
				</p>
				<h1>
					{st!.arrives} entrée{s(st!.arrives)} sur {st!.personnes} attendue{s(st!.personnes)}
				</h1>
				<p>
					Scannez le QR code de l'invité avec l'appareil photo de ce téléphone, ou cherchez son nom.
				</p>
				<form class="recherche" role="search">
					<input
						type="search"
						name="q"
						value={q}
						placeholder="Nom ou table"
						aria-label="Chercher un invité"
					/>
					<button class="bouton petit">Chercher</button>
				</form>
				<ul class="invites simple">{invites.map((i) => ligneEntree(e, i))}</ul>
				{!invites.length && (
					<p class="vide">
						{q ? "Aucun invité ne correspond." : "Aucune réponse positive pour l'instant."}
					</p>
				)}
				<Pages page={page} pages={pages} q={q} />
			</section>
		</Page>
	);
}
