/** Les écrans du Studio de production. */
import type { Child } from "hono/jsx";
import { messagePret, whatsappPret } from "../avis.ts";
import type { Dossier } from "../commandes.ts";
import type { Fichier } from "../fichiers.ts";
import { ETAPES_MANUELLES, nombreLisible, numero, peut, PRODUCTION } from "../forfaits.ts";
import type { Forfait, Paiement, Production } from "../forfaits.ts";
import {
	aCouverture,
	couleursTheme,
	dateLongue,
	etatPhoto,
	FUSEAUX,
	heureLongue,
	nomType,
	numeroLisible,
	programme,
	TYPES,
} from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { lireOuverture } from "../ouvertures/index.tsx";
import { AFFICHES, cleAffiche, nomModele } from "../themes.ts";
import {
	brouillonDe,
	conflits,
	differences,
	fondre,
	habiller,
	presenteeDe,
	STATUTS,
	travail,
} from "../versions.ts";
import type { Atelier, Cle, Contenu, Version } from "../versions.ts";
import { resumeStyle } from "../style.ts";
import { Onglets } from "./admin.tsx";
import type { Liste } from "./admin.tsx";
import { lireCadrage } from "../premiere/cadrage.ts";
import { Carte } from "./carte.tsx";
import { classePaiement, nomPaiement } from "./forfait.tsx";
import { Cadres } from "./galerie.tsx";
import { Pages, s } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";

const oui = (x: unknown) => (x ? "Oui" : "Non");
/** Le nom de chaque champ d'un carton, et comment sa valeur se lit. */
const CHAMPS: Partial<Record<Cle, [nom: string, valeur?: (x: Contenu) => string]>> = {
	couverture_id: [
		"Couverture",
		(x) => (x.couverture_id ? "Image importée" : "Composée par le site"),
	],
	calque_id: ["Photo posée à la main", (x) => (x.calque_id ? "Posée" : "Aucune")],
	portrait_id: ["Photo du client", (x) => (x.portrait_id ? "Choisie" : "Aucune")],
	cadrage: [
		"Place de la photo",
		(x) => {
			const cadrage = lireCadrage(x.cadrage),
				[dx, dy, taille] = cadrage?.d ?? [0, 0, 1],
				place =
					dx || dy || taille !== 1
						? `Décalée de ${dx} et ${dy}, taille ${Math.round(taille * 100)} %`
						: "Au centre";
			return cadrage?.deux ? `${place}, avec une seconde photo` : place;
		},
	],
	galerie: ["Galerie", (x) => `${x.galerie.filter(Boolean).length} photo(s)`],
	galerie_titre: ["Titre de la galerie"],
	galerie_active: ["Galerie montrée aux invités", (x) => oui(x.galerie_active)],
	modele: ["Première page", (x) => nomModele(x.modele)],
	style: ["Style", resumeStyle],
	ouverture: ["Ouverture", (x) => lireOuverture(x.ouverture).nom],
	type: ["Type d'événement", (x) => TYPES[x.type]?.nom ?? x.type],
	nom_type: ["Nom de l'événement"],
	age: ["Âge ou années", (x) => String(x.age || "")],
	surtitre: ["Qui invite"],
	titre: ["Noms ou titre"],
	phrase: ["Phrase d'invitation"],
	date: ["Date", (x) => dateLongue(x.date)],
	heure: ["Heure", (x) => heureLongue(x.heure)],
	fuseau: ["Fuseau horaire", (x) => FUSEAUX[x.fuseau] ?? x.fuseau],
	lieu: ["Lieu"],
	adresse: ["Adresse"],
	lien_carte: ["Lien Google Maps"],
	tenue: ["Thème"],
	couleurs: [
		"Couleurs du thème",
		(x) =>
			couleursTheme(x)
				.map((c) => c.nom)
				.join(", "),
	],
	contact: ["Contact"],
	mot: ["Mot aux invités"],
	programme: [
		"Programme",
		(x) =>
			programme(x)
				.map((p) => `${heureLongue(p.heure)} ${p.titre}${p.lieu && `, ${p.lieu}`}`)
				.join("\n"),
	],
	limite_reponse: [
		"Répondre avant le",
		(x) => (x.limite_reponse ? dateLongue(x.limite_reponse) : ""),
	],
	indicatif: ["Indicatif"],
	message_envoi: ["Message WhatsApp"],
};
export interface Changement {
	nom: string;
	avant: string;
	apres: string;
}
/** Ce qui distingue deux contenus, en mots. */
export const changements = (avant: Contenu, apres: Contenu): Array<Changement> =>
	differences(avant, apres).flatMap((k) => {
		const champ = CHAMPS[k];
		if (!champ) {
			return [];
		}
		const lire = champ[1] ?? ((x: Contenu) => String(x[k] ?? ""));
		return [{ nom: champ[0], avant: lire(avant), apres: lire(apres) }];
	});
