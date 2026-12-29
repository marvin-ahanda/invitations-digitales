/** Écrans du propriétaire du site. Les invités y sont comptés, jamais nommés. */
import { html } from "hono/html";
import type { Child } from "hono/jsx";
import type { Gere } from "../acces.ts";
import type { LigneAdmin } from "../creations/liste.ts";
import type { LigneDoublon } from "../doublons.ts";
import { A_FAIRE, PRODUCTION } from "../forfaits.ts";
import type { Paiement, Production } from "../forfaits.ts";
import {
	aCouverture,
	couleursTheme,
	dateLongue,
	etatPhoto,
	FORMULES,
	FUSEAUX,
	heureLongue,
	lienWhatsapp,
	limites,
	nomType,
	numeroLisible,
	numeroWhatsapp,
	programme,
} from "../modele.ts";
import type { Evenement, Stats } from "../modele.ts";
import { lireOuverture } from "../ouvertures/index.tsx";
import { MAX_PAIEMENT } from "../reglages.ts";
import type { Reglages } from "../reglages.ts";
import type { Erreurs } from "../saisie.ts";
import { cleAffiche, nomModele } from "../themes.ts";
import { Activer } from "./alertes.tsx";
import { Carte } from "./carte.tsx";
import { CreationsEnCours } from "./creations-admin.tsx";
import { StyleCreations } from "./creations.tsx";
import { nomPaiement } from "./forfait.tsx";
import { Pages, s, statut } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";

export interface Client {
	id: number;
	prenom: string;
	email: string;
	telephone: string;
	formule: string;
	admin: number;
	desactive_le: number | null;
	/** AAAA-MM-JJ */
	inscription: string;
}
export type LigneClient = Client & { evenements: number };
export type LigneEvenement = Pick<
	Evenement & Client,
	| "code"
	| "titre"
	| "date"
	| "lieu"
	| "publie"
	| "prenom"
	| "email"
	| "modele"
	| "photo_demandee_le"
	| "calque_id"
	| "couverture_id"
	| "droits"
	| "photo_modele"
> & { invites: number; commande: number; production: Production };
/** Ce que la fiche d'un événement dit de sa commande. */
export interface ResumeCommande {
	commande: number;
	forfait_nom: string;
	paiement: Paiement;
	prix: number;
	production: Production;
}
export interface Liste<T> {
	lignes: Array<T>;
	trouves: number;
	page: number;
	pages: number;
}

const nombre = (n: number, nom: string) => `${n.toLocaleString("fr-FR")} ${nom}${s(n)}`;

const ONGLETS = {
	evenements: ["/admin", "Événements"],
	commandes: ["/admin/commandes", "Commandes"],
	creations: ["/admin/creations", "Créations exclusives"],
	studio: ["/admin/studio", "Studio"],
	bibliotheque: ["/admin/bibliotheque", "Bibliothèque"],
	clients: ["/admin/clients", "Clients"],
	doublons: ["/admin/doublons", "Doublons"],
	tarifs: ["/admin/tarifs", "Tarifs"],
	promos: ["/admin/promos", "Codes promo"],
	offerts: ["/admin/offerts", "Accès offerts"],
	assistants: ["/admin/assistants", "Assistants IA"],
	reglages: ["/admin/reglages", "Réglages"],
};
export const Onglets = ({ actif }: { actif: keyof typeof ONGLETS }) => (
	<nav class="filtres onglets" aria-label="Administration">
		{Object.entries(ONGLETS).map(([cle, [adresse, nom]]) => (
			<a href={adresse} aria-current={actif === cle ? "page" : undefined}>
				{nom}
			</a>
		))}
	</nav>
);

const Recherche = ({ q, indication }: { q: string; indication: string }) => (
	<form class="recherche" role="search">
		<input
			type="search"
			name="q"
			value={q}
			placeholder={indication}
			aria-label={`Chercher : ${indication}`}
		/>
		<button class="bouton petit second">Chercher</button>
	</form>
);

