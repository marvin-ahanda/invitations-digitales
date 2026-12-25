/** Les écrans des assistants : autorisation, connexions, demandes à approuver et journal. */
import { env } from "cloudflare:workers";
import type { Child } from "hono/jsx";
import type { Demande } from "../mcp/actions.ts";
import type { Evenement, Invite } from "../modele.ts";
import { Onglets } from "./admin.tsx";
import { Pages } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";

const ICI = "/admin/assistants";
const leMoment = (t: number | null) =>
	t
		? new Date(t + 3_600_000)
				.toISOString()
				.slice(0, 16)
				.replace(/^(\d+)-(\d+)-(\d+)T(\d+):(\d+)$/, "$3/$2/$1 à $4\u00A0h\u00A0$5")
		: "jamais";

export const PageRefus = ({ titre, children }: { titre: string; children?: Child }) => (
	<Page titre={titre}>
		<section class="contenu etroit pile">
			<h1>{titre}</h1>
			{children}
			<p>
				<a href="/evenements">Retour à mes événements</a>
			</p>
		</section>
	</Page>
);

/** L'administrateur accorde, ou non, l'accès demandé par un assistant. */
export const PageAccord = ({
	nom,
	fournisseur,
	hote,
	champs,
}: {
	nom: string;
	fournisseur: string;
	hote: string;
	champs: Record<string, string>;
}) => (
	<Page titre={`Relier ${fournisseur}`}>
		<section class="contenu etroit pile">
			<h1>Relier {fournisseur} à votre administration ?</h1>
			<div class="panneau pile">
				<p>
					<strong>Il pourra</strong> chercher et modifier les commandes, cartons, galeries, fichiers
					et listes d'invités de tous vos clients, et lire vos ventes.
				</p>
				<p>
					<strong>Il devra vous demander</strong> avant de supprimer, de rembourser, de fermer un
					compte, de changer un prix ou de publier sur un carton déjà partagé.
				</p>
				<p>
					<strong>Il ne pourra jamais</strong> voir vos mots de passe ni vos clés, ni changer qui
					est administrateur.
				</p>
				<small>
					L'accès sera remis à {hote}
					{nom && `, pour l'application qui se présente comme «\u00A0${nom}\u00A0»`}. N'acceptez que
					si vous venez vous-même de lancer cette connexion. Vous pourrez la couper à tout moment
					dans Administration, Assistants IA.
				</small>
			</div>
			<form method="post" class="actions">
				{Object.entries(champs).map(([cle, valeur]) => (
					<input type="hidden" name={cle} value={valeur} />
				))}
				<button class="bouton" name="accord" value="oui">
					Autoriser {fournisseur}
				</button>
				<button class="bouton second" name="accord" value="non">
					Refuser
				</button>
			</form>
		</section>
	</Page>
);

export interface LigneConnexion {
	id: number;
	nom: string;
	fournisseur: string;
	cree_le: number;
	utilise_le: number | null;
	expire_le: number;
}
export interface LigneMcp {
	id: number;
	fournisseur: string;
	auteur: string;
	outil: string;
	parametres: string;
	ressource: string;
	risque: "lecture" | "modification" | "sensible";
	resultat: "fait" | "refus" | "erreur" | "a_confirmer";
	erreur: string;
	confirmation: "" | "demandee" | "donnee" | "refusee";
	le: number;
}
const RISQUES = { lecture: "Lecture", modification: "Modification", sensible: "Sensible" };
const RESULTATS = {
	fait: "Fait",
	refus: "Refusé",
	erreur: "Erreur",
	a_confirmer: "Accord demandé",
};
const ACCORDS = {
	"": "",
	demandee: "",
	donnee: "Avec votre accord",
	refusee: "Vous avez refusé",
};
/** « {"order":"CT-00012"} » se lit mieux « order : CT-00012 ». */
const lisible = (json: string) => {
	try {
		return Object.entries(JSON.parse(json) as Record<string, unknown>)
			.map(([k, v]) => `${k} : ${typeof v === "string" ? v : JSON.stringify(v)}`)
			.join(", ");
	} catch {
		return json; // coupé pour tenir dans le journal
	}
};

