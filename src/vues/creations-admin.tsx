/** Administration des créations exclusives : la liste et ses indicateurs, le studio d'une commande, les réglages. */
import type { Child } from "hono/jsx";
import type { Range } from "../bibliotheque.tsx";
import { messagesClient } from "../creations/avis.ts";
import {
	annonce,
	correctionsDe,
	derniere,
	devisEn,
	lancee,
	nomEvenement,
} from "../creations/base.ts";
import type { Correction, Dossier, LigneDevis, Proposition, Tache } from "../creations/base.ts";
import type { Exemple } from "../creations/catalogue.ts";
import { INDICATEURS, STYLES, TOUS_TYPES } from "../creations/liste.ts";
import type { Bilan, Filtres, Indicateur, LigneAdmin } from "../creations/liste.ts";
import {
	aPartirDe,
	AVANT_PAIEMENT,
	complexiteDe,
	COMPLEXITES,
	CORRECTIONS,
	ETAPES,
	exigences,
	FICHIERS,
	FINIES,
	FORMATS_LIVRES,
	GENRES,
	MANUELLES,
	MAX_TEXTE,
	OFFRES,
	questionsDe,
	TOUTES_OFFRES,
} from "../creations/offres.ts";
import type { Etape, Vente } from "../creations/offres.ts";
import { fcfa, nombreLisible, PAIEMENTS } from "../forfaits.ts";
import { dateLongue, numeroLisible } from "../modele.ts";
import type { Erreurs } from "../saisie.ts";
import { Onglets } from "./admin.tsx";
import type { Liste } from "./admin.tsx";
import { Activer } from "./alertes.tsx";
import { StyleCreations, VueStyle } from "./creations.tsx";
import { Pages } from "./gestion.tsx";
import {
	Brief,
	Corrections,
	Echanges,
	EtatCreation,
	EtatPaiement,
	Evenement,
	IconeGenre,
	leJour,
	LignesDevis,
	Promesses,
	Versions,
} from "./mes-creations.tsx";
import { Champ, Page } from "./page.tsx";

const BASE = "/admin/creations";
const VUES: Record<Filtres["vue"], string> = {
	"": "Toutes",
	musique: "Musiques personnalisées",
	video: "Invitations vidéo",
	pack: "Packs combinés",
};
/** L'adresse de la liste, avec les filtres qui ne sont pas vides. */
const adresse = (f: Partial<Filtres>, base = BASE) => {
	const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
	return p.size ? `${base}?${p.toString()}` : base;
};
const Choisir = ({
	nom,
	label,
	choix,
	v,
	vide,
	id = nom,
}: {
	nom: string;
	label: string;
	choix: Record<string, string>;
	v: string;
	vide?: string;
	id?: string;
}) => (
	<Champ nom={id} label={label}>
		<select id={id} name={nom}>
			{vide !== undefined && <option value="">{vide}</option>}
			{Object.entries(choix).map(([cle, dit]) => (
				<option value={cle} selected={cle === v}>
					{dit}
				</option>
			))}
		</select>
	</Champ>
);

export const LignesCreations = ({ lignes }: { lignes: Array<LigneAdmin> }) => (
	<ul class="mes-creations">
		{lignes.map((x) => (
			<li>
				<IconeGenre genre={x.offre === "musique" ? "musique" : "video"} />
				<div>
					<b>
						<a href={`${BASE}/${x.reference}`}>
							{x.noms}, {nomEvenement(x).toLowerCase()}
						</a>
					</b>
					<small>
						{OFFRES[x.offre].nom}, {x.reference}, {x.client}, le {leJour(x.cree_le)}
					</small>
				</div>
				<p>
					{!!x.nouveau_admin && <span class="du-neuf">Nouveau</span>}
					{!!x.attente && <span class="etiquette-etat">Paiement à confirmer</span>}
					{(x.etapes.split(",") as Array<Etape>).map((e) => (
						<EtatCreation etape={e} />
					))}
					<small>
						{x.prix === null ? aPartirDe(x.prix_depart) : x.prix ? fcfa(x.prix) : "Offert"}
					</small>
				</p>
			</li>
		))}
	</ul>
);
/** En haut de l'administration, tant qu'une création attend quelque chose. */
export const CreationsEnCours = ({
	lignes,
	trouves,
}: {
	lignes: Array<LigneAdmin>;
	trouves: number;
}) =>
	lignes.length ? (
		<>
			<div class="ligne">
				<h2>Créations exclusives</h2>
				<a href={BASE}>{trouves > lignes.length ? `Voir les ${trouves} commandes` : "Tout voir"}</a>
			</div>
			<LignesCreations lignes={lignes} />
		</>
	) : null;

