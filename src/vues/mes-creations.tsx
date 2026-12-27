/** L'espace du client pour ses musiques et ses vidéos : devis, paiement, suivi, corrections et reçu. */
import { env } from "cloudflare:workers";
import type { Child } from "hono/jsx";
import { ecrireStudio, lienFichiers } from "../creations/avis.ts";
import { annonce, correctionsDe, derniere, devisEn, nomEvenement } from "../creations/base.ts";
import type {
	Correction,
	Creation,
	Devis,
	Dossier,
	PaiementCreation,
	Tache,
	Version,
} from "../creations/base.ts";
import {
	aPartirDe,
	AVANT_PAIEMENT,
	CORRECTIONS,
	ETAPES,
	ETATS_CORRECTION,
	FICHIERS,
	FINIES,
	FORMATS_ACCEPTES,
	jalon,
	JALONS,
	majuscule,
	MAX_TEXTE,
	OFFRES,
	resume,
} from "../creations/offres.ts";
import type { Etape, Genre } from "../creations/offres.ts";
import { fcfa, PAIEMENTS } from "../forfaits.ts";
import { dateLongue, numeroLisible } from "../modele.ts";
import { StyleCreations } from "./creations.tsx";
import { Page } from "./page.tsx";

/** L'heure de Douala. */
const local = (ms: number) => new Date(ms + 3_600_000).toISOString();
export const leJour = (ms: number) => dateLongue(local(ms).slice(0, 10));
const HEURE = (ms: number) => local(ms).slice(11, 16).replace(":", " h ");

/** Où en est une commande, en un mot. Un pack dit l'étape de la création la moins avancée. */
export const etapeDe = (etapes: Array<Etape>): Etape =>
	etapes.toSorted((a, b) => jalon(a) - jalon(b)).find((x) => x !== "cancelled") ?? etapes[0];
export const EtatCreation = ({ etape }: { etape: Etape }) => (
	<span class={`etiquette-etat${FINIES.includes(etape) && etape !== "cancelled" ? " oui" : ""}`}>
		{ETAPES[etape]}
	</span>
);
export const EtatPaiement = ({ c }: { c: Pick<Creation, "paiement" | "prix"> }) => (
	<span class={`etiquette-etat${c.paiement === "paid" ? " oui" : ""}`}>
		{c.prix === 0 ? "Offert" : PAIEMENTS[c.paiement]}
	</span>
);

export type LigneCreation = Pick<
	Creation,
	| "reference"
	| "offre"
	| "type"
	| "nom_type"
	| "noms"
	| "prix"
	| "prix_depart"
	| "paiement"
	| "nouveau_client"
	| "cree_le"
> & { etapes: string };
export const PageMesCreations = ({ lignes }: { lignes: Array<LigneCreation> }) => (
	<Page titre="Mes créations" tete={<StyleCreations />}>
		<section class="contenu pile">
			<div class="ligne">
				<h1>Mes créations personnalisées</h1>
				<a class="bouton" href="/creations">
					Nouvelle demande
				</a>
			</div>
			{lignes.length ? (
				<ul class="mes-creations">
					{lignes.map((x) => {
						const etape = etapeDe(x.etapes.split(",") as Array<Etape>);
						return (
							<li>
								<IconeGenre genre={x.offre === "musique" ? "musique" : "video"} />
								<div>
									<b>
										<a href={`/mes-creations/${x.reference}`}>
											{OFFRES[x.offre].nom} pour {x.noms}
										</a>
									</b>
									<small>
										{nomEvenement(x)}, {x.reference}, demandée le {leJour(x.cree_le)}
									</small>
								</div>
								<p>
									{!!x.nouveau_client && <span class="du-neuf">Nouveau</span>}
									<EtatCreation etape={etape} />
									<small>
										{x.prix === null ? aPartirDe(x.prix_depart) : x.prix ? fcfa(x.prix) : "Offert"}
									</small>
								</p>
							</li>
						);
					})}
				</ul>
			) : (
				<div class="vide">
					<p>
						Aucune demande pour l'instant. Faites composer une chanson à votre histoire, ou créer
						une invitation en vidéo. Vous n'avez pas besoin d'un carton pour commander.
					</p>
					<a class="bouton" href="/creations">
						Voir les créations exclusives
					</a>
				</div>
			)}
		</section>
	</Page>
);

