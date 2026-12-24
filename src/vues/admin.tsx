/** Écrans du propriétaire du site. Les invités y sont comptés, jamais nommés. */
import { html } from "hono/html";
import type { Child } from "hono/jsx";
import type { Gere } from "../acces.ts";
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
import type { EtatPhoto, Evenement, Stats } from "../modele.ts";
import { lireOuverture } from "../ouvertures/index.tsx";
import { REGLAGES } from "../reglages.ts";
import type { Reglages } from "../reglages.ts";
import type { Erreurs } from "../saisie.ts";
import { AFFICHES, cleAffiche, nomModele } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { Pages, s, statut } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";
import { Tarif } from "./photo.tsx";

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
	| "photo_payee_le"
	| "photo_posee_le"
	| "photo_modele"
> & { invites: number };
export interface Liste<T> {
	lignes: Array<T>;
	trouves: number;
	page: number;
	pages: number;
}

const nombre = (n: number, nom: string) => `${n.toLocaleString("fr-FR")} ${nom}${s(n)}`;

const ONGLETS = {
	evenements: ["/admin", "Événements"],
	photos: ["/admin/photos", "Photos"],
	clients: ["/admin/clients", "Clients"],
	reglages: ["/admin/reglages", "Réglages"],
};
const Onglets = ({ actif }: { actif: keyof typeof ONGLETS }) => (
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

/** Ce qui reste à faire pour la photo d'un client, dit au propriétaire du site. */
const A_FAIRE: Partial<Record<EtatPhoto, string>> = {
	demandee: "Photo demandée, paiement à vérifier",
	payee: "Photo payée, à poser",
	a_replacer: "Modèle changé, photo à recadrer",
};
/** Le client n'est pas rappelé sur sa propre fiche. */
const ligneEvenement = (e: LigneEvenement, avecClient: boolean) => {
	const photo = cleAffiche(e.modele) && A_FAIRE[etatPhoto(e)];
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
						{photos === 1 ? "Une photo attend" : `${photos} photos attendent`} d'être payée
						{s(photos)} ou posée{s(photos)}.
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
	<Page titre="Photos à poser">
		<section class="contenu pile">
			<Onglets actif="photos" />
			<div>
				<h1>{trouves ? `${nombre(trouves, "photo")} à poser` : "Photos à poser"}</h1>
				<p>Les photos déjà payées sont en haut. Ouvrez une ligne pour la suite.</p>
			</div>
			<ul class="invites fiches">{lignes.map((e) => ligneEvenement(e, true))}</ul>
			{!lignes.length && (
				<p class="vide">
					Aucune photo en attente. Quand un client choisit l'option « Votre photo », sa demande
					arrive ici.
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

const contenu = (formule: string) => {
	const l = limites(formule);
	return `${nombre(l.evenements, "événement")} à venir et ${nombre(l.invites, "invité")} par événement`;
};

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
					<strong>Formule {limites(u.formule).nom}</strong> : {contenu(u.formule)}.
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

/** Le jour d'un instant noté dans la base, à l'heure de Douala. */
const leJour = (ms: number) =>
	`le ${dateLongue(new Date(ms + 3_600_000).toISOString().slice(0, 10))}`;

const Suite = ({ choix, principal, nom }: { choix: string; principal?: boolean; nom: string }) => (
	<button class={principal ? "bouton petit" : "lien"} name="photo" value={choix}>
		{nom}
	</button>
);

/** La photo du client : où elle en est, et le geste suivant. */
function PhotoClient({ e, origine }: { e: Evenement & Client; origine: string }) {
	const etat = etatPhoto(e);
	if (!cleAffiche(e.modele)) {
		return etat ? (
			<div class="etat brouillon">
				<p>
					<strong>Photo du client</strong> : il a choisi un décor libre, sans place pour elle.
				</p>
			</div>
		) : null;
	}
	const TEXTES: Record<EtatPhoto, string> = {
		"": "il ne l'a pas demandée.",
		demandee: `demandée ${leJour(e.photo_demandee_le ?? 0)}. Vérifiez son paiement sur WhatsApp.`,
		payee: `payée ${leJour(e.photo_payee_le ?? 0)}. Il reste à la poser.`,
		posee: `sur le carton depuis ${leJour(e.photo_posee_le ?? 0)}.`,
		a_replacer: "il a changé de modèle depuis. Elle est à recadrer pour le nouveau.",
	};
	const poser = etat === "payee" || etat === "a_replacer";
	return (
		<div class={etat && etat !== "posee" ? "etat brouillon" : "etat"}>
			<p>
				<strong>Photo du client</strong> : {TEXTES[etat]}
			</p>
			<form method="post" action={`/admin/evenements/${e.code}/suivi`}>
				{!e.photo_payee_le && (
					<Suite choix="payee" principal={etat === "demandee"} nom="Paiement reçu" />
				)}
				<a class={poser ? "bouton petit" : undefined} href={`/admin/evenements/${e.code}/photo`}>
					{etat === "posee" ? "Changer la photo" : "Poser la photo"}
				</a>
				{etat === "posee" && (
					<button
						type="button"
						class="lien"
						data-copier={`Bonjour ${e.prenom}, votre photo est sur votre carton « ${e.titre} ». Vous pouvez le voir ici : ${origine}/evenements/${e.code}`}
					>
						Copier le message pour le client
					</button>
				)}
				{!!e.photo_posee_le && <Suite choix="retirer" nom="Retirer la photo" />}
				{etat === "payee" && <Suite choix="impayee" nom="Annuler le paiement" />}
				{etat === "demandee" && <Suite choix="classer" nom="Classer sans suite" />}
			</form>
		</div>
	);
}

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

export const PageReglages = ({ r, erreurs = {} }: { r: Reglages; erreurs?: Erreurs }) => (
	<Page titre="Réglages">
		<section class="contenu pile">
			<Onglets actif="reglages" />
			<div>
				<h1>Réglages</h1>
				<p>L'option « Votre photo sur le carton », telle que vos clients la découvrent.</p>
			</div>
			<form method="post" class="pile reglages">
				<Champ
					nom="prix_photo"
					label="Prix de la photo"
					value={r.prix_photo}
					maxlength={REGLAGES.prix_photo}
					placeholder="Exemple : 5 000 F CFA"
					erreur={erreurs["prix_photo"]}
				/>
				<Champ
					nom="paiement"
					label="Comment vous payer"
					aide="Service, numéro et nom du compte. Tous vos clients connectés peuvent le lire."
					erreur={erreurs["paiement"]}
				>
					<textarea
						id="paiement"
						name="paiement"
						rows={4}
						maxlength={REGLAGES.paiement}
						placeholder={
							"Exemple :\nOrange Money, numéro et nom du compte\nMTN MoMo, numéro et nom du compte"
						}
					>
						{r.paiement}
					</textarea>
				</Champ>
				<div>
					<button class="bouton">Enregistrer</button>
				</div>
			</form>
			<h2>Dans la fenêtre de paiement</h2>
			<Tarif r={r} />
		</section>
	</Page>
);

export function FicheEvenement({
	e,
	s: st,
	origine,
}: {
	e: Evenement & Client & Pick<Gere, "equipe" | "supprime_par">;
	s: Stats;
	origine: string;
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
								<a href={`/admin/clients/${e.utilisateur_id}`}>{e.prenom}</a> ({e.email}), formule{" "}
								{limites(e.formule).nom}.
							</p>
							<a href={`/i/${e.code}`} target="_blank">
								Voir comme un invité
							</a>
						</div>
						<PhotoClient e={e} origine={origine} />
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