export const nomsChanges = (avant: Contenu, apres: Contenu) =>
	changements(avant, apres).map((x) => x.nom);

export const Comparaison = ({ lignes }: { lignes: Array<Changement> }) => (
	<dl class="comparaison">
		{lignes.map((x) => (
			<div>
				<dt>{x.nom}</dt>
				<dd>
					<del>{x.avant || "Vide"}</del>
					<ins>{x.apres || "Vide"}</ins>
				</dd>
			</div>
		))}
	</dl>
);

/** « 25 décembre, 14 h 05 », à l'heure de Douala. */
export const moment = (t: number) =>
	new Date(t).toLocaleString("fr-FR", {
		timeZone: "Africa/Douala",
		day: "numeric",
		month: "long",
		hour: "2-digit",
		minute: "2-digit",
	});

// ---------- Tableau ----------

export const RACCOURCIS: Record<string, string> = {
	"": "Tout",
	a_faire: "À faire",
	photos: "Photos attendues",
	montages: "Montages en cours",
	client: "Chez le client",
	corrections: "Corrections",
	a_publier: "À publier",
};
export type LigneStudio = Pick<
	Evenement,
	| "code"
	| "titre"
	| "type"
	| "nom_type"
	| "date"
	| "modele"
	| "publie"
	| "couverture_id"
	| "calque_id"
	| "photo_modele"
	| "photo_demandee_le"
> & {
	production: Production;
	commande: number;
	forfait_nom: string;
	nombre_invites: number;
	paiement: Paiement;
	prenom: string;
	email: string;
	telephone: string;
	prioritaire: number;
	/** La photo posée est cadrée pour un autre modèle. */
	recadrer: number;
	photos: number;
	version: string | null;
};
const FINIES = new Set<Production>(["received", "published", "completed"]);

