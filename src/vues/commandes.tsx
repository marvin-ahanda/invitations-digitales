/** Administration des commandes et des tarifs. */
import type { Dossier } from "../commandes.ts";
import { achatsDe, nomTransaction } from "../extras.ts";
import type { Ventes } from "../extras.ts";
import {
	bilan,
	capaciteLisible,
	contenuDe,
	DROITS,
	enApercu,
	fcfa,
	GRATUIT,
	illimite,
	NATURES,
	nombreLisible,
	NOMBRE_MAX,
	numero,
	PRODUCTION,
	TOUS_DROITS,
	tranche,
} from "../forfaits.ts";
import type { Commande, Forfait, Transaction } from "../forfaits.ts";
import type { Erreurs } from "../saisie.ts";
import { Onglets } from "./admin.tsx";
import type { Liste } from "./admin.tsx";
import { ExtrasCommande, FormulaireVentes } from "./extras-admin.tsx";
import { classePaiement, Historique, nomPaiement, nomStatut, surCapacite } from "./forfait.tsx";
import { Pages } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";
import { EtapeProduction } from "./studio.tsx";

export type LigneCommande = Pick<
	Commande,
	"id" | "nombre_invites" | "forfait_nom" | "capacite" | "prix" | "paye" | "paiement" | "production"
> & { nom: string; prenom: string | null; inscrits: number; attente: number; code: string | null };

export const FILTRES_COMMANDES: Record<string, string> = {
	"": "Toutes",
	a_confirmer: "Paiements à confirmer",
	solde: "Soldes dus",
	montage: "Montages en cours",
	devis: "Devis à faire",
};

export const ListeCommandes = ({
	lignes,
	trouves,
	q,
	filtre,
	...pages
}: Liste<LigneCommande> & { q: string; filtre: string }) => (
	<Page titre="Commandes">
		<section class="contenu pile">
			<Onglets actif="commandes" />
			<h1>
				{nombreLisible(trouves)} commande{trouves > 1 ? "s" : ""}
			</h1>
			<form class="recherche" role="search">
				<input
					type="search"
					name="q"
					value={q}
					placeholder="Numéro, titre ou client"
					aria-label="Chercher une commande"
				/>
				{filtre && <input type="hidden" name="filtre" value={filtre} />}
				<button class="bouton petit second">Chercher</button>
			</form>
			<nav class="filtres" aria-label="Filtrer">
				{Object.entries(FILTRES_COMMANDES).map(([cle, nom]) => (
					<a
						href={cle ? `/admin/commandes?filtre=${cle}` : "/admin/commandes"}
						aria-current={cle === filtre ? "page" : undefined}
					>
						{nom}
					</a>
				))}
			</nav>
			<ul class="invites fiches">
				{lignes.map((c) => (
					<li>
						<div>
							<a href={`/admin/commandes/${c.id}`}>
								{numero(c)}, {c.nom || "Sans titre"}
							</a>
							<small>
								{c.prenom ?? "Compte supprimé"}, forfait {c.forfait_nom}, {c.inscrits}
								{enApercu(c) || illimite(c.capacite)
									? ""
									: ` sur ${nombreLisible(c.capacite)}`}{" "}
								personne{c.inscrits > 1 ? "s" : ""}, {fcfa(c.paye)} versés
								{!c.code && ", événement supprimé"}
							</small>
							{c.attente > 0 && <small class="a-faire">Paiement en attente</small>}
							{!["received", "published", "completed"].includes(c.production) && (
								<small class="a-faire">{PRODUCTION[c.production]}</small>
							)}
						</div>
						<span class={c.paiement === "paid" ? "statut oui" : "statut"}>{nomPaiement(c)}</span>
					</li>
				))}
			</ul>
			{!lignes.length && <p class="vide">Aucune commande ne correspond.</p>}
			<Pages {...pages} q={q} filtre={filtre} />
		</section>
	</Page>
);