export const ListeCreations = ({
	lignes,
	trouves,
	filtres: f,
	bilan,
	...pages
}: Liste<LigneAdmin> & { filtres: Filtres; bilan: Bilan }) => {
	const { vue, etat, q, ...fins } = f,
		affine = Object.values(fins).some(Boolean);
	return (
		<Page titre="Gestion des créations exclusives" tete={<StyleCreations />}>
			<section class="contenu pile">
				<Onglets actif="creations" />
				<div class="ligne">
					<h1>Gestion des créations exclusives</h1>
					<a class="bouton second" href={`${BASE}/reglages`}>
						Prix et exemples
					</a>
				</div>
				<Activer compact pour="commandes" />
				<nav class="filtres" aria-label="Prestation">
					{Object.entries(VUES).map(([cle, nom]) => (
						<a
							href={adresse({ vue: cle as Filtres["vue"] })}
							aria-current={cle === vue ? "page" : undefined}
						>
							{nom}
						</a>
					))}
				</nav>
				<ul class="indicateurs">
					{Object.entries(INDICATEURS).map(([cle, [nom]]) => (
						<li>
							<a
								href={adresse({ vue, etat: cle === etat ? "" : (cle as Indicateur) })}
								aria-current={cle === etat ? "true" : undefined}
							>
								<b>{nombreLisible(bilan.comptes[cle as Indicateur])}</b> {nom}
							</a>
						</li>
					))}
				</ul>
				<dl class="chiffres recettes">
					{GENRES.filter((g) => vue === "" || vue === "pack" || vue === g).map((g) => (
						<div>
							<dt>Chiffre d'affaires, {OFFRES[g].nom.toLowerCase()}</dt>
							<dd>
								{nombreLisible(bilan.recettes[g])} <small>FCFA</small>
							</dd>
						</div>
					))}
				</dl>
				<form class="pile">
					<div class="recherche">
						<input
							type="search"
							name="q"
							value={q}
							placeholder="Client, référence, numéro, noms"
							aria-label="Chercher une création"
						/>
						<button class="bouton petit second">Chercher</button>
					</div>
					{vue && <input type="hidden" name="vue" value={vue} />}
					{etat && <input type="hidden" name="etat" value={etat} />}
					<details class="panneau" open={affine}>
						<summary>Affiner la liste</summary>
						<div class="grille affiner">
							<Champ nom="du" label="Demandée depuis le" type="date" value={f.du} />
							<Champ nom="au" label="Jusqu'au" type="date" value={f.au} />
							<Choisir nom="type" label="Événement" choix={TOUS_TYPES} v={f.type} vide="Tous" />
							<Choisir nom="style" label="Style" choix={STYLES} v={f.style} vide="Tous" />
							<Choisir nom="etape" label="Statut" choix={ETAPES} v={f.etape} vide="Tous" />
							<Choisir
								nom="paiement"
								label="Paiement"
								choix={PAIEMENTS}
								v={f.paiement}
								vide="Tous"
							/>
							<Champ nom="min" label="Montant, à partir de" type="number" min={0} value={f.min} />
							<Champ nom="max" label="Montant, jusqu'à" type="number" min={0} value={f.max} />
							<div class="large outils">
								<button class="bouton petit">Appliquer</button>
								{affine && <a href={adresse({ vue, etat })}>Tout effacer</a>}
							</div>
						</div>
					</details>
				</form>
				{lignes.length ? (
					<>
						<div class="ligne">
							<small>
								{nombreLisible(trouves)} commande{trouves > 1 ? "s" : ""}
							</small>
							<a href={adresse(f, "/admin/export/creations.csv")}>Télécharger pour Excel</a>
						</div>
						<LignesCreations lignes={lignes} />
					</>
				) : (
					<p class="vide">
						{etat || q || affine || vue
							? "Aucune commande ne correspond."
							: "Aucune demande pour l'instant. Elles arriveront ici dès qu'un client remplira un formulaire."}
					</p>
				)}
				<Pages {...pages} {...Object.fromEntries(Object.entries(f).filter(([, v]) => v))} />
			</section>
		</Page>
	);
};

// ---------- Le studio d'une commande ----------

const Vers = ({
	vers,
	children,
	...reste
}: {
	vers: string;
	children: Child;
	[attribut: string]: unknown;
}) => (
	<form method="post" action={vers} {...reste}>
		{children}
	</form>
);
const Texte = ({
	nom,
	label,
	id = nom,
	aide,
	v = "",
	requis = false,
}: {
	nom: string;
	label: string;
	id?: string;
	aide?: string;
	v?: string;
	requis?: boolean;
}) => (
	<Champ nom={id} label={label} aide={aide}>
		<textarea id={id} name={nom} rows={3} maxlength={MAX_TEXTE} required={requis}>
			{v}
		</textarea>
	</Champ>
);
const Whatsapp = ({
	href,
	second = false,
	children,
}: {
	href: string;
	second?: boolean;
	children: Child;
}) => (
	<a
		class={second ? "bouton second" : "bouton whatsapp"}
		href={href}
		target="_blank"
		rel="noopener noreferrer"
	>
		{children}
	</a>
);

