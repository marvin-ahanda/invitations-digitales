/** Codes promo : l'espace du client, et l'administration. */
import { env } from "cloudflare:workers";
import { fcfa, nombreLisible } from "../forfaits.ts";
import { dateLongue, lienWhatsapp, numeroLisible, numeroWhatsapp } from "../modele.ts";
import type { Reglages } from "../reglages.ts";
import { Onglets } from "./admin.tsx";
import type { Liste } from "./admin.tsx";
import { Pages } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";

export interface Promo {
	id: number;
	code: string;
	actif: number;
	cree_le: number;
	/** Cartons payés avec ce code. */
	clients: number;
	gagne: number;
	verse: number;
}
export type LignePromo = Promo & { utilisateur_id: number; prenom: string; telephone: string };
export interface Utilisation {
	le: number;
	gain: number;
	forfait: string;
}
export interface Versement {
	le: number;
	montant: number;
}

/** À l'heure de Douala. */
const quand = (ms: number) => dateLongue(new Date(ms + 3_600_000).toISOString().slice(0, 10));
const pluriel = (n: number) => (n > 1 ? "s" : "");

const FormulaireCode = ({
	valeur,
	erreur,
	bouton,
}: {
	valeur: string;
	erreur?: string | undefined;
	bouton: string;
}) => (
	<form method="post" class="pile creer-code">
		<Champ
			nom="code"
			label="Votre code"
			value={valeur}
			erreur={erreur}
			required
			minlength={4}
			maxlength={24}
			autocomplete="off"
			autocapitalize="characters"
			spellcheck={false}
			placeholder="AWA237"
			aide="De 4 à 16 lettres ou chiffres, faciles à dire et à retenir."
		/>
		<button class="bouton">{bouton}</button>
	</form>
);

export function PageMonCode({
	droit,
	promo: p,
	utilisations,
	versements,
	r,
	origine,
	faute,
}: {
	/** Ce client a pris un forfait. */
	droit: boolean;
	promo: Promo | null;
	utilisations: Array<Utilisation>;
	versements: Array<Versement>;
	r: Reglages;
	origine: string;
	faute?: { saisi: string; erreur: string };
}) {
	const tete = <link rel="stylesheet" href="/promos.css" />,
		// Déjà utilisé, un code garde son nom : le voir changer tromperait ceux qui l'ont reçu.
		servi = !!p && p.clients > 0;
	return (
		<Page titre="Code promo" scripts={["gestion"]} tete={tete}>
			<section class="contenu promo">
				<div class="promo-tete">
					<h1>{p ? "Partagez, vous gagnez" : "Créez votre code promo"}</h1>
					<p>
						Vos proches paient leur forfait {r.promo_reduction}&nbsp;% moins cher avec votre code.
						Vous recevez {r.promo_commission}&nbsp;% de ce qu'ils paient.
					</p>
				</div>
				{!droit && (
					<div class="panneau">
						<h2>Il vous faut d'abord un forfait</h2>
						<p>
							{p
								? "Votre code est en pause : il refonctionne dès que vous avez un forfait."
								: "Prenez un forfait pour l'un de vos cartons, puis revenez créer votre code."}
						</p>
						<a class="bouton" href="/evenements">
							Voir mes cartons
						</a>
					</div>
				)}
				{droit && !p && (
					<div class="panneau">
						<FormulaireCode
							valeur={faute?.saisi ?? ""}
							erreur={faute?.erreur}
							bouton="Créer mon code"
						/>
					</div>
				)}
				{p && (
					<>
						<div class="billet">
							<div>
								<small>Votre code promo</small>
								<strong>{p.code}</strong>
								<p>
									−{r.promo_reduction}&nbsp;% pour eux, {r.promo_commission}&nbsp;% pour vous
								</p>
							</div>
							<div class="outils">
								<a
									class="bouton"
									href={lienWhatsapp(
										"",
										`Pour ton invitation digitale sur ${env.NOM_SITE}, utilise mon code promo ${p.code} : tu paies ton forfait ${r.promo_reduction} % moins cher.\n\n${origine}`,
									)}
									target="_blank"
									rel="noopener"
								>
									Partager sur WhatsApp
								</a>
								<button
									type="button"
									class="bouton second"
									data-copier={p.code}
									data-dit="Code copié"
								>
									Copier le code
								</button>
							</div>
						</div>
						{!p.actif && (
							<p class="message erreur">
								Votre code est suspendu. Écrivez-nous si vous pensez que c'est une erreur.
							</p>
						)}
						<dl class="chiffres">
							<div>
								<dt>Forfaits pris avec votre code</dt>
								<dd>{nombreLisible(p.clients)}</dd>
							</div>
							<div>
								<dt>Déjà versé, en FCFA</dt>
								<dd>{nombreLisible(p.verse)}</dd>
							</div>
							<div>
								<dt>À recevoir, en FCFA</dt>
								<dd>{nombreLisible(Math.max(0, p.gagne - p.verse))}</dd>
							</div>
						</dl>
						<div class="panneau">
							<h2>Vos gains</h2>
							{utilisations.length ? (
								<ul class="lignes">
									{utilisations.map((x) => (
										<li>
											<b>Forfait {x.forfait}</b>
											<span>+ {fcfa(x.gain)}</span>
											<small>{quand(x.le)}</small>
										</li>
									))}
								</ul>
							) : (
								<p>Rien pour l'instant. Chaque paiement fait avec votre code s'affichera ici.</p>
							)}
							{versements.length > 0 && (
								<>
									<h2>Versements reçus</h2>
									<ul class="lignes">
										{versements.map((x) => (
											<li>
												<b>{fcfa(x.montant)}</b>
												<small>{quand(x.le)}</small>
											</li>
										))}
									</ul>
								</>
							)}
							<small>
								Nous vous écrivons sur votre numéro WhatsApp pour vous verser vos gains. Si un
								client est remboursé, le gain correspondant est retiré. Votre numéro est dans{" "}
								<a href="/compte">Mon compte</a>.
							</small>
						</div>
						{droit && !servi && (
							<details class="panneau" open={!!faute}>
								<summary>Changer mon code</summary>
								<FormulaireCode
									valeur={faute?.saisi ?? p.code}
									erreur={faute?.erreur}
									bouton="Enregistrer"
								/>
							</details>
						)}
					</>
				)}
			</section>
		</Page>
	);
}