/** Ce qui reste à faire pour le montage d'un client. */
const aFaire = (
	e: Pick<LigneEvenement, "modele" | "production" | "couverture_id" | "droits"> &
		Parameters<typeof etatPhoto>[0],
) =>
	!aCouverture(e) && cleAffiche(e.modele) && etatPhoto(e) === "a_replacer"
		? "Modèle changé, photo à recadrer"
		: A_FAIRE.includes(e.production) && PRODUCTION[e.production];
/** Le client n'est pas rappelé sur sa propre fiche. */
const ligneEvenement = (e: LigneEvenement, avecClient: boolean) => {
	const photo = aFaire(e);
	return html`<li>
		<div>
			<a href="/admin/evenements/${e.code}">${e.titre}</a>
			<small>${dateLongue(e.date)}, ${e.lieu}</small>
			<small>${avecClient && `${e.prenom} (${e.email}), `}${nombre(e.invites, "invité")}</small>
			${photo && html`<small class="a-faire">${photo}</small>`}
		</div>
		<span class="statut${statut(e) === "En ligne" ? " oui" : ""}">${statut(e)}</span>
	</li>`;
};

const ligneClient = (u: LigneClient) =>
	html`<li>
		<div>
			<a href="/admin/clients/${u.id}">${u.prenom}</a>
			<small>${u.email}</small>
			${u.telephone && html`<small>${numeroLisible(u.telephone)}</small>`}
			<small
				>Inscription le ${dateLongue(u.inscription)}, ${nombre(u.evenements, "événement")}</small
			>
		</div>
		<span class="statut${u.formule === "pro" ? " oui" : ""}">${limites(u.formule).nom}</span>
	</li>`;

export const ListeEvenements = ({
	lignes,
	trouves,
	q,
	photos,
	creations,
	...pages
}: Liste<LigneEvenement> & {
	q: string;
	photos: number;
	/** Musiques et vidéos à faire. */
	creations: Pick<Liste<LigneAdmin>, "lignes" | "trouves">;
}) => (
	<Page titre="Événements des clients" tete={<StyleCreations />}>
		<section class="contenu pile">
			<Onglets actif="evenements" />
			<h1>{nombre(trouves, "événement")}</h1>
			<Activer compact pour="commandes" />
			<CreationsEnCours {...creations} />
			{photos > 0 && (
				<div class="etat brouillon">
					<p>{photos === 1 ? "Un carton attend" : `${photos} cartons attendent`} votre travail.</p>
					<a href="/admin/studio?raccourci=a_faire">Ouvrir le Studio</a>
				</div>
			)}
			<Recherche q={q} indication="Référence, titre, client" />
			<small>
				Les derniers créés sont en haut. Pour en retrouver un, vous pouvez coller le message
				WhatsApp du client : il contient sa référence.
			</small>
			<ul class="invites fiches">{lignes.map((e) => ligneEvenement(e, true))}</ul>
			{!lignes.length && (
				<p class="vide">
					{q ? "Aucun événement ne correspond." : "Vos clients n'ont encore créé aucun événement."}
				</p>
			)}
			<Pages {...pages} q={q} />
		</section>
	</Page>
);

