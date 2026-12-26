/** Les commandes de musique et de vidéo, pour le propriétaire du site : la liste, la fiche et les prix. */
import type { Child } from "hono/jsx";
import { messagesExtra } from "../avis.ts";
import { FILTRES_EXTRAS } from "../commandes-extras.ts";
import type { LigneExtra } from "../commandes-extras.ts";
import type { Dossier } from "../commandes.ts";
import {
	achatsDe,
	attendPaiement,
	enCours,
	ETAPES,
	GENRES,
	minuscule,
	nommer,
	nomTransaction,
	TOUS_GENRES,
} from "../extras.ts";
import type { Achat, Extra, Ventes } from "../extras.ts";
import { fcfa, nombreLisible, numero } from "../forfaits.ts";
import type { Transaction } from "../forfaits.ts";
import {
	dateLongue,
	lienWhatsapp,
	nomType,
	numeroLisible,
	numeroWhatsapp,
	titreComplet,
} from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { MAX_TEXTE_VENTE } from "../reglages.ts";
import type { Erreurs } from "../saisie.ts";
import { Onglets } from "./admin.tsx";
import type { Liste } from "./admin.tsx";
import { Activer } from "./alertes.tsx";
import { Historique, nomStatut } from "./forfait.tsx";
import { Pages } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";

const BASE = "/admin/musique-video";
const leJour = (t: number) => dateLongue(new Date(t + 3_600_000).toISOString().slice(0, 10));

/** Ce que le propriétaire du site doit faire maintenant, ou où en est la commande. Vrai quand c'est à lui d'agir. */
function aFaire(x: Extra, annonce: boolean): [string, boolean] {
	if (x.production === "annulee" || x.paiement === "refunded") {
		return [x.paiement === "refunded" ? "Remboursée" : ETAPES.annulee, false];
	}
	if (x.prix === null) {
		return ["Prix à fixer", true];
	}
	if (annonce) {
		return ["Paiement à confirmer", true];
	}
	if (x.production === "envoyee") {
		return [attendPaiement(x) ? "Envoyée, pas encore payée" : ETAPES.envoyee, false];
	}
	if (x.production === "en_cours") {
		return ["En création", true];
	}
	return attendPaiement(x) ? ["Pas encore payée", false] : ["À créer", true];
}

const Lignes = ({ lignes }: { lignes: Array<LigneExtra> }) => (
	<ul class="invites fiches">
		{lignes.map((x) => {
			const [etat, aMoi] = aFaire(x, x.annonce > 0);
			return (
				<li>
					<div>
						<a href={`${BASE}/${x.id}`}>
							{GENRES[x.genre].nom}, {x.nom || "Sans titre"}
						</a>
						<small>
							{x.prenom ?? "Compte supprimé"}
							{x.date ? `, événement le ${dateLongue(x.date)}` : ", carton supprimé"}
							{x.prix ? `, ${fcfa(x.prix)}` : x.prix === 0 ? ", offerte" : ""}
						</small>
						{aMoi && <small class="a-faire">{etat}</small>}
					</div>
					<span class={x.paiement === "paid" ? "statut oui" : "statut"}>
						{aMoi ? (x.paiement === "paid" ? (x.prix ? "Payée" : "Offerte") : "Commandée") : etat}
					</span>
				</li>
			);
		})}
	</ul>
);

/** En haut de l'administration, tant qu'une commande est en cours. */
export const ExtrasEnCours = ({ lignes, trouves }: Pick<Liste<LigneExtra>, "lignes" | "trouves">) =>
	lignes.length ? (
		<>
			<div class="ligne">
				<h2>Musique et vidéo</h2>
				<a href={BASE}>{trouves > lignes.length ? `Voir les ${trouves} commandes` : "Tout voir"}</a>
			</div>
			<Lignes lignes={lignes} />
		</>
	) : null;