export const IconeGenre = ({ genre }: { genre: Genre }) => (
	<svg class="icone-creation" viewBox="0 0 24 24" aria-hidden="true">
		{genre === "musique" ? (
			<path d="M9 18V5.5l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM20 15.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM9 9.5l11-2" />
		) : (
			<path d="M4 6h11a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 15 18H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 6ZM16.5 10.5l5-3v9l-5-3" />
		)}
	</svg>
);

/** Demande, devis, paiement, création, livraison. */
const Avancement = ({ etape }: { etape: Etape }) =>
	etape === "cancelled" ? null : (
		<ol class="avancement">
			{JALONS.map((nom, n) => (
				<li class={n < jalon(etape) ? "fait" : ""}>{nom}</li>
			))}
		</ol>
	);
/** Un geste du client : un seul formulaire, vers une adresse de sa commande. */
const Geste = ({
	vers,
	children,
	...reste
}: {
	vers: string;
	children?: Child;
	[attribut: string]: unknown;
}) => (
	<form method="post" action={vers} {...reste}>
		{children}
	</form>
);
const Zone = ({
	nom,
	label,
	exemple,
	requis = false,
	id = nom,
}: {
	nom: string;
	label: string;
	exemple?: string;
	requis?: boolean;
	id?: string;
}) => (
	<div class="champ">
		<label for={id}>{label}</label>
		<textarea
			id={id}
			name={nom}
			rows={3}
			maxlength={MAX_TEXTE}
			placeholder={exemple}
			required={requis}
		/>
	</div>
);