export const ListeStudio = ({
	lignes,
	trouves,
	criteres,
	grille,
	...pages
}: Liste<LigneStudio> & {
	criteres: Record<"q" | "raccourci" | "type" | "forfait" | "statut", string>;
	grille: Array<Forfait>;
}) => {
	const choix = (
		nom: "type" | "forfait" | "statut",
		tout: string,
		liste: Array<[string, string]>,
	) => (
		<select name={nom} aria-label={tout}>
			<option value="">{tout}</option>
			{liste.map(([valeur, texte]) => (
				<option value={valeur} selected={criteres[nom] === valeur}>
					{texte}
				</option>
			))}
		</select>
	);
	return (
		<Page titre="Studio de production">
			<section class="contenu pile">
				<Onglets actif="studio" />
				<div>
					<h1>Studio de production</h1>
					<p>
						Les cartons de tous vos clients. Ouvrez-en un pour changer sa couverture, sa galerie ou
						ses textes, puis le présenter au client.
					</p>
				</div>
				<nav class="filtres" aria-label="Raccourcis">
					{Object.entries(RACCOURCIS).map(([cle, nom]) => (
						<a
							href={cle ? `/admin/studio?raccourci=${cle}` : "/admin/studio"}
							aria-current={cle === criteres.raccourci ? "page" : undefined}
						>
							{nom}
						</a>
					))}
				</nav>
				<form class="recherche tri" role="search">
					<input
						type="search"
						name="q"
						value={criteres.q}
						placeholder="Commande, client, téléphone, e-mail"
						aria-label="Chercher un carton"
					/>
					{criteres.raccourci && (
						<input type="hidden" name="raccourci" value={criteres.raccourci} />
					)}
					{choix(
						"type",
						"Tous les événements",
						Object.entries(TYPES).map(([k, t]) => [k, t.nom]),
					)}
					{choix(
						"forfait",
						"Tous les forfaits",
						grille.map((f) => [f.code, f.nom]),
					)}
					{choix("statut", "Tous les statuts", Object.entries(PRODUCTION))}
					<button class="bouton petit second">Chercher</button>
				</form>
				<ul class="invites fiches">
					{lignes.map((x) => (
						<li>
							<div>
								<a href={`/admin/studio/${x.code}`}>
									{numero({ id: x.commande })}, {x.titre}
								</a>
								<small>
									{x.prenom} ({x.email}){x.telephone && `, ${numeroLisible(x.telephone)}`}
								</small>
								<small>
									{nomType(x)}, {dateLongue(x.date)}, forfait {x.forfait_nom},{" "}
									{nombreLisible(x.nombre_invites)} invité{s(x.nombre_invites)}
								</small>
								{!!x.recadrer && <small class="a-faire">Modèle changé, photo à recadrer</small>}
								{x.version === "brouillon" && x.production !== "draft_ready" && (
									<small class="a-faire">Un brouillon n'est pas encore envoyé</small>
								)}
							</div>
							<span class={FINIES.has(x.production) ? "etiquette-etat oui" : "etiquette-etat"}>
								{PRODUCTION[x.production]}
							</span>
						</li>
					))}
				</ul>
				{!lignes.length && (
					<p class="vide">
						{criteres.raccourci && !criteres.q
							? "Rien ici pour l'instant."
							: "Aucun carton ne correspond."}
					</p>
				)}
				{trouves > 0 && (
					<small>
						{trouves} carton{s(trouves)}
					</small>
				)}
				<Pages {...pages} {...criteres} />
			</section>
		</Page>
	);
};

// ---------- Un carton ----------

const Vue = ({
	titre,
	e,
	apercu,
	children,
	perime,
}: {
	titre: string;
	e: Evenement;
	apercu: string;
	children?: Child;
	/** Adresse qui reçoit l'image du lien WhatsApp, quand elle est à refaire (public/js/gestion.js). */
	perime?: string | undefined;
}) => (
	<figure data-apercu={perime}>
		<figcaption>
			<b>{titre}</b>
			{children}
		</figcaption>
		<Carte e={e} />
		<a href={apercu} target="_blank" rel="noreferrer">
			Voir comme un invité
		</a>
	</figure>
);