export const ListeExtras = ({
	lignes,
	trouves,
	filtre,
	ventes,
	...pages
}: Liste<LigneExtra> & { filtre: string; ventes: Ventes }) => (
	<Page titre="Musique et vidéo">
		<section class="contenu pile">
			<Onglets actif="extras" />
			<h1>Musique et vidéo</h1>
			<Activer compact pour="commandes" />
			{TOUS_GENRES.some((g) => ventes[g].actif && ventes[g].prix === null) && (
				<div class="etat brouillon">
					<p>
						Un prix manque : vos clients lisent « Prix sur demande », et vous fixez le prix à chaque
						commande.
					</p>
					<a href="/admin/tarifs#ventes">Fixer mes prix</a>
				</div>
			)}
			<nav class="filtres" aria-label="Filtrer">
				{Object.entries(FILTRES_EXTRAS).map(([cle, nom]) => (
					<a
						href={cle ? `${BASE}?filtre=${cle}` : BASE}
						aria-current={cle === filtre ? "page" : undefined}
					>
						{nom}
						{cle === filtre && trouves > 0 && ` ${trouves}`}
					</a>
				))}
			</nav>
			<Lignes lignes={lignes} />
			{!lignes.length && (
				<p class="vide">
					{filtre
						? "Rien pour l'instant."
						: "Aucune commande en cours. Vos clients commandent sur la page de leur carton, une fois leur forfait payé."}
				</p>
			)}
			<Pages {...pages} filtre={filtre} />
		</section>
	</Page>
);

const Geste = ({
	action,
	nom,
	valeur,
	second,
	children,
}: {
	action: string;
	nom: string;
	valeur: string;
	second?: boolean;
	children: Child;
}) => (
	<form method="post" action={action}>
		<button class={second ? "bouton second" : "bouton"} name={nom} value={valeur}>
			{children}
		</button>
	</form>
);

/** Une seule chose à faire à la fois, dans l'ordre : le prix, le paiement, la création, l'envoi. */
function Suite({
	x,
	base,
	attendu,
	annonce,
	saspay,
	ecrire,
	prix,
}: {
	x: Extra;
	base: string;
	attendu: Array<Achat> | null;
	annonce: Transaction | undefined;
	saspay: Transaction | undefined;
	/** Ouvre WhatsApp avec ce message, déjà adressé au client. */
	ecrire: (message: keyof ReturnType<typeof messagesExtra>, nom: string, second?: boolean) => Child;
	prix: Child;
}) {
	if (!enCours(x)) {
		return x.production === "envoyee" ? (
			<>
				<p>Envoyée au client{x.paiement === "refunded" && ", puis remboursée"}.</p>
				{x.paiement !== "refunded" && (
					<Geste action={`${base}/etape`} nom="etape" valeur="en_cours" second>
						Reprendre la création
					</Geste>
				)}
			</>
		) : (
			<p>
				Rien à faire : cette commande est {x.paiement === "refunded" ? "remboursée" : "annulée"}.
			</p>
		);
	}
	if (x.prix === null) {
		return (
			<>
				<p>Fixez votre prix. Le client le verra sur la page de son carton et pourra payer.</p>
				{prix}
			</>
		);
	}
	if (annonce) {
		return (
			<>
				<p>
					Le client a annoncé un paiement de <strong>{fcfa(annonce.montant)}</strong>
					{achatsDe(annonce).length > 1 && ` pour ${minuscule(nomTransaction(annonce))}`}.
					L'avez-vous reçu&nbsp;?
				</p>
				<div class="outils">
					<Geste action={`${base}/paiement`} nom="suite" valeur="recu">
						Oui, paiement reçu
					</Geste>
					<Geste action={`${base}/paiement`} nom="suite" valeur="refuse" second>
						Non, pas reçu
					</Geste>
				</div>
			</>
		);
	}
	if (attendPaiement(x) && x.production === "a_faire") {
		return (
			<>
				<p>Le client n'a pas encore payé. Envoyez-lui le prix et le lien pour régler.</p>
				<div class="outils">
					{ecrire("prix", "Écrire au client")}
					{attendu && (
						<Geste action={`${base}/paiement`} nom="suite" valeur="recu" second>
							Paiement reçu
						</Geste>
					)}
					{saspay && (
						<Geste action={`${base}/paiement`} nom="suite" valeur="verifier" second>
							Vérifier chez SasPay
						</Geste>
					)}
				</div>
			</>
		);
	}
	if (x.production === "a_faire") {
		return (
			<>
				<p>{x.prix ? "C'est payé." : "Vous l'offrez."} À vous de la créer.</p>
				<Geste action={`${base}/etape`} nom="etape" valeur="en_cours">
					Commencer la création
				</Geste>
			</>
		);
	}
	return (
		<>
			<p>
				Quand elle est prête, ouvrez WhatsApp et joignez le fichier. Revenez ensuite ici pour la
				marquer comme envoyée.
			</p>
			<div class="outils">
				{ecrire("prete", "Ouvrir WhatsApp")}
				<Geste action={`${base}/etape`} nom="etape" valeur="envoyee" second>
					Marquer comme envoyée
				</Geste>
			</div>
		</>
	);
}

