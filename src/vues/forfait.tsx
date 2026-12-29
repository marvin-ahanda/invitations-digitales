/** Les forfaits : page des tarifs, comparaison, calcul selon le nombre d'invités, et commande d'un carton. */
import { env } from "cloudflare:workers";
import type { Gere } from "../acces.ts";
import type { Dossier, Entree } from "../commandes.ts";
import {
	auPrixDe,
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
	numero,
	PAIEMENTS,
	peut,
	premierAvec,
	prixLisible,
	promoPossible,
	TOUS_DROITS,
} from "../forfaits.ts";
import type { Bilan, Commande, Forfait, Nature, Offre, Transaction } from "../forfaits.ts";
import { dateLongue, jour, lienWhatsapp, MES_IMAGES, messageCommande } from "../modele.ts";
import { Carte } from "./carte.tsx";
import { Champ, Page } from "./page.tsx";

const invites = (n: number) => `${nombreLisible(n)}\u00A0invité${n > 1 ? "s" : ""}`;
const UNIQUE = "Paiement unique, sans abonnement";
const demanderDevis = (texte: string) => lienWhatsapp(env.WHATSAPP, texte);
const DEVIS = "Bonjour, j'organise un grand événement et je souhaite un devis.";
/** Le nombre d'invités à partir duquel il faut un devis, ou rien quand un forfait est sans limite. */
const plafond = (grille: Array<Forfait>) => {
	const max = Math.max(...grille.map((f) => f.capacite));
	return illimite(max) ? null : max;
};
const autorises = (n: number) => (illimite(n) ? "sans limite" : `jusqu'à ${nombreLisible(n)}`);
/** À côté du nombre de personnes inscrites. */
export const surCapacite = (n: number) =>
	n === 0 || illimite(n) ? null : <small>{` / ${nombreLisible(n)}`}</small>;

const Points = ({ f }: { f: Pick<Offre, "contenu"> }) => (
	<ul class="inclus">
		{f.contenu.points.map((p) => (
			<li>{p}</li>
		))}
	</ul>
);

/**
 * Le récapitulatif de chaque forfait, écrit d'avance : public/js/forfait.js montre celui qui correspond au nombre
 * saisi. Le serveur refait le calcul à l'enregistrement et avant tout paiement.
 */
export function Recapitulatifs({ grille, nombre }: { grille: Array<Forfait>; nombre?: number }) {
	const actifs = grille.filter((f) => f.actif),
		bon = (f: Forfait) => !!nombre && nombre >= f.min && nombre <= f.capacite;
	return (
		<div class="recaps" aria-live="polite">
			{actifs.map((f) => (
				<div
					class="recap"
					data-min={f.min}
					data-max={f.capacite}
					data-photo={f.contenu.droits.includes("photo") ? "" : undefined}
					hidden={!bon(f)}
				>
					<p class="recap-nom">
						Forfait {f.nom} <b>{prixLisible(f.prix)}</b>
					</p>
					<Points f={f} />
					<dl>
						<div>
							<dt>Nombre d'invités</dt>
							<dd data-nombre>{nombre ? nombreLisible(nombre) : ""}</dd>
						</div>
						<div>
							<dt>Invités autorisés</dt>
							<dd>{autorises(f.capacite)}</dd>
						</div>
						<div>
							<dt>Prix du forfait</dt>
							<dd>{prixLisible(f.prix)}</dd>
						</div>
						<div class="total">
							<dt>Total à payer</dt>
							<dd>{fcfa(f.prix)}</dd>
						</div>
					</dl>
					<small>{f.prix ? `${UNIQUE}.` : "Rien à payer."}</small>
				</div>
			))}
			<div class="recap" data-devis hidden={!nombre || actifs.some(bon)}>
				<p class="recap-nom">Devis personnalisé</p>
				<p>Pour ce nombre d'invités, nous préparons une offre sur mesure.</p>
				<a
					class="bouton second"
					href={demanderDevis(DEVIS)}
					target="_blank"
					rel="noopener noreferrer"
				>
					Demander un devis personnalisé
				</a>
			</div>
		</div>
	);
}

const ChampNombre = ({ nombre, erreur }: { nombre?: number; erreur?: string }) => (
	<Champ
		nom="nombre"
		label="Nombre d'invités"
		type="number"
		inputmode="numeric"
		min={1}
		max={100_000}
		value={nombre}
		erreur={erreur}
		required
		data-calcul=""
		aide="Comptez chaque personne, accompagnateurs compris."
	/>
);