/** Ce qu'il reste à faire avec les versions : envoyer, attendre, publier. */
function Suite({ a, origine, courriel }: { a: Atelier; origine: string; courriel: boolean }) {
	const v = brouillonDe(a),
		p = presenteeDe(a),
		base = `/admin/studio/${a.e.code}`,
		corrigee = a.versions.find((x) => x.statut === "correction"),
		lien = whatsappPret(a.e, origine),
		change = v ? changements(a.publique, fondre(v, a.publique)) : [];
	return (
		<>
			{p && (
				<div class={p.statut === "acceptee" ? "panneau pile bon" : "panneau pile"}>
					<h2>
						{p.statut === "acceptee"
							? `Version ${p.numero} acceptée`
							: `Version ${p.numero} chez le client`}
					</h2>
					<p>
						{p.statut === "acceptee"
							? `${a.e.prenom} l'a acceptée le ${moment(p.repondu_le!)}. Publiez-la, ou laissez le client le faire depuis son espace.`
							: `Envoyée le ${moment(p.envoye_le!)}. Le client l'accepte ou demande une correction depuis son espace.`}
					</p>
					{p.statut === "envoyee" && (
						<>
							<div class="outils">
								{lien && (
									<a
										class="bouton petit whatsapp"
										href={lien}
										target="_blank"
										rel="noopener noreferrer"
									>
										Prévenir sur WhatsApp
									</a>
								)}
								<button type="button" class="lien" data-copier={messagePret(a.e, origine)}>
									Copier le message
								</button>
							</div>
							<small>
								{p.etapes.some((x) => x.quoi.startsWith("E-mail"))
									? "Un e-mail lui a été envoyé."
									: courriel
										? "L'e-mail n'est pas parti : prévenez-le sur WhatsApp."
										: "L'envoi d'e-mails n'est pas encore activé : prévenez-le sur WhatsApp."}
							</small>
						</>
					)}
					{p.statut === "acceptee" ? (
						<form method="post" action={`${base}/publier`}>
							<button class="bouton">Publier la version {p.numero}</button>
						</form>
					) : (
						<details>
							<summary>Le client m'a donné son accord autrement</summary>
							<form method="post" action={`${base}/publier`} class="pile">
								<label class="case">
									<input type="checkbox" name="accord" value="1" required />
									<span>
										Je confirme avoir reçu son accord, par exemple sur WhatsApp. C'est noté dans
										l'historique.
									</span>
								</label>
								<div>
									<button class="bouton petit second">Publier sans attendre</button>
								</div>
							</form>
						</details>
					)}
				</div>
			)}
			{!p && corrigee && a.e.production === "revision_requested" && (
				<div class="panneau pile">
					<h2>Le client demande un changement</h2>
					<blockquote>{corrigee.reponse}</blockquote>
					<small>
						Au sujet de la version {corrigee.numero}, le {moment(corrigee.repondu_le!)}.
					</small>
				</div>
			)}
			{v && (
				<div class="panneau pile">
					<h2>Brouillon, version {v.numero}</h2>
					<p>Les invités et le client ne le voient pas. Modifié le {moment(v.modifie_le)}.</p>
					{change.length > 0 ? (
						<details open={change.length < 5}>
							<summary>
								{change.length} changement{s(change.length)} par rapport au carton en ligne
							</summary>
							<Comparaison lignes={change} />
						</details>
					) : (
						<p>Il est identique au carton en ligne.</p>
					)}
					{conflits(v, a.publique).length > 0 && (
						<p class="message erreur">
							Le client a aussi changé, de son côté :{" "}
							{conflits(v, a.publique)
								.map((k) => CHAMPS[k]?.[0])
								.filter(Boolean)
								.join(", ")}
							. Votre brouillon l'emporterait : vérifiez ces points.
						</p>
					)}
					{change.length > 0 && (
						<form method="post" action={`${base}/envoyer`} class="pile">
							<Champ
								nom="motif"
								label="Mot au client (facultatif)"
								aide="Il le lit au-dessus de son nouveau carton."
							>
								<textarea
									id="motif"
									name="motif"
									rows={2}
									maxlength={1000}
									placeholder="Votre photo est posée, et la date est corrigée."
								/>
							</Champ>
							<div>
								<button class="bouton">Envoyer au client pour validation</button>
							</div>
						</form>
					)}
					<form method="post" action={`${base}/abandonner`}>
						<button class="lien">Abandonner ce brouillon</button>
					</form>
				</div>
			)}
			{!v && !p && a.e.production !== "revision_requested" && (
				<div class="etat">
					<p>
						Tout changement fait ici crée un brouillon. Le carton en ligne ne bouge pas tant que le
						client n'a pas accepté.
					</p>
				</div>
			)}
		</>
	);
}

/** Les couvertures déjà montrées ou essayées, sauf celle du moment. */
function anciennes(a: Atelier): Array<string> {
	const ids = a.versions.flatMap((v) => [
		v.contenu.couverture_id,
		...v.etapes.flatMap((x) =>
			x.quoi.includes("ouverture") ? [x.apres ?? null, x.avant ?? null] : [],
		),
	]);
	return [...new Set([a.publique.couverture_id, ...ids])].filter(
		(x): x is string => !!x && x !== travail(a).couverture_id,
	);
}

