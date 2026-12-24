import { html } from "hono/html";
import { laFormule } from "../acces.ts";
import type { Gere } from "../acces.ts";
import { dateLongue, heureLongue, jour, ton, TYPES } from "../modele.ts";
import type { Evenement, Invite, Ligne, Stats } from "../modele.ts";
import type { Reglages } from "../reglages.ts";
import type { Erreurs, SaisieInvite } from "../saisie.ts";
import { cleAffiche, imageFond } from "../themes.ts";
import { Equipe } from "./auxiliaires.tsx";
import { Carte, styleTheme } from "./carte.tsx";
import { Champ, Page } from "./page.tsx";
import { BoutonPhoto, EnvoiPhoto, FenetrePhoto, SuiviPhoto } from "./photo.tsx";

export const s = (n: number) => (n > 1 ? "s" : "");
export const statut = (e: Pick<Evenement, "date" | "publie">) =>
	e.date < jour() ? "Terminé" : e.publie ? "En ligne" : "Brouillon";

/** Un carton de la liste : le sien, ou celui qu'un autre a confié. */
export type Confie = Evenement & Stats & Pick<Gere, "supprime_par"> & { confie_par: string | null };

export const Tableau = ({ evenements }: { evenements: Array<Confie> }) => (
	<Page titre="Mes cartons">
		<section class="contenu">
			<div class="ligne">
				<h1>Mes cartons</h1>
				{evenements.length > 0 && (
					<a class="bouton" href="/evenements/nouveau">
						Nouveau carton
					</a>
				)}
			</div>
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
										{e.oui} réponse{s(e.oui)} positive{s(e.oui)} sur {e.total} invité
										{s(e.total)}
									</p>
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
						Votre premier carton prend quelques minutes : un décor, vos noms, une date et un lieu.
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

/** Précédents et suivants, quand la liste ne tient pas sur une page. */
export function Pages({ page, pages, q, filtre }: Pagination & { q: string; filtre?: string }) {
	const vers = (n: number) =>
		`?${new URLSearchParams({ ...(q && { q }), ...(filtre && { filtre }), page: String(n) })}`;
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
}: {
	e: Gere;
	s: Stats;
	invites: Array<Ligne>;
	q: string;
	filtre: string;
	origine: string;
	reste: number;
	apercuPerime: boolean;
	/** De quoi remplir la fenêtre de l'option photo, tant que le client ne l'a pas prise. */
	offre?: Reglages | null;
} & Pagination) {
	const base = `/evenements/${e.code}`;
	const filtres: Array<[string, string, number]> = [
		["", "Tous", st.total],
		["a_envoyer", "À envoyer", st.a_envoyer],
		["attente", "En attente", st.attente],
		["oui", "Présents", st.oui],
		["non", "Absents", st.non],
	];
	return (
		<Page titre={e.titre} scripts={offre ? ["gestion", "offre"] : ["gestion"]}>
			<section class="contenu evenement">
				<aside
					data-apercu={apercuPerime ? `${base}/apercu-lien?version=${e.modifie_le}` : undefined}
				>
					<div class="carton-photo">
						<Carte e={e} />
						{offre && <BoutonPhoto e={e} />}
					</div>
					<a class="bouton second" href={`${base}/modifier`}>
						Modifier le carton
					</a>
					{cleAffiche(e.modele) ? (
						<SuiviPhoto e={e} />
					) : (
						<a class="bouton second" href={`${base}/fichiers`}>
							Photos pour le carton
						</a>
					)}
					<button class="bouton second" type="button" data-telecharger>
						Télécharger l'image
					</button>
					<a class="bouton second" href={`${base}/auxiliaires`}>
						Auxiliaires
					</a>
				</aside>
				<div>
					<h1>{e.titre}</h1>
					<p>
						{dateLongue(e.date)}, {heureLongue(e.heure)}, {e.lieu}
					</p>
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
							{!!e.publie && !!e.inscription_libre && (
								<button type="button" class="lien" data-copier={`${origine}/i/${e.code}`}>
									Copier le lien général
								</button>
							)}
							<form method="post" action={`${base}/${e.supprime_par ? "restaurer" : "publier"}`}>
								<button class={e.publie ? "lien" : "bouton petit"}>
									{e.supprime_par ? "Restaurer" : e.publie ? "Dépublier" : "Publier"}
								</button>
							</form>
						</div>
					</div>
					<Equipe e={e} />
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
						<div>
							<dt>Cartons ouverts</dt>
							<dd>
								{st.vus}
								<small> / {st.total}</small>
							</dd>
						</div>
					</dl>

					<div class="ligne">
						<h2>Invités</h2>
						<div class="outils">
							{reste > 0 && (
								<>
									<a class="bouton petit" href={`${base}/invites/ajouter`}>
										Ajouter
									</a>
									<a class="bouton petit second" href={`${base}/invites/importer`}>
										Importer une liste
									</a>
								</>
							)}
							{st.total > 0 && (
								<>
									<a class="bouton petit second" href={`${base}/entree`}>
										Accueil jour J
									</a>
									<a class="bouton petit second" href={`${base}/invites/export.csv`}>
										Exporter
									</a>
								</>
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
							<nav class="filtres" aria-label="Filtrer">
								{filtres.map(([c, n, x]) => (
									<a
										href={`${base}${c ? `?filtre=${c}` : ""}`}
										aria-current={c === filtre ? "page" : undefined}
									>
										{n} {x}
									</a>
								))}
							</nav>
							<ul class="invites">{invites.map((i) => ligne(e, i, `${origine}/i/${e.code}/`))}</ul>
							{!invites.length && <p class="vide">Aucun invité ne correspond.</p>}
							<Pages page={page} pages={pages} q={q} filtre={filtre} />
						</>
					) : (
						<p class="vide">
							Ajoutez vos invités un par un, ou collez votre liste Excel. Chacun aura son lien
							personnel.
						</p>
					)}
					<p>
						{reste > 0
							? `Il reste ${reste} invité${s(reste)} dans ${laFormule(e)}.`
							: `La limite d'invités de ${laFormule(e)} est atteinte.`}
					</p>

					<div class="fin">
						{!e.auxiliaire_id && (
							<form method="post" action={`${base}/dupliquer`}>
								<button class="lien">Dupliquer ce carton</button>
							</form>
						)}
						<a class="danger" href={`${base}/supprimer`}>
							Supprimer l'événement
						</a>
					</div>
				</div>
			</section>
			{offre && (
				<FenetrePhoto cle={cleAffiche(e.modele)} r={offre}>
					<EnvoiPhoto e={e}>Payer et envoyer sur WhatsApp</EnvoiPhoto>
				</FenetrePhoto>
			)}
		</Page>
	);
}