export const LignesDevis = ({ q, pack }: { q: Devis; pack: boolean }) => (
	<dl class="somme">
		{q.lignes.map((x) => (
			<div>
				<dt>
					{x.nom}
					{pack && <small> {OFFRES[x.genre].nom}</small>}
				</dt>
				<dd>{x.prix ? fcfa(x.prix) : "Compris"}</dd>
			</div>
		))}
		<div class="total">
			<dt>Total</dt>
			<dd>{q.total ? fcfa(q.total) : "Offert"}</dd>
		</div>
	</dl>
);
export const Promesses = ({ q, genres }: { q: Devis; genres: Array<Genre> }) => (
	<ul class="promesses">
		{genres.map((g) => {
			const n = q.corrections[g] ?? 0;
			return (
				<li>
					{genres.length > 1 && `${OFFRES[g].nom} : `}
					{n
						? `${n} correction${n > 1 ? "s" : ""} mineure${n > 1 ? "s" : ""} comprise${n > 1 ? "s" : ""}`
						: "corrections sur devis"}
				</li>
			);
		})}
		{q.livraison_le && <li>Livraison estimée : {dateLongue(q.livraison_le)}</li>}
	</ul>
);
/** Le devis à lire : accepter, refuser ou demander une précision. */
function DevisAttendu({ d, base }: { d: Dossier; base: string }) {
	const q = devisEn(d, "envoye"),
		revision = devisEn(d, "accepte");
	if (!q) {
		return null;
	}
	const reste = Math.max(0, q.total - d.c.paye);
	return (
		<section class="panneau paiement" id="devis">
			<h2>{revision ? "Votre devis révisé" : "Votre devis est prêt"}</h2>
			<small>
				Devis {d.c.reference}-{q.version}, envoyé le {leJour(q.cree_le)}
			</small>
			<LignesDevis q={q} pack={d.taches.length > 1} />
			{q.commentaire && <q>{q.commentaire}</q>}
			<Promesses q={q} genres={d.taches.map((t) => t.genre)} />
			{revision && (
				<p>
					{reste
						? `Déjà payé : ${fcfa(d.c.paye)}. En l'acceptant, il vous reste ${fcfa(reste)} à régler.`
						: "Rien de plus à payer."}{" "}
					Si vous le refusez, votre devis de {fcfa(revision.total)} reste valable.
				</p>
			)}
			<Geste vers={`${base}/devis/${q.id}`}>
				<input type="hidden" name="vu" value={q.total} />
				<button class="bouton" name="action" value="accepter">
					{q.total ? `Accepter ce devis de ${fcfa(q.total)}` : "Accepter ce devis"}
				</button>
			</Geste>
			<details>
				<summary>Poser une question ou refuser</summary>
				<Geste vers={`${base}/devis/${q.id}`}>
					<Zone nom="motif" label="Votre message" exemple="Est-ce que la voix off est comprise ?" />
					<div class="outils">
						<button class="bouton petit second" name="action" value="demander">
							Envoyer ma question
						</button>
						<button class="lien danger" name="action" value="refuser">
							Refuser ce devis
						</button>
					</div>
				</Geste>
			</details>
		</section>
	);
}
/** Payer tout ce qui reste dû, en une fois. */
function APayer({
	d,
	base,
	enLigne,
	moyens,
}: {
	d: Dossier;
	base: string;
	enLigne: boolean;
	moyens: string;
}) {
	if (!d.c.du || devisEn(d, "envoye")) {
		return null;
	}
	const attendu = annonce(d);
	return (
		<section class="panneau paiement" id="payer">
			<h2>{d.c.paye > 0 ? "Complément à régler" : "Devis accepté, merci !"}</h2>
			<dl class="somme">
				<div class="total">
					<dt>À payer</dt>
					<dd>{fcfa(d.c.du)}</dd>
				</div>
			</dl>
			{attendu ? (
				<p class="attente">
					Nous attendons votre paiement de {fcfa(attendu.montant)}. Dès que nous l'avons reçu, la
					création commence.
				</p>
			) : (
				<p>
					{enLigne
						? "Vous payez sur la page sécurisée de SasPay, par Orange Money, MTN MoMo ou carte."
						: moyens
							? "Réglez comme indiqué, puis envoyez-nous la preuve sur WhatsApp."
							: "WhatsApp s'ouvre pour convenir du paiement avec nous."}
				</p>
			)}
			{!enLigne && moyens && <p class="moyens">{moyens}</p>}
			<Geste vers={`${base}/payer`} {...(enLigne ? null : { target: "_blank" })}>
				<button class="bouton">
					{enLigne
						? `Payer ${fcfa(d.c.du)}`
						: attendu
							? "Rouvrir WhatsApp"
							: "Payer et prévenir sur WhatsApp"}
				</button>
			</Geste>
		</section>
	);
}
/** Photos, vidéos et logo : ils passent par WhatsApp, et le site en garde seulement l'état. */
function Fichiers({ d, t, base }: { d: Dossier; t: Tache; base: string }) {
	const aEnvoyer = t.fichiers === "attendus" || t.fichiers === "incomplets";
	return t.fichiers === "inutiles" || FINIES.includes(t.etape) ? null : (
		<section class="panneau" id="fichiers">
			<div class="tete-suivi">
				<h2>Vos fichiers</h2>
				<span class={`etiquette-etat${t.fichiers === "recus" ? " oui" : ""}`}>
					{t.fichiers === "annonces" ? "En vérification" : FICHIERS[t.fichiers]}
				</span>
			</div>
			{aEnvoyer ? (
				<>
					<p>
						Envoyez vos photos, vidéos et logo sur WhatsApp. Le message porte déjà votre numéro de
						commande. {FORMATS_ACCEPTES}
					</p>
					<div class="outils">
						<a
							class="bouton whatsapp"
							href={lienFichiers(d.c)}
							target="_blank"
							rel="noopener noreferrer"
						>
							Envoyer mes fichiers sur WhatsApp
						</a>
						<Geste vers={`${base}/fichiers/${t.genre}`}>
							<button class="bouton second">C'est envoyé</button>
						</Geste>
					</div>
				</>
			) : (
				<p>
					{t.fichiers === "recus"
						? "Nous avons tout ce qu'il faut."
						: "Merci ! Nous vérifions que tout est bien arrivé."}
				</p>
			)}
			<small>Vos photos restent privées. Elles ne servent qu'à votre création.</small>
		</section>
	);
}

const AVIS_VERSION: Record<Version["avis"], string> = {
	attente: "À votre avis",
	acceptee: "Validée",
	correction: "Correction demandée",
	remplacee: "Remplacée",
};
export const nomVersion = (v: Version) =>
	v.finale ? `Version finale V${v.numero}` : `Aperçu V${v.numero}`;