const LigneVersion = ({ a, v }: { a: Atelier; v: Version }) => {
	const base = `/admin/studio/${a.e.code}`,
		images = new Set(v.etapes.filter((x) => x.avant ?? x.apres));
	return (
		<li>
			<b>
				Version {v.numero}
				{v.motif && ` : ${v.motif}`}
			</b>
			<span>{STATUTS[v.statut]}</span>
			<small>
				{v.auteur}, {moment(v.publie_le ?? v.envoye_le ?? v.modifie_le)}
			</small>
			{v.reponse && <q>{v.reponse}</q>}
			{v.etapes.length > 0 && (
				<details>
					<summary>
						{v.etapes.length} étape{s(v.etapes.length)}
					</summary>
					<ul class="etapes">
						{v.etapes.toReversed().map((x) => (
							<li>
								<span>
									{x.quoi}, {x.auteur}, {moment(x.le)}
								</span>
								{images.has(x) && (
									<span class="passage">
										{x.avant ? (
											<img src={`${base}/image/${x.avant}?mini`} alt="Avant" loading="lazy" />
										) : (
											<i>Modèle ou place vide</i>
										)}
										<svg viewBox="0 0 24 24" aria-hidden="true">
											<path d="M5 12h14m-5-5 5 5-5 5" />
										</svg>
										{x.apres ? (
											<img src={`${base}/image/${x.apres}?mini`} alt="Après" loading="lazy" />
										) : (
											<i>Retirée</i>
										)}
									</span>
								)}
							</li>
						))}
					</ul>
				</details>
			)}
			<div class="outils">
				<a href={`${base}/apercu?version=${v.numero}&vu`} target="_blank">
					Voir
				</a>
				{v.statut !== "brouillon" && (
					<form method="post" action={`${base}/restaurer`}>
						<button class="lien" name="version" value={v.numero}>
							Reprendre cette version
						</button>
					</form>
				)}
			</div>
		</li>
	);
};