export const PagePromos = ({
	lignes,
	total,
	r,
	...pages
}: Liste<LignePromo> & {
	total: { gagne: number; verse: number; regle: number };
	r: Reglages;
}) => (
	<Page titre="Codes promo" tete={<link rel="stylesheet" href="/promos.css" />}>
		<section class="contenu pile">
			<Onglets actif="promos" />
			<div>
				<h1>Codes promo</h1>
				<p>
					Réduction de {r.promo_reduction}&nbsp;% pour qui utilise un code, et {r.promo_commission}
					&nbsp;% de son paiement pour qui l'a partagé. Ces taux se changent dans{" "}
					<a href="/admin/reglages">Réglages</a>.
				</p>
			</div>
			<dl class="chiffres">
				<div>
					<dt>Encaissé avec un code, en FCFA</dt>
					<dd>{nombreLisible(total.regle)}</dd>
				</div>
				<div>
					<dt>Déjà versé, en FCFA</dt>
					<dd>{nombreLisible(total.verse)}</dd>
				</div>
				<div>
					<dt>Reste à verser, en FCFA</dt>
					<dd>{nombreLisible(Math.max(0, total.gagne - total.verse))}</dd>
				</div>
			</dl>
			{!lignes.length && <p class="vide">Aucun client n'a encore créé de code.</p>}
			<ul class="codes">
				{lignes.map((p) => {
					const du = p.gagne - p.verse,
						n = numeroWhatsapp(p.telephone, "");
					return (
						<li class="panneau">
							<h2>
								{p.code} {!p.actif && <span class="etiquette-etat">Suspendu</span>}
							</h2>
							<p>
								<a href={`/admin/clients/${p.utilisateur_id}`}>{p.prenom}</a>
								{p.telephone && `, ${numeroLisible(p.telephone)}`}
							</p>
							<p>
								{p.clients} forfait{pluriel(p.clients)} pris, {fcfa(p.gagne)} gagnés,{" "}
								{fcfa(p.verse)} versés.{" "}
								<strong>{du < 0 ? `Trop versé : ${fcfa(-du)}` : `À verser : ${fcfa(du)}`}</strong>
							</p>
							{du > 0 && (
								<form method="post" action={`/admin/promos/${p.id}/versement`} class="verser">
									<Champ
										nom={`montant-${p.id}`}
										name="montant"
										label="Montant que vous avez envoyé"
										type="number"
										min={1}
										max={du}
										value={du}
										required
									/>
									<button class="bouton petit">Noter le versement</button>
								</form>
							)}
							<div class="outils">
								{n && (
									<a
										class="bouton petit whatsapp"
										href={lienWhatsapp(
											n,
											`Bonjour ${p.prenom}, votre code promo ${p.code} vous a rapporté ${fcfa(Math.max(0, du))} à recevoir. Sur quel numéro mobile money souhaitez-vous les recevoir ?`,
										)}
										target="_blank"
										rel="noopener"
									>
										Lui écrire
									</a>
								)}
								<form method="post" action={`/admin/promos/${p.id}/actif`}>
									<button class="lien" name="actif" value={p.actif ? "non" : "oui"}>
										{p.actif ? "Suspendre" : "Réactiver"}
									</button>
								</form>
							</div>
						</li>
					);
				})}
			</ul>
			<Pages {...pages} q="" />
		</section>
	</Page>
);