export const Versions = ({ versions }: { versions: Array<Version> }) => (
	<ol class="lignes">
		{versions.map((v) => (
			<li>
				<b>{nomVersion(v)}</b>
				<span>{AVIS_VERSION[v.avis]}</span>
				<small>
					Envoyée sur WhatsApp le {leJour(v.envoye_le)}
					{v.formats && `, ${v.formats}`}
				</small>
				{v.commentaire && <small>{v.commentaire}</small>}
			</li>
		))}
	</ol>
);
export const Corrections = ({ liste }: { liste: Array<Correction> }) => (
	<ol class="lignes">
		{liste.map((k) => (
			<li>
				<b>{CORRECTIONS[k.type].nom}</b>
				<span>{ETATS_CORRECTION[k.etat]}</span>
				<small>
					Demandée le {leJour(k.cree_le)}
					{k.incluse ? ", comprise dans le devis" : ""}
				</small>
				<small>{k.demande}</small>
				{k.reponse && <small class="note">Notre réponse : {k.reponse}</small>}
			</li>
		))}
	</ol>
);
/** La dernière version envoyée attend un avis. */
function AValider({ d, t, base }: { d: Dossier; t: Tache; base: string }) {
	const v = derniere(d, t),
		{ restent } = correctionsDe(d, t);
	if (v?.avis !== "attente" || t.etape === "cancelled") {
		return null;
	}
	return (
		<div class="avis-attendu">
			<p>
				<b>
					{v.finale
						? `${majuscule(OFFRES[t.genre].votre)} est arrivée sur WhatsApp.`
						: `L'aperçu V${v.numero} est arrivé sur WhatsApp.`}
				</b>{" "}
				{v.finale
					? "Ouvrez-la dans votre conversation avec nous, puis confirmez que tout va bien."
					: "Regardez-le dans votre conversation avec nous, puis dites-nous ce que vous en pensez."}
			</p>
			{v.commentaire && <q>{v.commentaire}</q>}
			<Geste vers={`${base}/versions/${v.id}`}>
				<button class="bouton" name="action" value="accepter">
					{v.finale ? "Je l'ai bien reçue" : "Il me plaît, terminez-la"}
				</button>
			</Geste>
			<details>
				<summary>Demander une correction</summary>
				<Geste vers={`${base}/versions/${v.id}`}>
					<p>
						{restent
							? `Il vous reste ${restent} correction${restent > 1 ? "s" : ""} mineure${restent > 1 ? "s" : ""} comprise${restent > 1 ? "s" : ""}.`
							: "Vos corrections comprises sont utilisées. Nous étudierons votre demande, et vous proposerons un devis si besoin."}
					</p>
					<div class="reponses-a-toucher detaillees">
						{Object.entries(CORRECTIONS).map(([cle, x], n) => (
							<label>
								<input type="radio" name="type" value={cle} checked={!n} />
								<span>
									<b>{x.nom}</b>
									<small>{x.detail}</small>
								</span>
							</label>
						))}
					</div>
					<Zone
						nom="demande"
						id={`demande-${t.genre}`}
						label="Ce qui doit changer"
						exemple={
							t.genre === "musique"
								? "À 0:42, le prénom se prononce « É-dène »."
								: "À 0:12, la date affichée doit être le 12 juin."
						}
						requis
					/>
					<button class="bouton petit" name="action" value="corriger">
						Envoyer ma demande
					</button>
				</Geste>
			</details>
		</div>
	);
}
/** Une création : où elle en est, ce qui attend un avis, ce qui a déjà été envoyé et corrigé. */
function Suivi({ d, t, base }: { d: Dossier; t: Tache; base: string }) {
	const versions = d.versions.filter((v) => v.tache_id === t.id),
		liste = d.corrections.filter((k) => k.tache_id === t.id),
		{ prises, restent } = correctionsDe(d, t);
	return (
		<section class="panneau suivi-creation" id={t.genre}>
			<div class="tete-suivi">
				<IconeGenre genre={t.genre} />
				<h2>{OFFRES[t.genre].nom}</h2>
				<EtatCreation etape={t.etape} />
			</div>
			<Avancement etape={t.etape} />
			<AValider d={d} t={t} base={base} />
			{!!versions.length && (
				<details open={versions.length > 1}>
					<summary>Versions envoyées ({versions.length})</summary>
					<Versions versions={versions} />
				</details>
			)}
			{!!liste.length && (
				<details>
					<summary>Mes corrections ({liste.length})</summary>
					<Corrections liste={liste} />
				</details>
			)}
			{!AVANT_PAIEMENT.includes(t.etape) && !FINIES.includes(t.etape) && (
				<small>
					Corrections mineures comprises : {t.corrections}. Utilisées : {prises}. Restantes :{" "}
					{restent}.
				</small>
			)}
		</section>
	);
}