/** Mis en avant dans la page des tarifs. */
export const POPULAIRE = "premium";
/** Un nombre d'invités qui mène à ce forfait. */
export const invitesDe = (f: Forfait) => (illimite(f.capacite) ? f.min : f.capacite);
const vers = (f: Forfait) => `/evenements/nouveau?invites=${invitesDe(f)}`;

/** Les cartes des forfaits, sur la page des tarifs et sur l'accueil. */
export const GrilleTarifs = ({
	grille,
	accueil,
}: {
	grille: Array<Forfait>;
	accueil?: boolean;
}) => (
	<ul class="grille-tarifs">
		{grille.map((f) => (
			<li class={f.code === POPULAIRE ? "populaire" : undefined}>
				{f.code === POPULAIRE && <p class="prefere">Le plus populaire</p>}
				{accueil ? <h3>{f.nom}</h3> : <h2>{f.nom}</h2>}
				{f.contenu.accroche && <p class="accroche">{f.contenu.accroche}</p>}
				<p class="prix">
					{f.prix ? (
						<>
							{nombreLisible(f.prix)} <small>FCFA</small>
						</>
					) : (
						"Gratuit"
					)}
				</p>
				<p class="capacite">{capaciteLisible(f.capacite)}</p>
				<a class={f.code === POPULAIRE ? "bouton" : "bouton second"} href={vers(f)}>
					{f.prix ? `Choisir ${f.nom}` : "Commencer gratuitement"}
				</a>
				<Points f={f} />
			</li>
		))}
	</ul>
);

/** Sur l'accueil, entre les témoignages et les questions. */
export const TarifsAccueil = ({ grille }: { grille: Array<Forfait> }) => (
	<section class="rayon" id="tarifs">
		<h2>Tarifs</h2>
		<p>
			Créez votre carton et découvrez-le, sans payer. Vous prenez un forfait au moment de l'envoyer.{" "}
			{UNIQUE}.
		</p>
		<GrilleTarifs grille={grille} accueil />
		<div class="apres-tarifs">
			<a class="bouton second" href="/tarifs/comparer">
				Comparer les forfaits
			</a>
			{plafond(grille) && (
				<a
					class="bouton second"
					href={demanderDevis(DEVIS)}
					target="_blank"
					rel="noopener noreferrer"
				>
					Plus de {invites(plafond(grille)!)}&nbsp;? Demander un devis
				</a>
			)}
		</div>
	</section>
);

export const PageTarifs = ({ grille }: { grille: Array<Forfait> }) => (
	<Page titre="Tarifs" scripts={["forfait"]}>
		<section class="contenu tarifs">
			<div class="tarifs-tete">
				<h1>Un prix par événement. C'est tout.</h1>
				<p>
					Créez votre carton et découvrez-le, sans payer. Vous prenez un forfait au moment de
					l'envoyer. {UNIQUE}.
				</p>
			</div>
			<GrilleTarifs grille={grille} />
			{plafond(grille) && (
				<div class="etat">
					<p>
						<strong>Plus de {invites(plafond(grille)!)}&nbsp;?</strong> Nous préparons une offre sur
						mesure.
					</p>
					<a href={demanderDevis(DEVIS)} target="_blank" rel="noopener noreferrer">
						Demander un devis personnalisé
					</a>
				</div>
			)}
			<div class="calcul">
				<div>
					<h2>Quel forfait pour vous&nbsp;?</h2>
					<ChampNombre nombre={100} />
					<a class="bouton second" href="/tarifs/comparer">
						Comparer les forfaits en détail
					</a>
				</div>
				<Recapitulatifs grille={grille} nombre={100} />
			</div>
		</section>
	</Page>
);