export const PageAssistants = ({
	adresse,
	client,
	connexions,
	demandes,
	journal,
	page,
	pages,
	q,
	hotes,
}: {
	adresse: string;
	client: string;
	connexions: Array<LigneConnexion>;
	demandes: Array<Demande & { fournisseur: string }>;
	journal: Array<LigneMcp>;
	page: number;
	pages: number;
	q: string;
	hotes: string;
}) => (
	<Page titre="Assistants IA" scripts={["gestion"]}>
		<section class="contenu pile assistants">
			<Onglets actif="assistants" />
			<div>
				<h1>Assistants IA</h1>
				<p>
					Demandez à Claude ou à Grok de chercher une commande, préparer un carton ou faire vos
					comptes. Seul votre compte peut les relier.
				</p>
			</div>

			{demandes.length > 0 && (
				<div id="demandes" class="pile">
					<h2>À approuver</h2>
					{demandes.map((d) => (
						<form method="post" action={`${ICI}/demandes/${d.id}`} class="panneau pile demande">
							<p>{d.phrase}</p>
							<small>
								Demandé par {d.fournisseur}, le {leMoment(d.cree_le)}. Sans réponse, la demande
								s'éteint le {leMoment(d.expire_le)}.
							</small>
							<div class="actions">
								<button class="bouton petit" name="accord" value="oui">
									Approuver
								</button>
								<button class="bouton petit second" name="accord" value="non">
									Refuser
								</button>
							</div>
						</form>
					))}
				</div>
			)}

			<h2>Connexions</h2>
			{connexions.length ? (
				<ul class="connexions">
					{connexions.map((x) => (
						<li>
							<div>
								<strong>{x.fournisseur}</strong>
								<small>
									Relié le {leMoment(x.cree_le)}, dernière utilisation : {leMoment(x.utilise_le)}
								</small>
							</div>
							<form method="post" action={`${ICI}/revoquer`}>
								<button class="bouton petit second" name="connexion" value={x.id}>
									Couper
								</button>
							</form>
						</li>
					))}
				</ul>
			) : (
				<p class="vide">Aucun assistant n'est relié pour l'instant.</p>
			)}
			{connexions.length > 1 && (
				<form method="post" action={`${ICI}/revoquer`}>
					<button class="lien danger">Couper toutes les connexions</button>
				</form>
			)}

			<h2>Relier un assistant</h2>
			<div class="panneau pile">
				<p>
					Adresse à donner à l'assistant : <code>{adresse}</code>
				</p>
				<div>
					<button type="button" class="bouton petit second" data-copier={adresse}>
						Copier l'adresse
					</button>
				</div>
				<details open={!connexions.length}>
					<summary>Claude</summary>
					<ol>
						<li>
							Ouvrez{" "}
							<a href="https://claude.ai/customize/connectors" target="_blank" rel="noreferrer">
								les connecteurs de Claude
							</a>
							, puis touchez Ajouter et « Ajouter un connecteur personnalisé ».
						</li>
						<li>Collez l'adresse, donnez le nom {env.NOM_SITE}, puis validez.</li>
						<li>Touchez Connecter : ce site s'ouvre et vous demande votre accord.</li>
						<li>Dans une conversation, activez le connecteur, puis demandez.</li>
					</ol>
				</details>
				<details>
					<summary>Grok</summary>
					<ol>
						<li>
							Ouvrez{" "}
							<a href="https://grok.com/connectors" target="_blank" rel="noreferrer">
								les connecteurs de Grok
							</a>
							, puis New Connector et Custom.
						</li>
						<li>
							Collez l'adresse. Si Grok demande un identifiant (OAuth Client ID), écrivez{" "}
							<code>{client}</code> et laissez le secret vide.
						</li>
						<li>Connectez-vous : ce site vous demande votre accord.</li>
					</ol>
					<small>Selon votre abonnement Grok, les connecteurs personnalisés peuvent manquer.</small>
				</details>
				<details>
					<summary>Un assistant est refusé ?</summary>
					<form method="post" action={`${ICI}/adresses`} class="pile">
						<Champ
							nom="hotes"
							label="Autres sites autorisés à recevoir l'accès"
							aide="Claude et Grok sont déjà permis. N'ajoutez un site que si vous le connaissez : un par ligne."
						>
							<textarea id="hotes" name="hotes" rows={2} maxlength={600}>
								{hotes}
							</textarea>
						</Champ>
						<div>
							<button class="bouton petit second">Enregistrer</button>
						</div>
					</form>
				</details>
			</div>

			<h2>Journal</h2>
			<form class="recherche" role="search">
				<input
					type="search"
					name="q"
					value={q}
					placeholder="Outil, commande ou assistant"
					aria-label="Chercher dans le journal"
				/>
				<button class="bouton petit second">Chercher</button>
			</form>
			{journal.length ? (
				<ul class="connexions journal-mcp">
					{journal.map((j) => (
						<li>
							<div>
								<strong>{j.outil}</strong>
								<span class={`issue ${j.resultat}`}>{RESULTATS[j.resultat]}</span>
								<small>
									{[
										`n° ${j.id}`,
										leMoment(j.le),
										`${j.auteur}, avec ${j.fournisseur}`,
										RISQUES[j.risque],
										ACCORDS[j.confirmation],
										j.ressource,
									]
										.filter(Boolean)
										.join(" · ")}
								</small>
								{lisible(j.parametres) && <small>{lisible(j.parametres)}</small>}
								{j.erreur && <small class="faute">{j.erreur}</small>}
							</div>
						</li>
					))}
				</ul>
			) : (
				<p class="vide">{q ? "Rien ne correspond." : "Chaque opération sera notée ici."}</p>
			)}
			<Pages page={page} pages={pages} q={q} />
		</section>
	</Page>
);

/** Les QR codes d'entrée, à imprimer. Chaque image se charge à part, quand elle devient visible. */
export const PageQr = ({
	e,
	invites,
	page,
	pages,
}: {
	e: Evenement;
	invites: Array<Invite>;
	page: number;
	pages: number;
}) => (
	<Page titre={`QR codes, ${e.titre}`}>
		<section class="contenu pile">
			<div>
				<p class="retour">
					<a href={`/admin/studio/${e.code}`}>{e.titre}</a>
				</p>
				<h1>QR codes des invités</h1>
				<p>À montrer à l'entrée. Touchez une image pour la télécharger.</p>
			</div>
			{invites.length ? (
				<ul class="codes-qr">
					{invites.map((i) => {
						const image = `/admin/export/qr/${e.code}/${i.id}.svg`;
						return (
							<li>
								<a href={image} download={`qr-${i.nom}.svg`}>
									<img
										src={image}
										alt={`QR code de ${i.nom}`}
										width={160}
										height={160}
										loading="lazy"
									/>
								</a>
								<strong>{i.nom}</strong>
								<small>
									{i.places} place{i.places > 1 ? "s" : ""}
									{i.numero_table && `, ${i.numero_table}`}
								</small>
							</li>
						);
					})}
				</ul>
			) : (
				<p class="vide">La liste est vide.</p>
			)}
			<Pages page={page} pages={pages} q="" />
		</section>
	</Page>
);