/** Ce qui presse, en une phrase par chose à faire. */
function aFaire(d: Dossier): Array<[quoi: string, ancre: string]> {
	const { c } = d,
		plusieurs = d.taches.length > 1,
		envoye = devisEn(d, "envoye"),
		faire: Array<[string, string]> = [];
	if (annonce(d)) {
		faire.push([`Confirmer le paiement de ${fcfa(annonce(d)!.montant)}`, "argent"]);
	}
	if (c.prix === null && !envoye && d.taches.some((t) => t.etape !== "cancelled")) {
		faire.push(["Établir le devis", "devis"]);
	}
	for (const t of d.taches) {
		const nom = plusieurs ? ` (${OFFRES[t.genre].nom.toLowerCase()})` : "",
			sienne = d.corrections.filter((k) => k.tache_id === t.id);
		if (t.fichiers === "annonces" && !FINIES.includes(t.etape)) {
			faire.push([`Vérifier les fichiers reçus sur WhatsApp${nom}`, t.genre]);
		}
		if (sienne.some((k) => k.etat === "demandee")) {
			faire.push([`Répondre à une demande de correction${nom}`, t.genre]);
		} else if (sienne.some((k) => k.etat === "devis") && !envoye) {
			faire.push([`Envoyer le devis de la correction${nom}`, "devis"]);
		} else if (sienne.some((k) => k.etat === "acceptee")) {
			faire.push([`Faire la correction, puis envoyer la nouvelle version${nom}`, t.genre]);
		}
		if (t.etape === "paid" || t.etape === "assets_received") {
			faire.push([`Commencer la création${nom}`, t.genre]);
		} else if (t.etape === "in_production" || t.etape === "preview_ready") {
			faire.push([`Envoyer un aperçu${nom}`, t.genre]);
		} else if (t.etape === "final_version_ready") {
			faire.push([`Envoyer la version finale${nom}`, t.genre]);
		}
	}
	return faire;
}
const attente = (d: Dossier) =>
	devisEn(d, "envoye")
		? "Le client doit répondre au devis."
		: d.c.du > 0
			? `Le client doit payer ${fcfa(d.c.du)}.`
			: d.taches.some((t) => t.etape === "awaiting_client_approval")
				? "Le client doit donner son avis sur l'aperçu."
				: d.taches.some((t) => t.etape === "awaiting_assets")
					? "Le client doit envoyer ses fichiers."
					: d.taches.every((t) => t.etape === "cancelled")
						? "Cette commande est annulée."
						: "Rien pour l'instant.";