export const Brief = ({ d, t }: { d: Dossier; t: Tache }) => (
	<dl class="brief">
		{resume(t.genre, t.brief).map(([nom, valeur]) => (
			<div>
				<dt>{nom}</dt>
				<dd>{valeur}</dd>
			</div>
		))}
		{d.taches.length === 1 && <Evenement d={d} />}
	</dl>
);
export const Evenement = ({ d: { c } }: { d: Dossier }) => (
	<>
		{(
			[
				["Événement", nomEvenement(c)],
				["Pour", c.noms],
				["Date", c.date && dateLongue(c.date)],
				["Description", c.description],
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
	</>
);
/** Tout ce qui s'est passé, du plus récent au plus ancien. */
export const Echanges = ({ d }: { d: Dossier }) => (
	<ol class="fil">
		{d.journal.map((x) => (
			<li
				class={
					x.nature === "message" || x.nature === "note" ? `${x.nature} de-${x.cote}` : undefined
				}
			>
				{x.nature === "message" || x.nature === "note" ? <q>{x.texte}</q> : <span>{x.texte}</span>}
				<small>
					{x.nature === "note" && "Note interne, "}
					{x.cote === "studio" ? env.NOM_SITE : x.auteur}
					{x.genre && d.taches.length > 1 && `, ${OFFRES[x.genre].nom.toLowerCase()}`}, le{" "}
					{leJour(x.le)} à {HEURE(x.le)}
				</small>
			</li>
		))}
	</ol>
);

export const PageMaCreation = ({
	d,
	envoyee,
	retour,
	enLigne,
	moyens,
}: {
	d: Dossier;
	/** La demande vient d'être envoyée. */
	envoyee: boolean;
	/** Le paiement dont le client revient. */
	retour: PaiementCreation | undefined;
	enLigne: boolean;
	moyens: string;
}) => {
	const { c } = d,
		o = OFFRES[c.offre],
		base = `/mes-creations/${c.reference}`,
		accepte = devisEn(d, "accepte"),
		recus = d.paiements.filter((p) => p.confirme_le),
		libre = c.paye <= 0 && d.taches.every((t) => AVANT_PAIEMENT.includes(t.etape));
	return (
		<Page titre={`${o.nom}, ${c.reference}`} scripts={["creations"]} tete={<StyleCreations />}>
			<section class="contenu commande ma-creation" data-envoyee={envoyee ? "" : undefined}>
				<div>
					<p class="retour">
						<a href="/mes-creations">Mes créations</a>
					</p>
					<div>
						<h1>
							{o.nom} pour {c.noms}
						</h1>
						<p>
							Commande <b>{c.reference}</b>, {nomEvenement(c).toLowerCase()}
							{c.date && ` du ${dateLongue(c.date)}`}
						</p>
					</div>
					{envoyee && (
						<p class="message" role="status">
							<b>Votre demande est bien arrivée.</b> Nous l'étudions, puis votre devis s'affiche
							ici. Rien n'est payé avant votre accord.
						</p>
					)}
					{retour && (
						<p class={`message${retour.statut === "failed" ? " erreur" : ""}`} role="status">
							{retour.statut === "failed"
								? "Le paiement n'a pas abouti. Vous pouvez réessayer."
								: retour.statut === "pending"
									? "Nous attendons la confirmation de votre paiement. Rechargez cette page dans une minute."
									: `Paiement de ${fcfa(retour.montant)} reçu, merci ! Votre création peut commencer.`}
						</p>
					)}
					<DevisAttendu d={d} base={base} />
					<APayer d={d} base={base} enLigne={enLigne} moyens={moyens} />
					{d.taches.map((t) => (
						<Suivi d={d} t={t} base={base} />
					))}
					{d.taches.map((t) => (
						<Fichiers d={d} t={t} base={base} />
					))}
					<section class="panneau" id="echanges">
						<h2>Échanges et historique</h2>
						<Geste vers={`${base}/message`}>
							<Zone
								nom="message"
								label="Écrire un message"
								exemple="Une précision, une idée, une question."
								requis
							/>
							<button class="bouton petit second">Envoyer</button>
						</Geste>
						<Echanges d={d} />
					</section>
				</div>
				<aside class="panneau">
					<h2>Ma commande</h2>
					<dl class="somme">
						<div>
							<dt>{accepte ? "Prix convenu" : "Prix de départ"}</dt>
							<dd>
								{accepte
									? accepte.total
										? fcfa(accepte.total)
										: "Offert"
									: aPartirDe(c.prix_depart)}
							</dd>
						</div>
						<div>
							<dt>Payé</dt>
							<dd>{fcfa(Math.max(0, c.paye))}</dd>
						</div>
						{c.rembourse > 0 && (
							<div>
								<dt>Remboursé</dt>
								<dd>{fcfa(c.rembourse)}</dd>
							</div>
						)}
						{c.du > 0 && (
							<div>
								<dt>Reste à payer</dt>
								<dd>{fcfa(c.du)}</dd>
							</div>
						)}
						<div>
							<dt>Paiement</dt>
							<dd>
								<EtatPaiement c={c} />
							</dd>
						</div>
						{c.livraison_le && (
							<div>
								<dt>Livraison estimée</dt>
								<dd>{dateLongue(c.livraison_le)}</dd>
							</div>
						)}
					</dl>
					{recus.map((p) => (
						<a href={`${base}/recu/${p.reference}`}>
							Reçu de {fcfa(p.montant)} du {leJour(p.confirme_le!)}
						</a>
					))}
					{accepte && (
						<details>
							<summary>Mon devis accepté</summary>
							<LignesDevis q={accepte} pack={d.taches.length > 1} />
							<Promesses q={accepte} genres={d.taches.map((t) => t.genre)} />
						</details>
					)}
					{d.taches.length > 1 && (
						<details>
							<summary>Mon événement</summary>
							<dl class="brief">
								<Evenement d={d} />
							</dl>
						</details>
					)}
					{d.taches.map((t) => (
						<details>
							<summary>
								{d.taches.length > 1 ? `Ma demande : ${OFFRES[t.genre].nom}` : "Ma demande"}
							</summary>
							<Brief d={d} t={t} />
						</details>
					))}
					<p>
						Nous vous écrivons au {numeroLisible(c.whatsapp)}.{" "}
						<a
							href={ecrireStudio(c, "J'ai une question.")}
							target="_blank"
							rel="noopener noreferrer"
						>
							Nous écrire sur WhatsApp
						</a>
					</p>
					{libre && (
						<Geste
							vers={`${base}/annuler`}
							data-confirmer="Annuler cette demande ? Vous pourrez en faire une autre."
						>
							<button class="lien danger">Annuler ma demande</button>
						</Geste>
					)}
				</aside>
			</section>
		</Page>
	);
};

/** Le reçu d'un paiement confirmé, à imprimer ou à enregistrer en PDF. */
export const PageRecu = ({ d, p }: { d: Dossier; p: PaiementCreation }) => {
	const parts = Object.entries(JSON.parse(p.parts) as Partial<Record<Genre, number>>);
	return (
		<Page titre={`Reçu ${p.reference}`} scripts={["creations"]} tete={<StyleCreations />}>
			<section class="etroit recu">
				<p class="retour">
					<a href={`/mes-creations/${d.c.reference}`}>Ma commande</a>
				</p>
				<h1>Reçu de paiement</h1>
				<p>
					{env.NOM_SITE}, commande {d.c.reference}
				</p>
				<dl class="somme">
					<div>
						<dt>Numéro du reçu</dt>
						<dd>{p.reference}</dd>
					</div>
					<div>
						<dt>Date du paiement</dt>
						<dd>{leJour(p.confirme_le!)}</dd>
					</div>
					<div>
						<dt>Client</dt>
						<dd>{d.c.client}</dd>
					</div>
					<div>
						<dt>Payé par</dt>
						<dd>{p.prestataire === "saspay" ? "SasPay" : "Paiement reçu directement"}</dd>
					</div>
					{parts.map(
						([g, montant]) =>
							!!montant && (
								<div>
									<dt>{OFFRES[g as Genre].nom}</dt>
									<dd>{fcfa(montant)}</dd>
								</div>
							),
					)}
					<div class="total">
						<dt>Montant payé</dt>
						<dd>{fcfa(p.montant)}</dd>
					</div>
					{p.rembourse > 0 && (
						<div>
							<dt>Remboursé depuis</dt>
							<dd>{fcfa(p.rembourse)}</dd>
						</div>
					)}
				</dl>
				<button type="button" class="bouton second" data-imprimer hidden>
					Imprimer ou enregistrer en PDF
				</button>
			</section>
		</Page>
	);
};