const FILTRES_DOUBLONS = { a_voir: "À voir", autorises: "Autorisés", tous: "Tous" };
/** Les essais de créer un deuxième carton pour le même événement. */
export const ListeDoublons = ({
	lignes,
	trouves,
	filtre,
	...pages
}: Liste<LigneDoublon> & { filtre: string }) => (
	<Page titre="Doublons">
		<section class="contenu pile">
			<Onglets actif="doublons" />
			<h1>{nombre(trouves, "doublon")}</h1>
			<p>
				Un événement n'a qu'un carton, pour que personne n'évite de payer avec plusieurs petits
				cartons. Autorisez un essai seulement s'il s'agit vraiment de deux événements.
			</p>
			<nav class="filtres" aria-label="Filtrer">
				{Object.entries(FILTRES_DOUBLONS).map(([cle, nom]) => (
					<a href={`?filtre=${cle}`} aria-current={filtre === cle ? "page" : undefined}>
						{nom}
					</a>
				))}
			</nav>
			{lignes.map((d) => (
				<div class="panneau pile doublon">
					<p>
						<strong>
							{
								{
									refuse: `Refusé${d.essais > 1 ? `, ${d.essais} essais` : ""}`,
									suspect: "Créé, mais il ressemble à un autre",
									autorise: "Autorisé",
									vu: "Classé",
								}[d.statut]
							}
						</strong>
						<small>
							{d.raison}. Le {dateLongue(new Date(d.le + 3_600_000).toISOString().slice(0, 10))}.
						</small>
					</p>
					<dl>
						<dt>Nouveau</dt>
						<dd>
							{d.titre}, {dateLongue(d.date)} à {d.heure}, {d.lieu}
							<small>
								<a href={`/admin/clients/${d.utilisateur_id}`}>{d.prenom}</a> ({d.email})
							</small>
						</dd>
						<dt>Existant</dt>
						<dd>
							<a href={`/admin/evenements/${d.autre_code}`}>{d.autre_titre}</a>, à {d.autre_heure},{" "}
							{d.autre_lieu}
							<small>
								{d.autre_compte === d.utilisateur_id
									? "Même compte"
									: `${d.autre_prenom} (${d.autre_email})`}
							</small>
						</dd>
					</dl>
					<form method="post" action={`/admin/doublons/${d.id}`} class="actions">
						{d.statut === "refuse" && (
							<button class="bouton petit" name="statut" value="autorise">
								Autoriser ce carton
							</button>
						)}
						{d.statut === "autorise" && (
							<button class="bouton petit second" name="statut" value="refuse">
								Retirer l'autorisation
							</button>
						)}
						{(d.statut === "refuse" || d.statut === "suspect") && (
							<button class="lien" name="statut" value="vu">
								Classer
							</button>
						)}
					</form>
				</div>
			))}
			{!lignes.length && <p class="vide">Rien à voir ici.</p>}
			<Pages {...pages} filtre={filtre} />
		</section>
	</Page>
);

export const ListeClients = ({
	lignes,
	trouves,
	q,
	...pages
}: Liste<LigneClient> & { q: string }) => (
	<Page titre="Clients">
		<section class="contenu pile">
			<Onglets actif="clients" />
			<h1>{nombre(trouves, "client")}</h1>
			<Recherche q={q} indication="Prénom, e-mail ou téléphone" />
			<ul class="invites fiches">{lignes.map(ligneClient)}</ul>
			{!lignes.length && <p class="vide">Aucun client ne correspond.</p>}
			<Pages {...pages} q={q} />
		</section>
	</Page>
);

const contenu = (formule: string) =>
	formule === "pro"
		? "accès offert. Le forfait le plus complet est donné à tous ses cartons, sans limite, et il peut créer son code promo"
		: `il choisit un forfait par événement, ${limites(formule).evenements} événements à venir sans paiement au maximum`;

export const FicheClient = ({
	u,
	lignes,
	trouves,
	...pages
}: Liste<LigneEvenement> & { u: Client }) => (
	<Page titre={u.prenom}>
		<section class="contenu pile">
			<Onglets actif="clients" />
			<div>
				<h1>{u.prenom}</h1>
				<p>
					{u.email}, inscription le {dateLongue(u.inscription)}
				</p>
			</div>
			<form method="post" class={u.formule === "pro" ? "etat" : "etat brouillon"}>
				<p>
					<strong>Compte {limites(u.formule).nom}</strong> : {contenu(u.formule)}.
				</p>
				{Object.entries(FORMULES).map(
					([cle, f]) =>
						cle !== u.formule && (
							<button class={cle === "pro" ? "bouton petit" : "lien"} name="formule" value={cle}>
								Passer en {f.nom}
							</button>
						),
				)}
			</form>
			<form method="post" class="panneau pile">
				<Champ
					nom="telephone"
					label="Numéro WhatsApp"
					type="tel"
					value={numeroLisible(u.telephone)}
					maxlength={30}
				/>
				<div class="outils">
					<button class="bouton petit second">Enregistrer</button>
					{u.telephone && (
						<a
							class="bouton petit whatsapp"
							href={lienWhatsapp(numeroWhatsapp(u.telephone, ""), `Bonjour ${u.prenom},`)}
							target="_blank"
							rel="noopener"
						>
							Lui écrire
						</a>
					)}
				</div>
			</form>
			{!u.admin && (
				<form method="post" class={u.desactive_le ? "etat brouillon" : "etat"}>
					<p>
						{u.desactive_le
							? "Compte désactivé : ce client ne peut plus se connecter. Ses cartons restent en ligne."
							: "Compte actif."}
					</p>
					<button class="lien" name="acces" value={u.desactive_le ? "oui" : "non"}>
						{u.desactive_le ? "Réactiver ce compte" : "Désactiver ce compte"}
					</button>
				</form>
			)}
			<h2>{nombre(trouves, "événement")}</h2>
			<ul class="invites fiches">{lignes.map((e) => ligneEvenement(e, false))}</ul>
			<Pages {...pages} q="" />
		</section>
	</Page>
);