const LIGNES_LIBRES = 2;
/** Le devis à préparer : une ligne par élément, le prix toujours fixé à la main. */
function FaireDevis({
	d,
	base,
	saisi,
	erreur,
}: {
	d: Dossier;
	base: string;
	/** Un devis refusé par le serveur : on remontre ce qui était écrit. */
	saisi?: Proposition | undefined;
	erreur?: string | undefined;
}) {
	const envoye = devisEn(d, "envoye"),
		accepte = devisEn(d, "accepte"),
		brouillon = devisEn(d, "brouillon"),
		depuis: Proposition | undefined = saisi ?? brouillon ?? envoye ?? accepte,
		plusieurs = d.taches.length > 1,
		conseil = complexiteDe(d.taches.reduce((n, t) => n + exigences(t.genre, t.brief), 0));
	return (
		<form method="post" action={`${base}/devis`} class="pile faire-devis">
			{erreur && <p class="message erreur">{erreur}</p>}
			<p>
				Le client a vu « {aPartirDe(d.c.prix_depart).toLowerCase()} ». Le prix final est votre
				décision : rien ne s'ajoute tout seul. Laissez vides les lignes inutiles.
			</p>
			{d.taches.map((t) => {
				const lignes: Array<LigneDevis | null> =
					depuis?.lignes.filter((x) => x.genre === t.genre) ?? [];
				return (
					<div class="pile">
						{plusieurs && <h3>{OFFRES[t.genre].nom}</h3>}
						<ul class="lignes-devis">
							{[
								...lignes,
								...Array.from({ length: lignes.length ? LIGNES_LIBRES : 3 }, () => null),
							].map((x, n) => (
								<li>
									<input
										name={`${t.genre}_nom[]`}
										value={x?.nom ?? (n ? "" : OFFRES[t.genre].nom)}
										maxlength={120}
										placeholder={t.genre === "musique" ? "Enregistrement du chœur" : "Voix off"}
										aria-label="Élément"
									/>
									<input
										type="number"
										name={`${t.genre}_prix[]`}
										value={x ? x.prix : ""}
										min={0}
										inputmode="numeric"
										placeholder="Prix"
										aria-label="Prix en FCFA"
									/>
								</li>
							))}
						</ul>
						<Champ
							nom={`${t.genre}_corrections`}
							label="Corrections mineures comprises"
							type="number"
							min={0}
							max={20}
							value={String(depuis?.corrections[t.genre] ?? 1)}
							required
						/>
					</div>
				);
			})}
			<div class="grille">
				<Champ
					nom="livraison_le"
					label="Livraison estimée"
					type="date"
					value={depuis?.livraison_le ?? ""}
				/>
				<Choisir
					nom="complexite"
					label="Complexité"
					choix={COMPLEXITES}
					v={depuis?.complexite || conseil}
				/>
				<div class="large">
					<Texte
						nom="commentaire"
						label="Commentaire pour le client"
						v={depuis?.commentaire ?? ""}
						aide={`Le client lit ce commentaire, jamais la complexité. D'après sa demande, elle semble ${COMPLEXITES[conseil].toLowerCase()}.`}
					/>
				</div>
			</div>
			<div class="outils">
				<button class="bouton" name="suite" value="envoyer">
					{accepte
						? "Envoyer ce devis révisé"
						: envoye
							? "Remplacer le devis envoyé"
							: "Envoyer le devis"}
				</button>
				<button class="bouton second" name="suite" value="garder">
					Garder le brouillon
				</button>
			</div>
		</form>
	);
}
const ETATS_DEVIS = {
	brouillon: "Brouillon",
	envoye: "En attente de réponse",
	accepte: "Accepté",
	refuse: "Refusé",
	remplace: "Remplacé",
};
function PanneauDevis({
	d,
	base,
	messages,
	saisi,
	erreur,
}: {
	d: Dossier;
	base: string;
	messages: ReturnType<typeof messagesClient>;
	saisi?: Proposition | undefined;
	erreur?: string | undefined;
}) {
	const envoye = devisEn(d, "envoye"),
		accepte = devisEn(d, "accepte"),
		ouvert = !!erreur || (!envoye && !accepte) || !!devisEn(d, "brouillon"),
		genres = d.taches.map((t) => t.genre),
		faire = <FaireDevis d={d} base={base} saisi={saisi} erreur={erreur} />;
	return (
		<section class="panneau pile" id="devis">
			<h2>Devis</h2>
			{envoye && (
				<>
					<p class="attente">
						Devis de {envoye.total ? fcfa(envoye.total) : "0 FCFA, offert"} envoyé le{" "}
						{leJour(envoye.cree_le)}. Le client n'a pas encore répondu.
					</p>
					{messages.devis && (
						<div class="outils">
							<Whatsapp href={messages.devis}>Prévenir le client sur WhatsApp</Whatsapp>
						</div>
					)}
				</>
			)}
			{accepte && (
				<>
					<p>
						Accepté le {leJour(accepte.repondu_le ?? accepte.cree_le)}. C'est la référence : il ne
						change plus, sauf devis révisé accepté par le client.
					</p>
					<LignesDevis q={accepte} pack={genres.length > 1} />
					<Promesses q={accepte} genres={genres} />
				</>
			)}
			{ouvert ? (
				faire
			) : (
				<details>
					<summary>{accepte ? "Proposer un devis révisé" : "Modifier le devis"}</summary>
					{faire}
				</details>
			)}
			{d.devis.length > 0 && (
				<details>
					<summary>Historique des devis ({d.devis.length})</summary>
					<ol class="lignes">
						{d.devis.map((q) => (
							<li>
								<b>
									Version {q.version} : {fcfa(q.total)}
								</b>
								<span>{ETATS_DEVIS[q.etat]}</span>
								<small>
									{leJour(q.cree_le)}, {q.lignes.map((x) => `${x.nom} ${fcfa(x.prix)}`).join(", ")}
								</small>
								{q.motif && <small class="note">Le client a écrit : {q.motif}</small>}
							</li>
						))}
					</ol>
				</details>
			)}
		</section>
	);
}