const LignePaiement = ({ t, base }: { t: Transaction; base: string }) => {
	const reste = t.montant - t.rembourse;
	return (
		<li>
			<b>
				{nomTransaction(t)}, {fcfa(t.montant)}
			</b>
			<span>{nomStatut(t)}</span>
			<small>
				{t.prestataire === "saspay" ? "SasPay" : "Hors ligne"}, {t.reference}
				{t.transaction_externe && `, transaction ${t.transaction_externe}`}
				{t.rembourse > 0 && `, ${fcfa(t.rembourse)} remboursés`}
			</small>
			{t.statut === "pending" && t.prestataire === "manuel" && (
				<form method="post" action={`${base}/paiement`} class="outils">
					<input type="hidden" name="transaction" value={t.id} />
					<button class="bouton petit" name="suite" value="recu">
						Paiement reçu
					</button>
					<button class="lien" name="suite" value="refuse">
						Pas reçu
					</button>
				</form>
			)}
			{t.statut === "pending" && t.prestataire === "saspay" && (
				<form method="post" action={`${base}/paiement`} class="outils">
					<input type="hidden" name="transaction" value={t.id} />
					<button class="bouton petit second" name="suite" value="verifier">
						Vérifier chez SasPay
					</button>
				</form>
			)}
			{t.extras && (
				<small>
					<a href={`/admin/musique-video/${achatsDe(t)[0].id}`}>Ouvrir cette commande à part</a>
				</small>
			)}
			{!t.extras && reste > 0 && (t.statut === "paid" || t.statut === "partially_refunded") && (
				<details>
					<summary>Noter un remboursement</summary>
					<form method="post" action={`${base}/remboursement`} class="pile">
						<input type="hidden" name="transaction" value={t.id} />
						<Champ
							nom="montant"
							label="Montant déjà rendu au client, en FCFA"
							type="number"
							min={1}
							max={reste}
							value={reste}
							required
							aide="Faites d'abord le remboursement vous-même : aucun argent ne part d'ici."
						/>
						<button class="bouton petit second">Noter</button>
					</form>
				</details>
			)}
		</li>
	);
};