export const PageReglages = ({
	r,
	erreurs,
	enLigne,
	origine,
}: {
	r: Reglages;
	erreurs: Erreurs;
	enLigne: { actif: boolean; cleRefusee: boolean; webhook: boolean };
	origine: string;
}) => (
	<Page titre="Réglages" scripts={["gestion"]}>
		<section class="contenu pile">
			<Onglets actif="reglages" />
			<div>
				<h1>Réglages</h1>
				<p>
					Le paiement, tel que vos clients le découvrent. Les prix sont dans{" "}
					<a href="/admin/tarifs">Tarifs</a>.
				</p>
			</div>
			<div class={enLigne.actif && enLigne.webhook ? "etat" : "etat brouillon"}>
				<p>
					<strong>Paiement en ligne SasPay</strong> :{" "}
					{enLigne.cleRefusee
						? "la clé posée n'est pas une clé réelle : elle doit commencer par sk_live_."
						: !enLigne.actif
							? "pas encore branché. Vos clients paient en vous écrivant sur WhatsApp, et vous confirmez."
							: enLigne.webhook
								? "actif."
								: "actif, mais les notifications ne sont pas encore reçues (SASPAY_WEBHOOK_SECRET manque)."}
				</p>
				<button type="button" class="lien" data-copier={`${origine}/paiements/saspay`}>
					Copier l'adresse de notification
				</button>
			</div>
			<form method="post" class="pile reglages">
				<Champ
					nom="acompte"
					label="Acompte à la commande, en % du prix"
					type="number"
					min={10}
					max={100}
					value={r.acompte}
					required
					erreur={erreurs["acompte"]}
					aide="L'acompte ouvre le forfait. Le nom du site quitte le carton une fois le solde payé. À 100, tout se paie d'un coup."
				/>
				<Champ
					nom="paiement"
					label="Comment vous payer hors ligne"
					aide="Service, numéro et nom du compte. Montré tant que SasPay n'est pas branché."
					erreur={erreurs["paiement"]}
				>
					<textarea
						id="paiement"
						name="paiement"
						rows={4}
						maxlength={MAX_PAIEMENT}
						placeholder={
							"Exemple :\nOrange Money, numéro et nom du compte\nMTN MoMo, numéro et nom du compte"
						}
					>
						{r.paiement}
					</textarea>
				</Champ>
				<Champ
					nom="photo_max"
					label="Taille maximale d'une photo choisie, en Mo"
					type="number"
					min={1}
					max={20}
					value={r.photo_max}
					required
					erreur={erreurs["photo_max"]}
					aide="Pour les galeries et la bibliothèque. Chaque image est ensuite allégée avant l'envoi."
				/>
				<Champ
					nom="promo_reduction"
					label="Code promo : réduction pour qui l'utilise, en %"
					type="number"
					min={1}
					max={50}
					value={r.promo_reduction}
					required
					erreur={erreurs["promo_reduction"]}
				/>
				<Champ
					nom="promo_commission"
					label="Code promo : part du paiement pour qui l'a partagé, en %"
					type="number"
					min={1}
					max={50}
					value={r.promo_commission}
					required
					erreur={erreurs["promo_commission"]}
					aide="Ces deux taux valent pour les codes saisis ensuite, pas pour les commandes en cours."
				/>
				<div>
					<button class="bouton">Enregistrer</button>
				</div>
			</form>
		</section>
	</Page>
);