const Trancher = ({ k, base }: { k: Correction; base: string }) => (
	<div class="avis-attendu">
		<p>
			<b>{CORRECTIONS[k.type].nom} demandée.</b> Elle n'est pas comprise dans le devis.
		</p>
		<q>{k.demande}</q>
		<Vers vers={`${base}/corrections/${k.id}`}>
			<Texte
				nom="reponse"
				id={`reponse-${k.id}`}
				label="Votre réponse au client"
				aide="Facultatif."
			/>
			<div class="outils">
				<button class="bouton petit" name="etat" value="acceptee">
					Accepter sans supplément
				</button>
				<button class="bouton petit second" name="etat" value="devis">
					Proposer un devis
				</button>
				<button class="lien danger" name="etat" value="refusee">
					Ne pas retenir
				</button>
			</div>
		</Vers>
	</div>
);
/** Une création : la demande, l'étape, les fichiers, les versions envoyées et les corrections. */
function Atelier({
	d,
	t,
	base,
	messages,
}: {
	d: Dossier;
	t: Tache;
	base: string;
	messages: ReturnType<typeof messagesClient>;
}) {
	const versions = d.versions.filter((v) => v.tache_id === t.id),
		liste = d.corrections.filter((k) => k.tache_id === t.id),
		{ prises } = correctionsDe(d, t),
		numero = (versions[0]?.numero ?? 0) + 1,
		payee = lancee(d.c) && t.etape !== "cancelled",
		finaleAvant = derniere(d, t)?.finale === 1,
		id = (nom: string) => `${t.genre}-${nom}`;
	return (
		<section class="panneau pile une-creation" id={t.genre}>
			<div class="tete-suivi">
				<IconeGenre genre={t.genre} />
				<h2>{OFFRES[t.genre].nom}</h2>
				<EtatCreation etape={t.etape} />
			</div>
			{liste
				.filter((k) => k.etat === "demandee")
				.map((k) => (
					<Trancher k={k} base={base} />
				))}
			{liste
				.filter((k) => k.etat === "acceptee")
				.map((k) => (
					<div class="avis-attendu">
						<p>
							<b>Correction à faire.</b>
						</p>
						<q>{k.demande}</q>
					</div>
				))}
			<details open={AVANT_PAIEMENT.includes(t.etape)}>
				<summary>La demande du client</summary>
				<Brief d={d} t={t} />
			</details>
			{payee ? (
				<>
					<Vers vers={`${base}/etape/${t.genre}`} class="poser">
						<Choisir
							nom="etape"
							id={id("etape")}
							label="Étape de la création"
							choix={Object.fromEntries(MANUELLES.map((e) => [e, ETAPES[e]]))}
							v={t.etape}
							{...(MANUELLES.includes(t.etape) ? null : { vide: ETAPES[t.etape] })}
						/>
						<button class="bouton petit second">Enregistrer</button>
					</Vers>
					<div class="envoi-version">
						<h3>Envoyer la version V{numero}</h3>
						<p>
							Ouvrez WhatsApp, joignez votre fichier et envoyez. Revenez ensuite ici pour le noter :
							le site garde la trace, jamais le fichier.
						</p>
						<div class="outils">
							<Whatsapp href={messages.apercu(t, numero)}>Envoyer un aperçu</Whatsapp>
							<Whatsapp href={messages.finale(t)}>Envoyer la version finale</Whatsapp>
						</div>
						<Vers vers={`${base}/versions/${t.genre}`}>
							<div class="reponses-a-toucher">
								{(["apercu", "finale"] as const).map((x) => (
									<label>
										<input
											type="radio"
											name="sorte"
											value={x}
											checked={
												(x === "finale") === (t.etape === "final_version_ready" || finaleAvant)
											}
										/>
										<span>
											<b>{x === "finale" ? "Version finale" : "Aperçu"}</b>
										</span>
									</label>
								))}
							</div>
							<fieldset class="formats">
								<legend>Formats livrés</legend>
								{FORMATS_LIVRES[t.genre].map((x, n) => (
									<label class="case">
										<input type="checkbox" name="formats[]" value={x} checked={!n} />
										<span>{x}</span>
									</label>
								))}
							</fieldset>
							<Texte
								nom="commentaire"
								id={id("commentaire")}
								label="Un mot pour le client"
								aide="Facultatif. Il le lit dans son espace."
							/>
							<button class="bouton petit">C'est envoyé, le noter</button>
						</Vers>
					</div>
				</>
			) : (
				t.etape === "new_request" && (
					<Vers vers={`${base}/etape/${t.genre}`}>
						<button class="bouton petit second" name="etape" value="under_review">
							Marquer comme étudiée
						</button>
					</Vers>
				)
			)}
			{t.etape !== "cancelled" && (
				<details open={t.fichiers === "annonces"}>
					<summary>Fichiers du client : {FICHIERS[t.fichiers].toLowerCase()}</summary>
					<Vers vers={`${base}/fichiers/${t.genre}`}>
						<Choisir
							nom="etat"
							id={id("fichiers")}
							label="Où en est-on"
							choix={Object.fromEntries(
								Object.entries(FICHIERS).filter(([cle]) => cle !== "annonces"),
							)}
							v={t.fichiers === "annonces" ? "recus" : t.fichiers}
						/>
						<Texte
							nom="mot"
							id={id("mot")}
							label="Ce qu'il manque"
							aide="Facultatif. Le client le lit dans son espace."
						/>
						<div class="outils">
							<button class="bouton petit">Enregistrer</button>
							<Whatsapp href={messages.fichiers} second>
								Demander sur WhatsApp
							</Whatsapp>
						</div>
					</Vers>
				</details>
			)}
			{!!versions.length && (
				<details open>
					<summary>Versions envoyées ({versions.length})</summary>
					<Versions versions={versions} />
				</details>
			)}
			{!!liste.length && (
				<details>
					<summary>
						Corrections ({liste.length}), {prises} sur {t.corrections} comprises utilisées
					</summary>
					<Corrections liste={liste} />
				</details>
			)}
		</section>
	);
}