export const PageComparer = ({ grille }: { grille: Array<Forfait> }) => {
	const lignes: Array<[string, (f: Forfait) => string | boolean]> = [
		// La monnaie passe à la ligne sur un téléphone.
		["Prix par événement", (f) => prixLisible(f.prix).replace("\u00A0FCFA", " FCFA")],
		["Invités", (f) => (illimite(f.capacite) ? "Illimités" : capaciteLisible(f.capacite))],
		["Vos textes, couleurs et écritures", () => true],
		["Onze ouvertures au choix", () => true],
		["Partage par lien et WhatsApp", () => true],
		["Réponses des invités, avec une alerte à chacune", () => true],
		["Auxiliaires pour gérer à plusieurs", () => true],
		...TOUS_DROITS.map((d): [string, (f: Forfait) => boolean] => [
			DROITS[d],
			(f) => f.contenu.droits.includes(d),
		]),
	];
	return (
		<Page titre="Comparer les forfaits">
			<section class="contenu tarifs">
				<div class="tarifs-tete">
					<p class="retour">
						<a href="/tarifs">Tarifs</a>
					</p>
					<h1>Comparer les forfaits</h1>
				</div>
				<div class="comparer" tabindex={0} role="region" aria-label="Comparaison des forfaits">
					<table>
						<thead>
							<tr>
								<td />
								{grille.map((f) => (
									<th scope="col" class={f.code === POPULAIRE ? "populaire" : undefined}>
										{f.nom}
									</th>
								))}
							</tr>
						</thead>
						<tbody>
							{lignes.map(([nom, valeur]) => (
								<tr>
									<th scope="row">{nom}</th>
									{grille.map((f) => {
										const v = valeur(f);
										return (
											<td class={f.code === POPULAIRE ? "populaire" : undefined}>
												{typeof v === "string" ? (
													v
												) : (
													<span class={v ? "oui" : "non"}>{v ? "Oui" : "Non"}</span>
												)}
											</td>
										);
									})}
								</tr>
							))}
							<tr>
								<td />
								{grille.map((f) => (
									<td class={f.code === POPULAIRE ? "populaire" : undefined}>
										<a href={vers(f)}>Choisir</a>
									</td>
								))}
							</tr>
						</tbody>
					</table>
				</div>
			</section>
		</Page>
	);
};

export interface Depasse {
	commande: Commande;
	personnes: number;
	bilan: Bilan;
}
/** La liste dépasserait le forfait : le suivant, son prix et ce qu'il reste à payer. Rien n'est débité sans accord. */
export function Depassement({ e, trop }: { e: Gere; trop: Depasse }) {
	const { commande: c, personnes, bilan: b } = trop,
		complement = b.choix.find((x) => x.nature === "complement");
	return (
		<div class="message erreur depasse" role="alert">
			<p>
				<strong>
					Votre forfait {c.forfait_nom} s'arrête à {invites(c.capacite)}.
				</strong>{" "}
				Avec cet ajout, votre liste compterait {nombreLisible(personnes)} personnes. Rien n'est
				encore ajouté.
			</p>
			{b.cible ? (
				<>
					<p>
						Le forfait <strong>{b.cible.nom}</strong>{" "}
						{illimite(b.cible.capacite)
							? "n'a pas de limite"
							: `en accueille ${nombreLisible(b.cible.capacite)}`}
						, pour {fcfa(b.cible.prix)}.
						{complement &&
							` Vous avez déjà versé ${fcfa(c.paye)} : le complément est de ${fcfa(complement.montant)}.`}
					</p>
					<form method="post" action={`/evenements/${e.code}/forfait/nombre`}>
						<input type="hidden" name="nombre" value={personnes} />
						<button class="bouton petit">Voir le forfait {b.cible.nom}</button>
					</form>
				</>
			) : (
				<p>
					<a href={`/evenements/${e.code}/forfait`}>Demandez un devis personnalisé</a> pour ce
					nombre d'invités.
				</p>
			)}
		</div>
	);
}

const quand = (ms: number) => dateLongue(new Date(ms + 3_600_000).toISOString().slice(0, 10));
const STATUTS: Record<Transaction["statut"], string> = {
	pending: "En attente",
	paid: "Reçu",
	failed: "Échoué",
	refunded: "Remboursé",
	partially_refunded: "Remboursé en partie",
};
export const nomStatut = (t: Transaction) => STATUTS[t.statut];
export const classePaiement = (c: Pick<Commande, "paiement">) =>
	c.paiement === "paid" ? "etiquette-etat oui" : "etiquette-etat";
/** Un forfait gratuit n'attend aucun paiement. */
export const nomPaiement = (c: Pick<Commande, "paiement" | "prix" | "capacite">) =>
	c.paiement === "unpaid" && !c.prix && !enApercu(c) ? "Rien à payer" : PAIEMENTS[c.paiement];