export function FicheStudio({
	a,
	d,
	fichiers,
	poidsMax,
	origine,
	courriel,
}: {
	a: Atelier;
	d: Dossier;
	/** Images de la bibliothèque, celles de ce carton d'abord. */
	fichiers: Array<Fichier>;
	poidsMax: number;
	origine: string;
	courriel: boolean;
}) {
	const { e } = a,
		base = `/admin/studio/${e.code}`,
		images = `${base}/image`,
		x = travail(a),
		enCours = habiller(e, x, images),
		v = brouillonDe(a) ?? presenteeDe(a),
		photo = peut(e, "photo"),
		galerie = peut(e, "galerie"),
		vieilles = anciennes(a),
		nPhotos = x.galerie.filter(Boolean).length;
	return (
		<Page titre={`${e.titre}, Studio`} scripts={["gestion", "cadres", "studio"]}>
			<section class="contenu atelier">
				<div class="large pile">
					<Onglets actif="studio" />
					<div>
						<p class="retour">
							<a href="/admin/studio">Studio de production</a>
						</p>
						<h1>{e.titre}</h1>
						<p>
							<a href={`/admin/commandes/${e.commande}`}>{numero({ id: e.commande })}</a>,{" "}
							{nomType(e)}, {dateLongue(e.date)}.{" "}
							<span class={FINIES.has(e.production) ? "etiquette-etat oui" : "etiquette-etat"}>
								{PRODUCTION[e.production]}
							</span>
						</p>
					</div>
					<dl class="infos-client">
						<div>
							<dt>Client</dt>
							<dd>
								<a href={`/admin/clients/${e.utilisateur_id}`}>{e.prenom}</a>
								<br />
								{e.email}
							</dd>
						</div>
						<div>
							<dt>WhatsApp</dt>
							<dd>
								<details open={false}>
									<summary>{numeroLisible(e.telephone) || "Ajouter"}</summary>
									<form method="post" action={`${base}/telephone`} class="outils">
										<input
											name="telephone"
											type="tel"
											value={numeroLisible(e.telephone)}
											maxlength={30}
											aria-label="Numéro WhatsApp du client"
										/>
										<button class="bouton petit second">Enregistrer</button>
									</form>
								</details>
							</dd>
						</div>
						<div>
							<dt>Forfait</dt>
							<dd>
								{e.forfait_nom} <span class={classePaiement(e)}>{nomPaiement(e)}</span>
							</dd>
						</div>
						<div>
							<dt>Invités</dt>
							<dd>
								{nombreLisible(d.inscrits)} dans la liste, {nombreLisible(e.nombre_invites)} annoncé
								{s(e.nombre_invites)}
							</dd>
						</div>
						<div>
							<dt>Première page</dt>
							<dd>{nomModele(x.modele)}</dd>
						</div>
						<div>
							<dt>Photos</dt>
							<dd>
								{aCouverture(enCours)
									? "Couverture importée"
									: x.portrait_id
										? "Photo du client en première page"
										: "Aucune en première page"}
								, {nPhotos}/4 en galerie
							</dd>
						</div>
					</dl>
				</div>

				<div class="vues">
					<Vue
						titre={e.publie ? "En ligne" : "Carton actuel"}
						e={e}
						apercu={`/i/${e.code}`}
						perime={
							e.version_apercu === e.modifie_le
								? undefined
								: `/admin/evenements/${e.code}/apercu-lien?version=${e.modifie_le}`
						}
					>
						<small>{e.publie ? "Ce que voient les invités" : "Pas encore publié"}</small>
					</Vue>
					{v && (
						<Vue titre={`Version ${v.numero}`} e={enCours} apercu={`${base}/apercu`}>
							<small>{STATUTS[v.statut]}</small>
						</Vue>
					)}
				</div>

				<div class="pile">
					<Suite a={a} origine={origine} courriel={courriel} />

					<div class="panneau pile" id="couverture">
						<h2>Couverture</h2>
						{photo ? (
							<>
								<p>
									Une image complète, faite dans Photoshop ou Canva, qui remplace la première page.
									Au mieux en 1080 × 1920.
								</p>
								<div data-couverture={`${base}/couverture`} data-max={poidsMax}>
									<label class="bouton second">
										Importer une nouvelle couverture
										<input type="file" accept="image/jpeg,image/png,image/webp" />
									</label>
									<div class="essai" hidden>
										<figure>
											<figcaption>Actuelle</figcaption>
											<Carte e={enCours} mini />
										</figure>
										<figure>
											<figcaption>Nouvelle</figcaption>
											<img alt="Nouvelle couverture" />
										</figure>
										<div class="actions">
											<button type="button" class="bouton" data-garder>
												Remplacer
											</button>
											<button type="button" class="lien" data-annuler>
												Annuler
											</button>
										</div>
									</div>
									<p class="etat-envoi" role="status" />
								</div>
								<div class="outils">
									{cleAffiche(x.modele) && (
										<a href={`${base}/photo`}>
											{x.calque_id ? "Changer la photo posée" : "Poser une photo dans le modèle"}
										</a>
									)}
									{x.calque_id && (
										<form method="post" action={`${base}/photo/retirer`}>
											<button class="lien">Retirer la photo posée</button>
										</form>
									)}
									{x.couverture_id && (
										<form method="post" action={`${base}/poser`}>
											<button class="lien" name="retirer" value="1">
												Revenir à la page composée par le site
											</button>
										</form>
									)}
								</div>
								{!x.couverture_id && etatPhoto(enCours) === "a_replacer" && (
									<p class="message">
										Le modèle a changé depuis : la photo est à poser de nouveau.
									</p>
								)}
								{vieilles.length > 0 && (
									<details>
										<summary>Couvertures précédentes ({vieilles.length})</summary>
										<form method="post" action={`${base}/poser`} class="choix-images">
											{vieilles.map((id) => (
												<button name="couverture" value={id}>
													<img src={`${images}/${id}?mini`} alt="" loading="lazy" />
													Remettre
												</button>
											))}
										</form>
									</details>
								)}
							</>
						) : (
							<p>
								Le forfait {e.forfait_nom} ne comprend pas la personnalisation de la couverture.
							</p>
						)}
					</div>

					<div class="panneau pile" id="galerie">
						<h2>Galerie</h2>
						{galerie ? (
							<>
								<Cadres
									base={`${base}/galerie`}
									images={images}
									places={x.galerie}
									poidsMax={poidsMax}
								/>
								<form method="post" action={`${base}/galerie`} class="pile">
									<Champ
										nom="titre"
										label="Titre de la galerie"
										value={x.galerie_titre}
										maxlength={60}
									/>
									<label class="case">
										<input type="checkbox" name="active" value="1" checked={!!x.galerie_active} />
										<span>Montrer la galerie aux invités</span>
									</label>
									<div>
										<button class="bouton petit second">Enregistrer dans le brouillon</button>
									</div>
								</form>
							</>
						) : (
							<p>Le forfait {e.forfait_nom} ne comprend pas la galerie.</p>
						)}
					</div>

					{(photo || galerie) && (
						<div class="panneau pile">
							<h2>Depuis la bibliothèque</h2>
							{fichiers.length ? (
								<form method="post" action={`${base}/poser`} class="choix-images">
									{fichiers.map((f) => (
										<div>
											<img
												src={`${images}/${f.id}?mini`}
												alt={f.nom}
												title={f.nom}
												loading="lazy"
											/>
											{photo && (
												<button name="couverture" value={f.id}>
													Couverture
												</button>
											)}
											{galerie && nPhotos < 4 && (
												<button name="galerie" value={f.id}>
													Galerie
												</button>
											)}
										</div>
									))}
								</form>
							) : (
								<p>Aucune image libre ou rattachée à cette commande.</p>
							)}
							<a href="/admin/bibliotheque">Ouvrir la bibliothèque</a>
						</div>
					)}

					<div class="panneau pile">
						<h2>Textes et première page</h2>
						<p>
							Noms, dates, lieux, photo, couleurs, programme, ouverture. Changer de première page
							garde toutes les informations du client.
						</p>
						<div>
							<a class="bouton second" href={`${base}/modifier`}>
								Modifier les informations
							</a>
							<a class="bouton second" href={`${base}/style`}>
								Personnaliser le style
							</a>
						</div>
					</div>

					<EtapeProduction d={d} suite={base} />

					<div class="panneau suivi-commande">
						<h2>Versions</h2>
						{a.versions.length ? (
							<ul class="lignes">
								{a.versions.map((y) => (
									<LigneVersion a={a} v={y} />
								))}
							</ul>
						) : (
							<p>Le carton d'origine sera gardé ici dès votre premier changement.</p>
						)}
					</div>
				</div>
			</section>
		</Page>
	);
}