export function FicheCommande({
	d,
	client,
	evenement: e,
}: {
	d: Dossier;
	client: { id: number; prenom: string; email: string } | null;
	evenement: { code: string; titre: string } | null;
}) {
	const { commande: c } = d,
		contenu = contenuDe(c),
		base = `/admin/commandes/${c.id}`,
		b = bilan(c, d.grille, d.r.acompte),
		demandes = d.historique.filter((h) => /^(Correction demandée|Erreur signalée)/.test(h.detail));
	return (
		<Page titre={numero(c)} scripts={["gestion"]}>
			<section class="contenu commande">
				<div>
					<Onglets actif="commandes" />
					<h1>{numero(c)}</h1>
					<p>
						{e ? <a href={`/admin/evenements/${e.code}`}>{e.titre}</a> : `${c.titre} (supprimé)`}
						{client && (
							<>
								, <a href={`/admin/clients/${client.id}`}>{client.prenom}</a> ({client.email})
							</>
						)}{" "}
						<span class={classePaiement(c)}>{nomPaiement(c)}</span>
					</p>
					<dl class="chiffres">
						<div>
							<dt>Personnes dans la liste</dt>
							<dd>
								{nombreLisible(d.inscrits)} {surCapacite(c.capacite)}
							</dd>
						</div>
						<div>
							<dt>Versé, en FCFA</dt>
							<dd>{nombreLisible(c.paye)}</dd>
						</div>
						<div>
							<dt>Solde dû, en FCFA</dt>
							<dd>{nombreLisible(b.solde)}</dd>
						</div>
					</dl>
					{e && (
						<div class="panneau">
							<h2>Production du carton</h2>
							<p>
								<strong>{PRODUCTION[c.production]}</strong>. Le client compose son carton lui-même.
								Vous pouvez l'aider depuis le Studio.
								{c.corrections > 0 &&
									` ${c.corrections} correction${c.corrections > 1 ? "s demandées" : " demandée"} sur ${contenu.corrections}.`}
							</p>
							{demandes.length > 0 && (
								<ul class="lignes">
									{demandes.map((h) => (
										<li>
											<b>{h.detail}</b>
											<small>{h.auteur}</small>
										</li>
									))}
								</ul>
							)}
							<div>
								<a class="bouton" href={`/admin/studio/${e.code}`}>
									Ouvrir dans le Studio
								</a>
							</div>
						</div>
					)}
					{e && <EtapeProduction d={d} />}
					<div class="panneau suivi-commande">
						<Historique lignes={d.historique} avecNotes />
					</div>
				</div>
				<aside class="pile">
					<div class="panneau">
						<h2>Forfait {c.forfait_nom}</h2>
						<p>
							{" "}
							{enApercu(c)
								? "Pas encore de forfait : le client compose son carton, et il est seul à le voir."
								: `${fcfa(c.prix)}. ${capaciteLisible(c.capacite)}. Prix et contenu gardés tels qu'au moment de l'achat.`}
						</p>
						{b.cible && (
							<p class="attente">
								Le client annonce {nombreLisible(c.nombre_invites)} invités : forfait {b.cible.nom}{" "}
								à {fcfa(b.cible.prix)}.
							</p>
						)}
						{b.surDevis && (
							<p class="attente">
								Le client annonce {nombreLisible(c.nombre_invites)} invités : un devis est à faire.
							</p>
						)}
						{e && (
							<form method="post" action={`${base}/nombre`} class="pile">
								<Champ
									nom="nombre"
									label="Nombre d'invités"
									type="number"
									min={1}
									value={c.nombre_invites}
									required
									aide="Le forfait à prendre est recalculé. Le client voit le complément et donne son accord."
								/>
								<button class="bouton petit second">Recalculer</button>
							</form>
						)}
					</div>
					<div class="panneau">
						<h2>Paiements</h2>
						{d.transactions.length ? (
							<ul class="lignes">
								{d.transactions.map((t) => (
									<LignePaiement t={t} base={base} />
								))}
							</ul>
						) : (
							<p>Aucun paiement.</p>
						)}
						{e && b.choix.some((x) => x.montant > 0) && (
							<details>
								<summary>Noter un paiement reçu</summary>
								<form method="post" action={`${base}/encaisser`} class="outils">
									{b.choix.map((x) => (
										<button class="bouton petit second" name="nature" value={x.nature}>
											{NATURES[x.nature]} : {fcfa(x.montant)}
										</button>
									))}
								</form>
							</details>
						)}
					</div>
					<ExtrasCommande extras={d.extras} />
					{e && (
						<details class="panneau" open={b.surDevis}>
							<summary>Faire un devis</summary>
							<form method="post" action={`${base}/devis`} class="pile">
								<Champ
									nom="capacite"
									label="Invités autorisés"
									type="number"
									min={c.nombre_invites}
									max={100_000}
									value={c.nombre_invites}
									required
								/>
								<Champ nom="prix" label="Prix total, en FCFA" type="number" min={1} required />
								<button class="bouton petit">Proposer au client</button>
							</form>
						</details>
					)}
					{e && (
						<details class="panneau">
							<summary>Offrir un forfait</summary>
							<form method="post" action={`${base}/offrir`} class="outils">
								{d.grille
									.filter((f) => f.capacite > c.capacite)
									.map((f) => (
										<button class="bouton petit second" name="forfait" value={f.id}>
											{f.nom}
										</button>
									))}
							</form>
						</details>
					)}
				</aside>
			</section>
		</Page>
	);
}

