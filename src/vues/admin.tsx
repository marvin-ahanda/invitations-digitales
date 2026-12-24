/** Écrans du propriétaire du site. Les invités y sont comptés, jamais nommés. */
import { html } from "hono/html";
import type { Child } from "hono/jsx";
import {
	couleursTheme,
	dateLongue,
	FORMULES,
	FUSEAUX,
	heureLongue,
	limites,
	programme,
	TYPES,
} from "../modele.ts";
import type { Evenement, Stats } from "../modele.ts";
import { lireOuverture } from "../ouvertures/index.tsx";
import { lireModele } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { Pages, s, statut } from "./gestion.tsx";
import { Page } from "./page.tsx";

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
	"code" | "titre" | "date" | "lieu" | "publie" | "prenom" | "email"
> & { invites: number };
export interface Liste<T> {
	lignes: Array<T>;
	trouves: number;
	page: number;
	pages: number;
}

const nombre = (n: number, nom: string) => `${n.toLocaleString("fr-FR")} ${nom}${s(n)}`;

const Onglets = ({ actif }: { actif: "evenements" | "clients" }) => (
	<nav class="filtres" aria-label="Administration">
		<a href="/admin" aria-current={actif === "evenements" ? "page" : undefined}>
			Événements
		</a>
		<a href="/admin/clients" aria-current={actif === "clients" ? "page" : undefined}>
			Clients
		</a>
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

/** Le client n'est pas rappelé sur sa propre fiche. */
const ligneEvenement = (e: LigneEvenement, avecClient: boolean) =>
	html`<li>
		<div>
			<a href="/admin/evenements/${e.code}">${e.titre}</a>
			<small>${dateLongue(e.date)}, ${e.lieu}</small>
			<small>${avecClient && `${e.prenom} (${e.email}), `}${nombre(e.invites, "invité")}</small>
		</div>
		<span class="statut${statut(e) === "En ligne" ? " oui" : ""}">${statut(e)}</span>
	</li>`;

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
	...pages
}: Liste<LigneEvenement> & { q: string }) => (
	<Page titre="Événements des clients">
		<section class="contenu pile">
			<Onglets actif="evenements" />
			<h1>{nombre(trouves, "événement")}</h1>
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

export function FicheEvenement({ e, s: st }: { e: Evenement & Client; s: Stats }) {
	const { theme, variante } = lireModele(e.modele);
	const etapes = programme(e).map((x) =>
		[`${heureLongue(x.heure)} : ${x.titre}`, x.lieu].filter(Boolean).join(", "),
	);
	const saisie: Array<[string, Child]> = [
		["Référence", e.code],
		["Type d'événement", TYPES[e.type].nom],
		["Décor", `${theme.nom} ${variante.nom}`],
		["Ouverture", lireOuverture(e.ouverture).nom],
		["Qui invite", e.surtitre],
		["Noms ou titre", e.titre],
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
		<Page titre={e.titre}>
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