const PHOTO = "M4 18 9.5 10.5 13 15l2.5-3L20 18zM15 8.5a2 2 0 1 0 4 0 2 2 0 0 0-4 0z",
	LECTURE = "M9 6.5v11l9-5.5z";

/** Étape qui suit le formulaire : le client envoie sur WhatsApp, jamais par le site, de quoi créer son carton. */
export const Fichiers = ({ e, lien }: { e: Evenement; lien: string }) => (
	<Page titre="Photos et vidéos du carton">
		<section class="contenu envoi">
			<Carte e={e} />
			<div>
				<h1>Les photos et vidéos de votre carton</h1>
				<p>
					Envoyez-nous sur WhatsApp les photos et les vidéos qui serviront à créer votre carton
					d'invitation. Par exemple :
				</p>
				<ul
					class={ton(e) === "hommage" ? "tirages droits" : "tirages"}
					style={`${styleTheme(e.modele)};--decor:url(${imageFond(e.modele, true)})`}
				>
					{TYPES[ton(e)].idees.map((idee, n) => (
						<li>
							<span>
								<svg viewBox="0 0 24 24" aria-hidden="true">
									<path d={n === 2 ? LECTURE : PHOTO} />
								</svg>
							</span>
							{idee}
						</li>
					))}
				</ul>
				<ol>
					<li>
						Ouvrez WhatsApp et envoyez le message déjà écrit : il nous dit de quel carton il s'agit.
					</li>
					<li>
						Joignez vos photos et vos vidéos dans la même conversation. Envoyées comme
						«&nbsp;Document&nbsp;», elles gardent toute leur qualité.
					</li>
				</ol>
				<div class="actions">
					<a class="bouton" href={lien} target="_blank" rel="noopener noreferrer">
						Ouvrir WhatsApp
					</a>
					<a href={`/evenements/${e.code}`}>Continuer vers mon carton</a>
				</div>
				<small>Vous pourrez aussi les envoyer plus tard, depuis la page de votre carton.</small>
			</div>
		</section>
	</Page>
);

export const Confirmer = ({ e, invites }: { e: Gere; invites: number }) => (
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
}: {
	e: Evenement;
	valeurs?: SaisieInvite & Partial<Pick<Invite, "reponse" | "presents">>;
	/** La réponse de l'invité à l'ouverture du formulaire : laissée telle quelle, elle n'écrase pas une plus récente. */
	reponseVue?: string;
	id?: number;
	erreurs?: Erreurs;
}) => (
	<Page titre={id ? "Modifier un invité" : "Ajouter un invité"}>
		<section class="etroit">
			<p class="retour">
				<a href={`/evenements/${e.code}`}>{e.titre}</a>
			</p>
			<h1>{id ? "Modifier un invité" : "Ajouter un invité"}</h1>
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
				<Champ
					nom="places"
					label="Nombre de places"
					type="number"
					min={1}
					max={20}
					value={v?.places ?? 1}
					erreur={erreurs["places"]}
					required
				/>
				<Champ
					nom="numero_table"
					label="Table"
					value={v?.numero_table}
					erreur={erreurs["numero_table"]}
					maxlength={40}
				/>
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

export const Importer = ({
	e,
	brut = "",
	erreurs = [],
}: {
	e: Evenement;
	brut?: string;
	erreurs?: Array<string>;
}) => (
	<Page titre="Importer une liste">
		<section class="etroit">
			<p class="retour">
				<a href={`/evenements/${e.code}`}>{e.titre}</a>
			</p>
			<h1>Importer une liste</h1>
			<p>
				Copiez vos colonnes depuis Excel ou Google Sheets, dans cet ordre : nom, téléphone, places,
				table. Seul le nom est obligatoire.
			</p>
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