export function FicheEvenement({
	e,
	s: st,
}: {
	e: Evenement & Client & Pick<Gere, "equipe" | "supprime_par"> & ResumeCommande;
	s: Stats;
}) {
	const etapes = programme(e).map((x) =>
		[`${heureLongue(x.heure)} : ${x.titre}`, x.lieu].filter(Boolean).join(", "),
	);
	const saisie: Array<[string, Child]> = [
		["Référence", e.code],
		["Auxiliaires", e.equipe],
		["Supprimé par", e.supprime_par],
		["Type d'événement", nomType(e)],
		["Modèle", nomModele(e.modele)],
		["Ouverture", lireOuverture(e.ouverture).nom],
		["Qui invite", e.surtitre],
		["Noms ou titre", e.titre],
		["Âge ou années", e.age || ""],
		["Phrase d'invitation", e.phrase],
		["Date", `${dateLongue(e.date)}, ${heureLongue(e.heure)} (${FUSEAUX[e.fuseau]})`],
		["Lieu", e.lieu],
		["Adresse", e.adresse],
		[
			"Lien Google Maps",
			e.lien_carte && (
				<a href={e.lien_carte} target="_blank" rel="noopener noreferrer">
					{e.lien_carte}
				</a>
			),
		],
		["Thème", e.tenue],
		[
			"Couleurs du thème",
			couleursTheme(e)
				.map((x) => x.nom)
				.join(", "),
		],
		["Contact", e.contact],
		["Mot aux invités", e.mot],
		["Programme", etapes.join("\n")],
		["Répondre avant le", e.limite_reponse && dateLongue(e.limite_reponse)],
		["Message WhatsApp", e.message_envoi],
	];
	return (
		<Page titre={e.titre} scripts={["gestion"]}>
			<section class="contenu pile">
				<Onglets actif="evenements" />
				<div class="evenement consultation">
					<div>
						<h1>{e.titre}</h1>
						<div class={e.publie ? "etat" : "etat brouillon"}>
							<p>
								<strong>{statut(e)}</strong>. Client :{" "}
								<a href={`/admin/clients/${e.utilisateur_id}`}>{e.prenom}</a> ({e.email}).
							</p>
							<a href={`/i/${e.code}`} target="_blank">
								Voir comme un invité
							</a>
						</div>
						<div class={aFaire(e) ? "etat brouillon" : "etat"}>
							<p>
								<strong>Forfait {e.forfait_nom}</strong>, {nomPaiement(e).toLowerCase()}.
								{aFaire(e) && ` ${aFaire(e)}.`}
							</p>
							<div>
								<a href={`/admin/studio/${e.code}`}>Ouvrir dans le Studio</a>
								<a href={`/admin/commandes/${e.commande}`}>Ouvrir la commande</a>
							</div>
						</div>
						<dl class="chiffres">
							{[
								["Invités", st.total],
								["Personnes attendues", st.personnes],
								["Présents", st.oui],
								["Absents", st.non],
								["Sans réponse", st.attente],
							].map(([nom, n]) => (
								<div>
									<dt>{nom}</dt>
									<dd>{n}</dd>
								</div>
							))}
						</dl>
						<h2>Ce que le client a saisi</h2>
						<dl class="fiche">
							{saisie.map(
								([nom, valeur]) =>
									valeur && (
										<>
											<dt>{nom}</dt>
											<dd>{valeur}</dd>
										</>
									),
							)}
						</dl>
					</div>
					<aside>
						<Carte e={e} />
					</aside>
				</div>
			</section>
		</Page>
	);
}