/** Un formulaire par forfait. Ce qui est déjà vendu ne change pas. */
export const PageGrille = ({
	grille,
	ventes,
	erreurs: fautes = {},
	faute,
}: {
	grille: Array<Forfait>;
	/** Musique et vidéo, à part. */
	ventes: Ventes;
	erreurs?: Erreurs;
	/** Le forfait refusé, tel qu'il a été saisi. */
	faute?: { f: Forfait; erreurs: Erreurs };
}) => (
	<Page titre="Tarifs">
		<section class="contenu pile">
			<Onglets actif="tarifs" />
			<div>
				<h1>Tarifs</h1>
				<p>
					Vos changements valent pour les prochaines commandes. Celles déjà payées gardent leur prix
					et leur contenu. <a href="/tarifs">Voir la page des clients</a>
				</p>
			</div>
			{grille.map((lu) => {
				const refuse = faute?.f.id === lu.id ? faute : null,
					f = refuse?.f ?? lu,
					erreurs = refuse?.erreurs ?? {},
					gratuit = f.code === GRATUIT;
				return (
					<details class="panneau" open={!!refuse}>
						<summary>
							{" "}
							{lu.nom} : {tranche(lu)}, {lu.prix ? fcfa(lu.prix) : "gratuit"}
							{!lu.actif && ", inactif"}
						</summary>
						<form method="post" action={`/admin/tarifs/${f.id}`} class="grille">
							<Champ
								nom="nom"
								label="Nom"
								value={f.nom}
								maxlength={40}
								required
								erreur={erreurs["nom"]}
							/>
							{gratuit ? (
								<p class="champ">
									Gratuit. Actif, tout nouveau carton commence par lui. Inactif, le client compose
									son carton sans payer, puis prend un forfait pour le publier.
								</p>
							) : (
								<Champ
									nom="prix"
									label="Prix, en FCFA"
									type="number"
									min={1}
									value={f.prix}
									required
									erreur={erreurs["prix"]}
								/>
							)}
							<Champ
								nom="min"
								label="Invités, minimum"
								type="number"
								min={1}
								value={f.min}
								required
								erreur={erreurs["min"]}
							/>
							<Champ
								nom="max"
								label="Invités, maximum"
								type="number"
								min={1}
								value={f.capacite}
								required
								erreur={erreurs["max"]}
								aide={`${nombreLisible(NOMBRE_MAX)} s'affiche « Invités illimités ».`}
							/>
							<Champ
								nom="accroche"
								label="La phrase sous le nom"
								value={f.contenu.accroche ?? ""}
								maxlength={60}
								large
								erreur={erreurs["accroche"]}
							/>
							<input type="hidden" name="photos" value={f.contenu.photos} />
							<Champ
								nom="corrections"
								label="Corrections après un envoi du Studio"
								type="number"
								min={0}
								max={20}
								value={f.contenu.corrections}
							/>
							<Champ
								nom="points"
								label="Ce que lit le client, une ligne par point"
								large
								erreur={erreurs["points"]}
							>
								<textarea name="points" rows={8} maxlength={2000}>
									{f.contenu.points.join("\n")}
								</textarea>
							</Champ>
							<div class="large droits-forfait">
								<p class="etiquette">Fonctions ouvertes sur le site</p>
								{TOUS_DROITS.map((x) => (
									<label class="case">
										<input
											type="checkbox"
											name="droits[]"
											value={x}
											checked={f.contenu.droits.includes(x)}
										/>
										<span>{DROITS[x]}</span>
									</label>
								))}
							</div>{" "}
							<label class="case large">
								<input type="checkbox" name="actif" value="1" checked={f.actif} />
								<span>
									Actif
									<small>
										Inactif, il n'est plus proposé. Sa tranche d'invités passe sur devis, sauf si un
										autre forfait la reprend.
									</small>
								</span>
							</label>
							<div class="large">
								<button class="bouton">Enregistrer {lu.nom}</button>
							</div>
						</form>
					</details>
				);
			})}
			<FormulaireVentes ventes={ventes} erreurs={fautes} />
		</section>
	</Page>
);