function Argent({ d, base, enLigne }: { d: Dossier; base: string; enLigne: boolean }) {
	const { c } = d,
		attendu = annonce(d),
		rendre = d.paiements.filter((p) => p.confirme_le && p.montant > p.rembourse),
		saspay =
			enLigne &&
			d.paiements.some((p) => p.prestataire === "saspay" && p.statut === "pending" && p.session);
	return (
		<section class="panneau pile" id="argent">
			<h2>Paiement</h2>
			<dl class="somme">
				<div>
					<dt>{c.prix === null ? "Prix de départ" : "Prix accepté"}</dt>
					<dd>{c.prix === null ? fcfa(c.prix_depart) : c.prix ? fcfa(c.prix) : "Offert"}</dd>
				</div>
				<div>
					<dt>Reçu</dt>
					<dd>{fcfa(Math.max(0, c.paye))}</dd>
				</div>
				{c.rembourse > 0 && (
					<div>
						<dt>Remboursé</dt>
						<dd>{fcfa(c.rembourse)}</dd>
					</div>
				)}
				<div>
					<dt>Reste à payer</dt>
					<dd>{fcfa(c.du)}</dd>
				</div>
				<div>
					<dt>Statut</dt>
					<dd>
						<EtatPaiement c={c} />
					</dd>
				</div>
			</dl>
			{attendu && (
				<p class="attente">
					Le client annonce {fcfa(attendu.montant)}. Vérifiez sur votre compte avant de confirmer.
				</p>
			)}
			{(c.du > 0 || saspay) && (
				<Vers vers={`${base}/paiement`} class="outils">
					{c.du > 0 && (
						<button class="bouton petit" name="suite" value="recu">
							J'ai reçu {fcfa(attendu?.montant ?? c.du)}
						</button>
					)}
					{attendu && (
						<button class="bouton petit second" name="suite" value="refuse">
							Pas reçu
						</button>
					)}
					{saspay && (
						<button class="bouton petit second" name="suite" value="verifier">
							Vérifier chez SasPay
						</button>
					)}
				</Vers>
			)}
			{!!d.paiements.length && (
				<ul class="lignes">
					{d.paiements.map((p) => (
						<li>
							<b>{fcfa(p.montant)}</b>
							<span>
								{p.statut === "pending"
									? "En attente"
									: p.statut === "failed"
										? "Non abouti"
										: PAIEMENTS[p.statut]}
							</span>
							<small>
								{p.prestataire === "saspay" ? "SasPay" : "Hors ligne"}, {p.reference},{" "}
								{leJour(p.confirme_le ?? p.cree_le)}
							</small>
						</li>
					))}
				</ul>
			)}
			{rendre.map((p) => (
				<details>
					<summary>Noter un remboursement sur {fcfa(p.montant)}</summary>
					<Vers vers={`${base}/remboursement`} class="pile">
						<input type="hidden" name="paiement" value={p.id} />
						<Champ
							nom="montant"
							label="Montant déjà rendu, en FCFA"
							type="number"
							min={1}
							max={p.montant - p.rembourse}
							value={p.montant - p.rembourse}
							required
							aide="Rendez d'abord l'argent vous-même : rien ne part d'ici."
						/>
						<button class="bouton petit second">Noter</button>
					</Vers>
				</details>
			))}
		</section>
	);
}