const VERBES: Record<Nature, string> = {
	acompte: "Payer l'acompte",
	total: "Tout payer",
	solde: "Payer le solde",
	complement: "Payer le complément",
};

/** Facultatif. Entrée ou « Appliquer » recalculent le montant sur le serveur ; rien n'est encore payé. */
const CodePromo = ({ base, code }: { base: string; code: string }) =>
	code ? (
		<p class="code-pose">
			<span>
				Code promo <strong>{code}</strong> appliqué
			</span>
			<button class="lien" name="retirer" value="oui" formaction={`${base}/forfait/promo`}>
				Retirer
			</button>
		</p>
	) : (
		<div class="code-promo">
			<label for="promo">
				Code promo <small>(facultatif)</small>
			</label>
			<div>
				<input
					id="promo"
					name="promo"
					maxlength={24}
					autocomplete="off"
					autocapitalize="characters"
					spellcheck={false}
				/>
				<button class="bouton second petit" formaction={`${base}/forfait/promo`}>
					Appliquer
				</button>
			</div>
		</div>
	);

export function PageForfait({
	e,
	d,
	retour,
	enLigne,
}: {
	e: Gere;
	d: Dossier;
	/** Le paiement dont le client revient. */
	retour?: Transaction;
	enLigne: boolean;
}) {
	const { commande: c, grille, r } = d,
		b = bilan(c, grille, r.acompte),
		base = `/evenements/${e.code}`,
		attente = d.transactions.filter((t) => t.statut === "pending"),
		photo = premierAvec(grille, "photo"),
		changements = d.historique.filter((h) => h.action !== "Note"),
		reste = c.capacite - d.inscrits,
		apercu = enApercu(c),
		// Un forfait plus grand peut se prendre pour ses fonctions, même avec peu d'invités.
		plusGrands = peut(e, "photo")
			? grille.filter((f) => f.capacite > (b.cible?.capacite ?? c.capacite))
			: [];
	return (
		<Page titre="Forfait et paiement" scripts={["forfait"]}>
			<section class="contenu commande chez-client">
				<div>
					<p class="retour">
						<a href={base}>{e.titre}</a>
					</p>
					<h1>Forfait et paiement</h1>
					<p>
						Commande {numero(c)}{" "}
						<span class={classePaiement(c)}>
							{b.cible && c.paiement === "unpaid" ? PAIEMENTS.unpaid : nomPaiement(c)}
						</span>
					</p>
					{retour && retour.statut !== "paid" && (
						<p class={retour.statut === "failed" ? "message erreur" : "message"} role="status">
							{retour.statut === "failed"
								? "Le paiement n'a pas abouti. Votre forfait n'a pas changé : vous pouvez réessayer."
								: "Nous attendons la confirmation de votre paiement. Rechargez cette page dans une minute."}
						</p>
					)}
					{retour?.statut === "paid" && (
						<p class="message" role="status">
							Paiement de {fcfa(retour.montant)} reçu, merci !
						</p>
					)}
					{!apercu && !e.publie && !e.supprime_par && e.date >= jour() && (
						<form class="etat brouillon" method="post" action={`${base}/publier`}>
							<p>Votre forfait est ouvert. Il ne reste qu'à publier votre carton.</p>
							<button class="bouton petit">Publier</button>
						</form>
					)}
					<dl class="chiffres">
						<div>
							<dt>Personnes dans la liste</dt>
							<dd>
								{nombreLisible(d.inscrits)}
								{surCapacite(c.capacite)}
							</dd>
						</div>
						<div>
							<dt>Déjà versé, en FCFA</dt>
							<dd>{nombreLisible(c.paye)}</dd>
						</div>
						<div>
							<dt>Reste à payer, en FCFA</dt>
							<dd>{nombreLisible(b.cible ? Math.max(0, b.cible.prix - c.paye) : b.solde)}</dd>
						</div>
					</dl>
					<div class="panneau">
						{apercu ? (
							<>
								<h2>Votre carton est prêt</h2>
								<p>
									Vous êtes seul à le voir pour l'instant. Avec votre forfait, vous le publiez et
									vous invitez vos proches. Rien de ce que vous avez écrit ne se perd.
								</p>
								<a class="bouton second" href={`/i/${e.code}`} target="_blank">
									Voir mon carton
								</a>
							</>
						) : (
							<>
								<h2>Forfait {c.forfait_nom}, en cours</h2>
								<Points f={{ contenu: contenuDe(c) }} />
							</>
						)}
						{reste < 0 && !apercu && (
							<p>Votre liste dépasse ce forfait : aucun ajout n'est possible pour l'instant.</p>
						)}
						{peut(e, "photo") && (
							<a class="bouton second" href={`${base}/modifier`}>
								{e.portrait_id ? "Changer ma photo" : "Choisir ma photo"}
							</a>
						)}
						<a href="/tarifs/comparer">Comparer les forfaits</a>
					</div>
					<form class="panneau" method="post" action={`${base}/forfait/nombre`}>
						<h2>Combien d'invités&nbsp;?</h2>
						<ChampNombre nombre={c.nombre_invites} />
						<button class="bouton second">Mettre à jour</button>
						<small>
							Diminuer ce nombre ne change pas un forfait déjà payé et ne donne pas lieu à un
							remboursement.
						</small>
					</form>
				</div>
				<aside class="panneau paiement" id="paiement">
					{b.cible && (
						<>
							<p class="option">Votre commande</p>
							<h2>Forfait {b.cible.nom}</h2>
							<Points f={b.cible} />
							<dl class="somme">
								<div>
									<dt>Nombre d'invités</dt>
									<dd>{nombreLisible(c.nombre_invites)}</dd>
								</div>
								<div>
									<dt>Invités autorisés</dt>
									<dd>{autorises(b.cible.capacite)}</dd>
								</div>
								<div>
									<dt>Prix du forfait</dt>
									<dd>{fcfa(b.cible.plein ?? b.cible.prix)}</dd>
								</div>
								{b.cible.promo && b.cible.plein && (
									<div class="reduction">
										<dt>
											Code {b.cible.promo.code}, −{b.cible.promo.reduction}&nbsp;%
										</dt>
										<dd>− {fcfa(b.cible.plein - b.cible.prix)}</dd>
									</div>
								)}
								{c.paye > 0 && (
									<div>
										<dt>Déjà versé</dt>
										<dd>− {fcfa(c.paye)}</dd>
									</div>
								)}
								<div class="total">
									<dt>{c.paye > 0 ? "Complément à payer" : "Total à payer"}</dt>
									<dd>{fcfa(Math.max(0, b.cible.prix - c.paye))}</dd>
								</div>
							</dl>
						</>
					)}
					{b.surDevis && (
						<>
							<h2>Devis personnalisé</h2>
							<p>
								Pour {invites(c.nombre_invites)}, nous préparons une offre sur mesure. Elle
								s'affichera ici.
							</p>
							<a
								class="bouton"
								href={demanderDevis(
									messageCommande(
										e,
										numero(c),
										`je souhaite un devis pour ${nombreLisible(c.nombre_invites)} invités.`,
									),
								)}
								target="_blank"
								rel="noopener noreferrer"
							>
								Demander un devis personnalisé
							</a>
						</>
					)}
					{!b.cible && b.solde > 0 && (
						<>
							<h2>Le solde de votre forfait</h2>
							<p>
								Réglez-le quand vous êtes prêt : le nom {env.NOM_SITE} quitte alors votre carton.
							</p>
						</>
					)}
					{e.portrait_id && !peut(e, "photo") && b.cible?.contenu.droits.includes("photo") && (
						<div class="photo-bientot">
							<Carte e={{ ...e, images: MES_IMAGES }} mini essai />
							<p>Dès le paiement, vos invités voient votre photo en première page.</p>
						</div>
					)}
					{b.choix.length > 0 && (
						<form method="post" class="regler" action={`${base}/forfait/payer`}>
							{b.cible && promoPossible(c) && <CodePromo base={base} code={c.promo_code} />}
							{b.choix.map((x, n) => (
								<>
									<input type="hidden" name={`vu_${x.nature}`} value={x.montant} />
									<button class={n ? "bouton second" : "bouton"} name="nature" value={x.nature}>
										{x.montant ? `${VERBES[x.nature]} : ${fcfa(x.montant)}` : "Activer ce forfait"}
									</button>
								</>
							))}
						</form>
					)}
					{b.choix.some((x) => x.nature === "acompte") && (
						<p>
							L'acompte de {r.acompte}&nbsp;% ouvre votre forfait tout de suite. Une fois le solde
							réglé, le nom {env.NOM_SITE} quitte votre carton.
						</p>
					)}
					{b.choix.length > 0 && (
						<small>
							{UNIQUE}.{" "}
							{enLigne
								? "Vous payez par mobile money ou par carte sur la page sécurisée de SasPay."
								: "WhatsApp s'ouvre pour convenir du paiement avec nous. Votre forfait s'active dès que nous l'avons reçu."}
						</small>
					)}
					{b.choix.length > 0 && !enLigne && r.paiement && <p class="moyens">{r.paiement}</p>}
					{!b.cible && !b.surDevis && !b.solde && (
						<>
							<h2>Rien à payer</h2>
							<p>
								Votre forfait couvre{" "}
								{illimite(c.capacite) ? "un nombre illimité d'invités" : invites(c.nombre_invites)}.
							</p>
							{c.forfait_code !== GRATUIT && !apercu && !e.auxiliaire_id && (
								<a class="bouton second" href={`/creations?carton=${e.code}`}>
									Ajouter une musique ou une vidéo
								</a>
							)}
							{c.forfait_code !== GRATUIT && !apercu && !e.auxiliaire_id && (
								<a class="bouton second" href="/code-promo">
									Partager mon code promo
								</a>
							)}
							{photo && !peut(e, "photo") && c.nombre_invites < photo.min && (
								<form method="post" class="pile" action={`${base}/forfait/nombre`}>
									<p>
										Pour montrer votre photo à vos invités, il faut un forfait payant, à partir de{" "}
										{fcfa(photo.prix)}.
									</p>
									<input type="hidden" name="nombre" value={photo.min} />
									<button class="bouton">Voir le forfait {photo.nom}</button>
								</form>
							)}
						</>
					)}
					{attente.map((t) => (
						<p class="attente">
							{NATURES[t.nature]} de {fcfa(t.montant)} : en attente de confirmation.
							{t.adresse && enLigne && b.choix.some((x) => x.montant === t.montant) && (
								<>
									{" "}
									<a href={t.adresse}>Reprendre le paiement</a>
								</>
							)}
						</p>
					))}
					{plusGrands.length > 0 && !b.surDevis && (
						<form method="post" class="pile plus-grand" action={`${base}/forfait/nombre`}>
							<h2>Envie de plus&nbsp;?</h2>
							{plusGrands.map((f) => (
								<button class="lien" name="nombre" value={f.min}>
									<b>
										{f.nom}, {fcfa(auPrixDe(c, f).prix)}
									</b>
									<small>{f.contenu.accroche ?? capaciteLisible(f.capacite)}</small>
								</button>
							))}
						</form>
					)}
				</aside>
				{(d.transactions.length > 0 || changements.length > 0) && (
					<div class="panneau suivi-commande">
						{d.transactions.length > 0 && (
							<>
								<h2>Paiements</h2>
								<ul class="lignes">
									{d.transactions.map((t) => (
										<li>
											<b>
												{NATURES[t.nature]}, {fcfa(t.montant)}
											</b>
											<span>{nomStatut(t)}</span>
											<small>{quand(t.confirme_le ?? t.cree_le)}</small>
										</li>
									))}
								</ul>
							</>
						)}
						{changements.length > 0 && <Historique lignes={changements} />}
					</div>
				)}
			</section>
		</Page>
	);
}

export const Historique = ({
	lignes,
	avecNotes = false,
}: {
	lignes: Array<Entree>;
	/** Les notes internes ne sont que pour l'administration. */
	avecNotes?: boolean;
}) => (
	<>
		<h2>Historique</h2>
		{!lignes.length && <p>Rien pour l'instant.</p>}
		<ul class="lignes">
			{lignes.map((h) => (
				<li>
					<b>{h.action}</b>
					<span>{h.auteur}</span>
					<small>
						{quand(h.le) === dateLongue(jour()) ? "aujourd'hui" : quand(h.le)}
						{h.detail && ` · ${h.detail}`}
					</small>
					{avecNotes && h.note && <small class="note">Note interne : {h.note}</small>}
				</li>
			))}
		</ul>
	</>
);