/** L'étape de production choisie à la main, avec sa note interne. */
export const EtapeProduction = ({ d, suite }: { d: Dossier; suite?: string }) => {
	const { commande: c } = d,
		etapes: Array<Production> = ETAPES_MANUELLES.includes(c.production)
			? ETAPES_MANUELLES
			: [c.production, ...ETAPES_MANUELLES];
	return (
		<form method="post" action={`/admin/commandes/${c.id}/production`} class="panneau pile">
			<h2>Étape de production</h2>
			{suite && <input type="hidden" name="suite" value={suite} />}
			<Champ
				nom="production"
				label="Étape"
				aide="L'envoi au client, sa réponse et la publication la font avancer d'eux-mêmes."
			>
				<select id="production" name="production">
					{etapes.map((x) => (
						<option value={x} selected={x === c.production}>
							{PRODUCTION[x]}
						</option>
					))}
				</select>
			</Champ>
			<Champ nom="note" label="Note interne" aide="Facultative. Votre client ne la voit jamais.">
				<textarea id="note" name="note" rows={2} maxlength={1000} />
			</Champ>
			<div>
				<button class="bouton petit second">Enregistrer l'étape</button>
			</div>
		</form>
	);
};

/** On glisse la photo du client sur son carton, on l'ajuste, on l'enregistre (public/js/pose.js). */
export function PosePhoto({ e, base }: { e: Evenement; base: string }) {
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
					base,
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
						<a href={base}>{e.titre}</a>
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
							Enregistrer dans le brouillon
						</button>
						<a href={base}>Annuler</a>
					</div>
				</div>
			</section>
		</Page>
	);
}
