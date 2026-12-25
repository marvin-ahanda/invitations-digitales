/** Écrans du propriétaire du site. Les invités y sont comptés, jamais nommés. */
import { html } from "hono/html";
import type { Child } from "hono/jsx";
import type { Gere } from "../acces.ts";
import { PRODUCTION } from "../forfaits.ts";
import type { Paiement, Production } from "../forfaits.ts";
import {
	couleursTheme,
	dateLongue,
	etatPhoto,
	FORMULES,
	FUSEAUX,
	heureLongue,
	limites,
	nomType,
	programme,
} from "../modele.ts";
import type { Evenement, Stats } from "../modele.ts";
import { lireOuverture } from "../ouvertures/index.tsx";
import { MAX_PAIEMENT } from "../reglages.ts";
import type { Reglages } from "../reglages.ts";
import type { Erreurs } from "../saisie.ts";
import { AFFICHES, cleAffiche, nomModele } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { nomPaiement } from "./forfait.tsx";
import { Pages, s, statut } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";

export interface Client {
	id: number;
	prenom: string;
	email: string;
	formule: string;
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
	| "photo_posee_le"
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
	photos: ["/admin/photos", "Photos"],
	bibliotheque: ["/admin/bibliotheque", "Bibliothèque"],
	clients: ["/admin/clients", "Clients"],
	tarifs: ["/admin/tarifs", "Tarifs"],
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
	e: Pick<LigneEvenement, "modele" | "production"> & Parameters<typeof etatPhoto>[0],
) =>
	cleAffiche(e.modele) && etatPhoto(e) === "a_replacer"
		? "Modèle changé, photo à recadrer"
		: e.production && !["envoye", "valide"].includes(e.production) && PRODUCTION[e.production];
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
	...pages
}: Liste<LigneEvenement> & { q: string; photos: number }) => (
	<Page titre="Événements des clients">
		<section class="contenu pile">
			<Onglets actif="evenements" />
			<h1>{nombre(trouves, "événement")}</h1>
			{photos > 0 && (
				<div class="etat brouillon">
					<p>
						{photos === 1 ? "Un montage de photo attend" : `${photos} montages de photo attendent`}{" "}
						d'être fait{s(photos)}.
					</p>
					<a href="/admin/photos">Voir</a>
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

export const ListePhotos = ({ lignes, trouves, ...pages }: Liste<LigneEvenement>) => (
	<Page titre="Montages à faire">
		<section class="contenu pile">
			<Onglets actif="photos" />
			<div>
				<h1>{trouves ? `${nombre(trouves, "montage")} à faire` : "Montages à faire"}</h1>
				<p>Les forfaits prioritaires sont en haut. Ouvrez une ligne, puis sa commande.</p>
			</div>
			<ul class="invites fiches">{lignes.map((e) => ligneEvenement(e, true))}</ul>
			{!lignes.length && (
				<p class="vide">
					Aucun montage en attente. Quand un client envoie sa photo, sa demande arrive ici.
				</p>
			)}
			<Pages {...pages} q="" />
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
			<Recherche q={q} indication="Prénom ou e-mail" />
			<ul class="invites fiches">{lignes.map(ligneClient)}</ul>
			{!lignes.length && <p class="vide">Aucun client ne correspond.</p>}
			<Pages {...pages} q={q} />
		</section>
	</Page>
);

const contenu = (formule: string) =>
	formule === "pro"
		? "le forfait le plus complet est offert à chacun de ses nouveaux événements"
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
			<h2>{nombre(trouves, "événement")}</h2>
			<ul class="invites fiches">{lignes.map((e) => ligneEvenement(e, false))}</ul>
			<Pages {...pages} q="" />
		</section>
	</Page>
);

/** On glisse la photo du client sur son carton, on l'ajuste, on l'enregistre (public/js/pose.js). */
export function PosePhoto({ e }: { e: Evenement }) {
	const cle = cleAffiche(e.modele),
		reglage = (nom: string, label: string, min: number, max: number, valeur: number) => (
			<label class="reglage">
				{label}
				<input type="range" name={nom} min={min} max={max} value={valeur} />
			</label>
		);
	return (
		<Page titre="Poser la photo" scripts={["pose"]}>
			<section
				class="contenu evenement pose"
				id="pose"
				data-pose={JSON.stringify({
					code: e.code,
					modele: e.modele,
					place: AFFICHES[cle].personne,
					contour: cle === "chiffres",
					gris: ["petales", "ciel", "adieu"].includes(cle),
				})}
			>
				<aside>
					<Carte e={e} />
				</aside>
				<div>
					<p class="retour">
						<a href={`/admin/evenements/${e.code}`}>{e.titre}</a>
					</p>
					<h1>Poser la photo</h1>
					<p>Modèle {nomModele(e.modele)}</p>
					<label class="depot">
						<strong data-titre>Choisir la photo du client</strong>
						<small>
							Retirez d'abord son fond, par exemple avec Adobe Express, qui est gratuit, puis
							enregistrez-la en PNG transparent. Vous pouvez en poser jusqu'à quatre.
						</small>
						<input type="file" accept="image/*" multiple />
					</label>
					<div class="pile" data-reglages hidden>
						<p>
							<small>
								Sur le carton, glissez la photo avec un doigt. Avec deux doigts, ou la molette de la
								souris, changez sa taille.
							</small>
						</p>
						<div class="filtres" data-choix />
						{reglage("taille", "Taille", 20, 300, 100)}
						{reglage("angle", "Inclinaison", -30, 30, 0)}
						{reglage("fondu", "Fondu du bas", 0, 70, 0)}
						<label class="case">
							<input type="checkbox" name="miroir" />
							<span>Retourner comme dans un miroir</span>
						</label>
						<label class="case">
							<input type="checkbox" name="gris" />
							<span>Noir et blanc</span>
						</label>
						<label class="case">
							<input type="checkbox" name="contour" />
							<span>Contour blanc</span>
						</label>
						<button type="button" class="lien" data-retirer>
							Enlever cette photo
						</button>
					</div>
					<p class="erreur-champ" role="status" />
					<div class="actions">
						<button type="button" class="bouton" data-poser disabled>
							Enregistrer sur le carton
						</button>
						<a href={`/admin/evenements/${e.code}`}>Annuler</a>
					</div>
				</div>
			</section>
		</Page>
	);
}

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
					aide="Le solde se règle après la livraison du montage. À 100, tout se paie à la commande."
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
		["Inscription libre", e.inscription_libre ? "Oui" : "Non"],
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
							<a href={`/admin/commandes/${e.commande}`}>Ouvrir la commande</a>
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