export function FicheExtra({
	d,
	x,
	client,
	evenement: e,
	attendu,
	annonce,
	enLigne,
	origine,
}: {
	d: Dossier;
	x: Extra;
	client: { id: number; prenom: string } | null;
	evenement: Evenement | null;
	/** Ce que « Paiement reçu » règlerait. */
	attendu: Array<Achat> | null;
	annonce: Transaction | undefined;
	enLigne: boolean;
	origine: string;
}) {
	const { nom, choix } = GENRES[x.genre],
		base = `${BASE}/${x.id}`,
		titre = e ? titreComplet(e) : d.commande.titre,
		[etat, aMoi] = aFaire(x, !!annonce),
		transactions = d.transactions.filter((t) => achatsDe(t).some((a) => a.id === x.id)),
		saspay = enLigne
			? transactions.find((t) => t.statut === "pending" && t.prestataire === "saspay" && t.session)
			: undefined,
		messages = messagesExtra(x, { prenom: client?.prenom, titre, code: e?.code }, origine),
		ecrire = (cle: keyof typeof messages, texte: string, second = false) => (
			<a
				class={second ? "bouton second" : "bouton whatsapp"}
				href={lienWhatsapp(numeroWhatsapp(x.whatsapp, ""), messages[cle])}
				target="_blank"
				rel="noopener noreferrer"
			>
				{texte}
			</a>
		),
		prix = (
			<form method="post" action={`${base}/prix`} class="pile">
				<Champ
					nom="prix"
					label="Prix, en FCFA"
					type="number"
					inputmode="numeric"
					min={0}
					value={x.prix ?? ""}
					required
					aide="0 : vous l'offrez."
				/>
				<button class="bouton">Enregistrer le prix</button>
			</form>
		),
		libre = enCours(x) && !x.paye && !x.rembourse;
	return (
		<Page titre={`${nom}, ${titre}`}>
			<section class="contenu commande">
				<div>
					<Onglets actif="extras" />
					<h1>{nom}</h1>
					<p>
						{e ? <a href={`/admin/evenements/${e.code}`}>{titre}</a> : `${titre} (carton supprimé)`}
						{client && (
							<>
								, <a href={`/admin/clients/${client.id}`}>{client.prenom}</a>
							</>
						)}{" "}
						<span class={aMoi || !enCours(x) ? "etiquette-etat oui" : "etiquette-etat"}>
							{etat}
						</span>
					</p>
					<div class="panneau suite-extra">
						<h2>À faire maintenant</h2>
						<Suite
							x={x}
							base={base}
							attendu={attendu}
							annonce={annonce}
							saspay={saspay}
							ecrire={ecrire}
							prix={prix}
						/>
					</div>
					<div class="panneau commandee">
						<h2>La demande</h2>
						<dl class="somme">
							<div>
								<dt>{choix}</dt>
								<dd>{x.style}</dd>
							</div>
							<div>
								<dt>WhatsApp du client</dt>
								<dd>{numeroLisible(x.whatsapp)}</dd>
							</div>
							{e && (
								<div>
									<dt>Événement</dt>
									<dd>
										{nomType(e)}, {dateLongue(e.date)}
									</dd>
								</div>
							)}
							<div>
								<dt>Commandée</dt>
								<dd>{leJour(x.cree_le)}</dd>
							</div>
						</dl>
						{x.souhaits ? <q>{x.souhaits}</q> : <p>Le client n'a rien précisé.</p>}
						<div class="outils">
							{ecrire("libre", "Écrire au client", true)}
							{e && (
								<a class="bouton second" href={`/admin/evenements/${e.code}`}>
									Voir le carton
								</a>
							)}
						</div>
					</div>
				</div>
				<aside class="pile">
					<div class="panneau">
						<h2>Prix et paiement</h2>
						<dl class="somme">
							<div>
								<dt>Prix</dt>
								<dd>{x.prix === null ? "À fixer" : x.prix ? fcfa(x.prix) : "Offerte"}</dd>
							</div>
							<div>
								<dt>Reçu</dt>
								<dd>{fcfa(x.paye)}</dd>
							</div>
							{x.rembourse > 0 && (
								<div>
									<dt>Remboursé</dt>
									<dd>{fcfa(x.rembourse)}</dd>
								</div>
							)}
						</dl>
						{transactions.length > 0 && (
							<ul class="lignes">
								{transactions.map((t) => (
									<li>
										<b>{fcfa(t.montant)}</b>
										<span>{nomStatut(t)}</span>
										<small>
											{t.prestataire === "saspay" ? "SasPay" : "Hors ligne"}, {t.reference},{" "}
											{leJour(t.confirme_le ?? t.cree_le)}
										</small>
									</li>
								))}
							</ul>
						)}
						{libre && !annonce && x.prix !== null && (
							<details>
								<summary>Changer le prix</summary>
								{prix}
							</details>
						)}
						{x.paye > 0 && (
							<details>
								<summary>Noter un remboursement</summary>
								<form method="post" action={`${base}/remboursement`} class="pile">
									<Champ
										nom="montant"
										label="Montant déjà rendu au client, en FCFA"
										type="number"
										min={1}
										max={x.paye}
										value={x.paye}
										required
										aide="Faites d'abord le remboursement vous-même : aucun argent ne part d'ici."
									/>
									<button class="bouton petit second">Noter</button>
								</form>
							</details>
						)}
						<a href={`/admin/commandes/${d.commande.id}`}>Commande {numero(d.commande)}</a>
					</div>
					{libre && (
						<form method="post" action={`${base}/annuler`}>
							<button class="lien danger">Annuler cette commande</button>
						</form>
					)}
				</aside>
				<div class="panneau suivi-commande">
					<Historique lignes={d.historique} avecNotes />
				</div>
			</section>
		</Page>
	);
}

/** Dans la fiche d'une commande : ce qui a été commandé à part. */
export const ExtrasCommande = ({ extras }: { extras: Array<Extra> }) =>
	extras.length ? (
		<div class="panneau">
			<h2>Musique et vidéo</h2>
			<ul class="lignes">
				{extras.map((x) => (
					<li>
						<b>
							<a href={`${BASE}/${x.id}`}>{GENRES[x.genre].nom}</a>
						</b>
						<span>{aFaire(x, false)[0]}</span>
					</li>
				))}
			</ul>
		</div>
	) : null;

/** Avec les tarifs : le prix de chacune, son texte, et si on la propose. */
export const FormulaireVentes = ({ ventes, erreurs }: { ventes: Ventes; erreurs: Erreurs }) => (
	<details
		class="panneau"
		id="ventes"
		open={
			Object.keys(erreurs).length > 0 ||
			TOUS_GENRES.some((g) => ventes[g].actif && ventes[g].prix === null)
		}
	>
		<summary>
			À part : {minuscule(nommer(TOUS_GENRES))}
			{TOUS_GENRES.every((g) => ventes[g].prix) &&
				`, ${TOUS_GENRES.map((g) => nombreLisible(ventes[g].prix!)).join(" et ")} FCFA`}
		</summary>
		<form method="post" action="/admin/tarifs/ventes" class="grille">
			{TOUS_GENRES.map((g) => (
				<div class="pile">
					<Champ
						nom={`${g}_prix`}
						label={`${GENRES[g].nom}, prix en FCFA`}
						type="number"
						inputmode="numeric"
						min={1}
						value={ventes[g].prix ?? ""}
						erreur={erreurs[`${g}_prix`]}
						aide="Vide : le client lit « Prix sur demande », et vous fixez le prix à chaque commande."
					/>
					<Champ nom={`${g}_texte`} label="Ce que lit le client" erreur={erreurs[`${g}_texte`]}>
						<textarea id={`${g}_texte`} name={`${g}_texte`} rows={3} maxlength={MAX_TEXTE_VENTE}>
							{ventes[g].texte}
						</textarea>
					</Champ>
					<label class="case">
						<input type="checkbox" name={`${g}_actif`} value="1" checked={ventes[g].actif} />
						<span>Proposée aux clients</span>
					</label>
				</div>
			))}
			<div class="large">
				<button class="bouton">Enregistrer ces prix</button>
			</div>
		</form>
	</details>
);