export const StudioCreation = ({
	d,
	compte,
	enLigne,
	origine,
	saisi,
	erreur,
}: {
	d: Dossier;
	/** Le compte du client, s'il existe encore. */
	compte: { id: number; prenom: string } | null;
	enLigne: boolean;
	origine: string;
	saisi?: Proposition | undefined;
	erreur?: string | undefined;
}) => {
	const { c } = d,
		base = `${BASE}/${c.reference}`,
		messages = messagesClient(d, origine),
		faire = aFaire(d),
		annulable = c.paye <= 0 && d.taches.some((t) => !FINIES.includes(t.etape));
	return (
		<Page titre={`${c.noms}, ${c.reference}`} scripts={["creations"]} tete={<StyleCreations />}>
			<section class="contenu commande ma-creation">
				<div>
					<Onglets actif="creations" />
					<div>
						<h1>
							{OFFRES[c.offre].nom} pour {c.noms}
						</h1>
						<p>
							Commande <b>{c.reference}</b>, demandée le {leJour(c.cree_le)}
						</p>
					</div>
					<section class="panneau suite-creation">
						<h2>À faire maintenant</h2>
						{faire.length ? (
							<ul class="a-faire-creation">
								{faire.map(([quoi, ancre]) => (
									<li>
										<a href={`#${ancre}`}>{quoi}</a>
									</li>
								))}
							</ul>
						) : (
							<p>{attente(d)}</p>
						)}
						{messages.payer && !annonce(d) && !devisEn(d, "envoye") && (
							<div class="outils">
								<Whatsapp href={messages.payer}>Rappeler le paiement sur WhatsApp</Whatsapp>
							</div>
						)}
					</section>
					<PanneauDevis d={d} base={base} messages={messages} saisi={saisi} erreur={erreur} />
					{d.taches.map((t) => (
						<Atelier d={d} t={t} base={base} messages={messages} />
					))}
					<section class="panneau pile" id="echanges">
						<h2>Échanges, notes et historique</h2>
						<Vers vers={`${base}/message`}>
							<Texte nom="texte" label="Écrire" requis />
							<div class="outils">
								<button class="bouton petit" name="nature" value="message">
									Envoyer au client
								</button>
								<button class="bouton petit second" name="nature" value="note">
									Garder en note interne
								</button>
							</div>
							<small>Une note interne n'est jamais montrée au client.</small>
						</Vers>
						<Echanges d={d} />
					</section>
				</div>
				<aside class="pile">
					<section class="panneau pile">
						<h2>Client</h2>
						<dl class="brief">
							{(
								[
									["Nom", c.client],
									["WhatsApp", numeroLisible(c.whatsapp)],
									["E-mail", c.email],
									["Ville", [c.ville, c.pays].filter(Boolean).join(", ")],
								] as const
							).map(
								([nom, valeur]) =>
									valeur && (
										<div>
											<dt>{nom}</dt>
											<dd>{valeur}</dd>
										</div>
									),
							)}
							{d.taches.length > 1 && <Evenement d={d} />}
							{c.livraison_le && (
								<div>
									<dt>Livraison estimée</dt>
									<dd>{dateLongue(c.livraison_le)}</dd>
								</div>
							)}
						</dl>
						<Whatsapp href={messages.libre} second>
							Écrire au client
						</Whatsapp>
						{compte && <a href={`/admin/clients/${compte.id}`}>Compte de {compte.prenom}</a>}
						{d.carton && (
							<a href={`/admin/evenements/${d.carton.code}`}>Son carton : {d.carton.titre}</a>
						)}
					</section>
					<Argent d={d} base={base} enLigne={enLigne} />
					{annulable && (
						<Vers
							vers={`${base}/annuler`}
							data-confirmer="Annuler cette commande ? Le client en sera prévenu."
						>
							<button class="lien danger">Annuler cette commande</button>
						</Vers>
					)}
				</aside>
			</section>
		</Page>
	);
};

// ---------- Réglages ----------

const STYLES_VIDEO = Object.entries(questionsDe("video")["style"].choix ?? {}).filter(
	([cle]) => cle !== "autre",
);
export const ReglagesCreations = ({
	vente,
	erreurs = {},
	images,
	exemples,
	neuf = {},
}: {
	vente: Vente;
	erreurs?: Erreurs;
	images: Record<string, string>;
	exemples: Array<Exemple>;
	/** Un exemple refusé : on remontre ce qui était écrit. */
	neuf?: Partial<Exemple>;
}) => (
	<Page titre="Réglages des créations" tete={<StyleCreations />}>
		<section class="contenu pile reglages-creations">
			<Onglets actif="creations" />
			<p class="retour">
				<a href={BASE}>Créations exclusives</a>
			</p>
			<h1>Prix et exemples</h1>
			<form method="post" action={`${BASE}/reglages`} class="panneau pile">
				<h2>Prix de départ</h2>
				<p>
					Vos clients lisent « à partir de ». Le prix final est celui de votre devis. Une demande
					déjà envoyée garde le prix de départ que le client a lu.
				</p>
				<div class="prix-offres">
					{TOUTES_OFFRES.map((o) => (
						<div class="pile">
							<Champ
								nom={`${o}_prix`}
								label={`${OFFRES[o].nom}, en FCFA`}
								type="number"
								inputmode="numeric"
								min={1}
								value={String(vente[o].prix)}
								erreur={erreurs[`${o}_prix`]}
								required
							/>
							<label class="case">
								<input type="checkbox" name={`${o}_actif`} value="1" checked={vente[o].actif} />
								<span>Proposé aux clients</span>
							</label>
						</div>
					))}
				</div>
				<small>Le Pack Immersion demande que la musique et la vidéo soient proposées aussi.</small>
				<div>
					<button class="bouton">Enregistrer</button>
				</div>
			</form>
			<section class="panneau pile" id="exemples">
				<h2>Vos réalisations</h2>
				<p>
					Ajoutez le lien d'une chanson ou d'une vidéo publiée sur YouTube, TikTok ou ailleurs. Un
					lien YouTube se joue directement sur le site ; les autres s'ouvrent dans leur application.
					Demandez l'accord du client avant de montrer sa création.
				</p>
				{!!exemples.length && (
					<ul class="lignes">
						{exemples.map((x) => (
							<li>
								<b>{x.titre}</b>
								<span>{x.actif ? "Montrée" : "Cachée"}</span>
								<small>
									{OFFRES[x.genre].nom}
									{x.detail && `, ${x.detail}`},{" "}
									<a href={x.lien} target="_blank" rel="noopener noreferrer">
										{new URL(x.lien).host}
									</a>
								</small>
								<form method="post" action={`${BASE}/reglages/exemples/${x.id}`} class="outils">
									<a href={`${BASE}/reglages/image?pour=exemple-${x.id}`}>
										{x.image_id ? "Changer l'image" : "Choisir une image"}
									</a>
									<button class="lien" name="suite" value={x.actif ? "cacher" : "montrer"}>
										{x.actif ? "Cacher" : "Montrer"}
									</button>
									<button class="lien danger" name="suite" value="supprimer">
										Supprimer
									</button>
								</form>
							</li>
						))}
					</ul>
				)}
				<form method="post" action={`${BASE}/reglages/exemples`} class="grille">
					<Choisir
						nom="genre"
						label="Prestation"
						choix={{ musique: OFFRES.musique.nom, video: OFFRES.video.nom }}
						v={neuf.genre ?? "musique"}
					/>
					<Champ
						nom="titre"
						label="Titre"
						value={neuf.titre ?? ""}
						maxlength={80}
						erreur={erreurs["titre"]}
						placeholder="Chanson de mariage makossa"
						required
					/>
					<Champ
						nom="lien"
						label="Lien"
						type="url"
						value={neuf.lien ?? ""}
						maxlength={300}
						erreur={erreurs["lien"]}
						placeholder="https://youtu.be/…"
						required
					/>
					<Champ
						nom="detail"
						label="Un mot"
						value={neuf.detail ?? ""}
						maxlength={120}
						aide="Facultatif : mariage à Kribi, 1 minute."
					/>
					<div class="large">
						<button class="bouton">Ajouter cette réalisation</button>
					</div>
				</form>
			</section>
			<section class="panneau pile" id="styles">
				<h2>Images des styles de vidéo</h2>
				<p>
					Le client choisit son style en images. Remplacez celles du site par les vôtres, depuis
					votre <a href="/admin/bibliotheque">bibliothèque</a>.
				</p>
				<ul class="styles-video">
					{STYLES_VIDEO.map(([cle, x]) => (
						<li>
							<VueStyle cle={cle} images={images} />
							{x.nom}
							<form method="post" action={`${BASE}/reglages/image`} class="outils">
								<a href={`${BASE}/reglages/image?pour=style-${cle}`}>Changer</a>
								{images[cle] && (
									<>
										<input type="hidden" name="pour" value={`style-${cle}`} />
										<button class="lien" name="image" value="">
											Remettre celle du site
										</button>
									</>
								)}
							</form>
						</li>
					))}
				</ul>
			</section>
		</section>
	</Page>
);
/** Prendre une image dans la bibliothèque, pour un style ou une réalisation. */
export const ChoisirImage = ({
	pour,
	quoi,
	fichiers,
	...pages
}: {
	pour: string;
	quoi: string;
	fichiers: Array<Range>;
	page: number;
	pages: number;
}) => (
	<Page titre="Choisir une image">
		<section class="contenu pile">
			<Onglets actif="creations" />
			<p class="retour">
				<a href={`${BASE}/reglages`}>Prix et exemples</a>
			</p>
			<h1>Choisir une image</h1>
			<p>
				Pour « {quoi} ». L'image choisie devient visible par tous les visiteurs. Pour en ajouter
				une, passez par la <a href="/admin/bibliotheque">bibliothèque</a>.
			</p>
			{fichiers.length ? (
				<form method="post" action={`${BASE}/reglages/image`} class="choix-images">
					<input type="hidden" name="pour" value={pour} />
					{fichiers.map((f) => (
						<button name="image" value={f.id}>
							<img src={`/admin/bibliotheque/${f.id}/image?mini`} alt="" loading="lazy" />
							{f.nom}
						</button>
					))}
				</form>
			) : (
				<p class="vide">Votre bibliothèque est vide.</p>
			)}
			<Pages {...pages} pour={pour} />
		</section>
	</Page>
);
