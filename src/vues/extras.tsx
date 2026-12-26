/** Musique personnalisée et invitation en vidéo : la touche sur la page d'un carton, et la page où on les commande. */
import { env } from "cloudflare:workers";
import type { Gere } from "../acces.ts";
import type { Options } from "../commandes-extras.ts";
import type { Dossier } from "../commandes.ts";
import {
	achatsDe,
	annonces,
	aRegler,
	attendPaiement,
	avecExtras,
	enCours,
	etatExtra,
	GENRES,
	MAX_SOUHAITS,
	nomTransaction,
	prixVente,
	somme,
	TOUS_GENRES,
	visible,
} from "../extras.ts";
import type { Extra, Genre } from "../extras.ts";
import { fcfa, numero } from "../forfaits.ts";
import type { Transaction } from "../forfaits.ts";
import { lienWhatsapp, MES_IMAGES, messageCommande, numeroLisible } from "../modele.ts";
import { lienReglement } from "../payer.ts";
import type { Erreurs } from "../saisie.ts";
import { Carte } from "./carte.tsx";
import { ChampWhatsapp } from "./compte.tsx";
import { Champ, Page } from "./page.tsx";

const DESSINS: Record<Genre, string> = {
	musique:
		"M9 17.5V6l11-2.2v11.4M9 17.5a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0ZM20 15.2a2.8 2.8 0 1 1-5.6 0 2.8 2.8 0 0 1 5.6 0Z",
	video:
		"M5.5 4.5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-11a2 2 0 0 1 2-2ZM10 8.8v6.4l5.2-3.2Z",
};
export const IconeExtra = ({ genre }: { genre: Genre }) => (
	<svg class="icone-extra" viewBox="0 0 24 24" aria-hidden="true">
		<path d={DESSINS[genre]} />
	</svg>
);

/** Sur la page d'un carton payé : commander l'une ou l'autre, ou suivre ce qui est en cours. */
export function PanneauExtras({ e, options: o }: { e: Gere; options: Options | null }) {
	const lignes = TOUS_GENRES.map((g) => ({
		g,
		x: o?.extras.find((y) => y.genre === g && visible(y)),
	})).filter(({ g, x }) => x || o?.ventes[g].actif);
	return o && lignes.length ? (
		<section class="extras" aria-labelledby="extras">
			<div>
				<h2 id="extras">Musique et vidéo</h2>
				<p>À commander en plus de votre carton. Vous les recevez sur WhatsApp.</p>
			</div>
			<ul>
				{lignes.map(({ g, x }) => (
					<li>
						<IconeExtra genre={g} />
						<b>{GENRES[g].nom}</b>
						<small>{x ? etatExtra(x)[0] : prixVente(o.ventes[g])}</small>
						<a
							class={x ? "bouton petit second" : "bouton petit"}
							href={`/evenements/${e.code}/musique-video${x ? "" : `?choix=${g}`}`}
							aria-label={`${x ? "Suivre" : "Commander"} : ${GENRES[g].nom}`}
						>
							{x ? "Suivre" : "Commander"}
						</a>
					</li>
				))}
			</ul>
		</section>
	) : null;
}

/** Un disque sort du carton, ou le carton se lit comme une vidéo. */
const Oeuvre = ({ e, genre }: { e: Gere; genre: Genre }) => (
	<div class={`oeuvre ${genre}`} aria-hidden="true">
		{genre === "musique" && <span class="vinyle" />}
		<Carte e={{ ...e, images: MES_IMAGES }} mini essai />
		{genre === "video" && (
			<span class="lire">
				<svg viewBox="0 0 24 24">
					<path d="M8 5v14l11.5-7Z" />
				</svg>
			</span>
		)}
	</div>
);

/** Le style et les souhaits, à la commande puis pour la préciser. avant : le début du nom des champs. */
const Souhaits = ({
	genre: g,
	avant,
	id,
	valeurs,
	erreur,
}: {
	genre: Genre;
	avant: string;
	id: string;
	valeurs: { style: string; souhaits: string };
	erreur?: string | undefined;
}) => (
	<>
		<Champ nom={`${id}style`} label={GENRES[g].choix}>
			<select id={`${id}style`} name={`${avant}style`}>
				{GENRES[g].styles.map((x) => (
					<option selected={x === valeurs.style}>{x}</option>
				))}
			</select>
		</Champ>
		<Champ
			nom={`${id}souhaits`}
			label={GENRES[g].question}
			erreur={erreur}
			aide={
				g === "musique"
					? "Plus vous en dites, plus elle vous ressemble. Vous pourrez aussi nous envoyer un message vocal."
					: "Facultatif : sans indication, nous partons de votre carton."
			}
		>
			<textarea
				id={`${id}souhaits`}
				name={`${avant}souhaits`}
				rows={5}
				maxlength={MAX_SOUHAITS}
				placeholder={GENRES[g].exemple}
				aria-invalid={erreur ? "true" : undefined}
			>
				{valeurs.souhaits}
			</textarea>
		</Champ>
	</>
);

export interface SaisieExtras {
	genres: Array<Genre>;
	valeurs: Record<string, string>;
	erreurs: Erreurs;
}

/** Ce que le client peut attendre, dit simplement. */
function suite(x: Extra): string {
	const ou = `au ${numeroLisible(x.whatsapp)}`;
	if (x.prix === null) {
		return `Nous vous écrivons ${ou} avec le prix. Rien ne commence sans votre accord.`;
	}
	if (attendPaiement(x)) {
		return "La création commence dès que nous recevons votre paiement.";
	}
	return {
		a_faire: `${x.prix ? "Paiement reçu, merci !" : "Elle vous est offerte."} Vous la recevrez sur WhatsApp, ${ou}.`,
		en_cours: `Nous y travaillons. Vous la recevrez sur WhatsApp, ${ou}.`,
		envoyee: `Nous vous l'avons envoyée sur WhatsApp, ${ou}.`,
		annulee: "",
	}[x.production];
}
const Commandee = ({ e, d, x }: { e: Gere; d: Dossier; x: Extra }) => {
	const [etat, bon] = etatExtra(x),
		{ nom, mon } = GENRES[x.genre],
		action = `/evenements/${e.code}/musique-video/${x.id}`,
		paye = !attendPaiement(x) && x.prix !== null,
		etapes: Array<[string, boolean]> = [
			["Commandée", true],
			[x.prix === 0 ? "Offerte" : "Payée", paye],
			["En création", x.production === "en_cours" || x.production === "envoyee"],
			["Envoyée", x.production === "envoyee"],
		];
	return (
		<li class="panneau commandee">
			<div class="commandee-tete">
				<IconeExtra genre={x.genre} />
				<h2>{nom}</h2>
				<span class={bon ? "etiquette-etat oui" : "etiquette-etat"}>{etat}</span>
			</div>
			<ol class="avancement" aria-hidden="true">
				{etapes.map(([n, fait]) => (
					<li class={fait ? "fait" : undefined}>{n}</li>
				))}
			</ol>
			<p>{suite(x)}</p>
			<dl class="somme">
				<div>
					<dt>{GENRES[x.genre].choix}</dt>
					<dd>{x.style}</dd>
				</div>
				<div>
					<dt>Prix</dt>
					<dd>{x.prix === null ? "À venir" : x.prix ? fcfa(x.prix) : "Offerte"}</dd>
				</div>
			</dl>
			{x.souhaits && <q>{x.souhaits}</q>}
			{x.production === "a_faire" && (
				<details>
					<summary>Changer ma demande</summary>
					<form method="post" action={action} class="pile">
						<Souhaits genre={x.genre} avant="" id={`x${x.id}-`} valeurs={x} />
						<ChampWhatsapp
							valeur={x.whatsapp}
							label="Numéro WhatsApp où la recevoir"
							aide=""
							id={`x${x.id}-telephone`}
						/>
						<button class="bouton petit">Enregistrer</button>
					</form>
				</details>
			)}
			<div class="outils">
				<a
					class="bouton petit second"
					href={lienWhatsapp(
						env.WHATSAPP,
						messageCommande(e, numero(d.commande), `je vous écris au sujet de ${mon}.`),
					)}
					target="_blank"
					rel="noopener noreferrer"
				>
					Nous écrire
				</a>
				{x.production === "a_faire" && !paye && (
					<form method="post" action={`${action}/annuler`}>
						<button class="lien danger">Annuler cette commande</button>
					</form>
				)}
			</div>
		</li>
	);
};

function Aside({ e, d, enLigne }: { e: Gere; d: Dossier; enLigne: boolean }) {
	const achats = aRegler(d.extras, d.transactions),
		total = somme(achats),
		dits = annonces(d.transactions),
		{ paiement } = d.r;
	if (!achats.length && !dits.length) {
		return (
			<aside class="panneau deroule">
				<h2>Comment ça se passe</h2>
				<ol>
					<li>
						<b>Vous commandez</b> et vous nous dites ce que vous aimeriez.
					</li>
					<li>
						<b>Vous payez à part.</b> Le prix de votre carton ne change pas.
					</li>
					<li>
						<b>Vous la recevez sur WhatsApp</b>, prête à partager.
					</li>
				</ol>
			</aside>
		);
	}
	return (
		<aside class="panneau paiement">
			{total > 0 && (
				<>
					<h2>À payer</h2>
					<dl class="somme">
						{achats.map((a) => (
							<div>
								<dt>{GENRES[a.genre].nom}</dt>
								<dd>{fcfa(a.prix)}</dd>
							</div>
						))}
						<div class="total">
							<dt>Total</dt>
							<dd>{fcfa(total)}</dd>
						</div>
					</dl>
					<form method="post" action={`/evenements/${e.code}/musique-video/payer`}>
						<input type="hidden" name="vu" value={total} />
						<button class="bouton">Payer {fcfa(total)}</button>
					</form>
					<small>
						{enLigne
							? "Vous payez par mobile money ou par carte sur la page sécurisée de SasPay."
							: "WhatsApp s'ouvre pour convenir du paiement avec nous."}
					</small>
				</>
			)}
			{dits.map((t) => (
				<div class="pile">
					<h2>Paiement à confirmer</h2>
					<p>
						{nomTransaction(t)}, <strong>{fcfa(t.montant)}</strong>. Nous confirmons dès que votre
						paiement est reçu.
					</p>
					<a
						class="bouton second petit"
						href={lienReglement(
							e,
							d,
							`${achatsDe(t)
								.map((a) => GENRES[a.genre].mon)
								.join(" et ")} (${fcfa(t.montant)})`,
						)}
						target="_blank"
						rel="noopener noreferrer"
					>
						Rouvrir WhatsApp
					</a>
				</div>
			))}
			{!enLigne && paiement && <p class="moyens">{paiement}</p>}
		</aside>
	);
}

export function PageExtras({
	e,
	d,
	choix,
	telephone,
	enLigne,
	retour,
	saisie,
}: {
	e: Gere;
	d: Dossier;
	/** Le genre demandé depuis la page du carton. */
	choix: string;
	telephone: string;
	enLigne: boolean;
	/** Le paiement dont le client revient. */
	retour?: Transaction;
	/** Un envoi refusé, tel qu'il a été rempli. */
	saisie?: SaisieExtras;
}) {
	const { ventes } = d.r,
		ouvert = avecExtras(d.commande),
		passees = d.extras.filter(visible).toSorted((a, b) => b.cree_le - a.cree_le || a.id - b.id),
		libres = TOUS_GENRES.filter(
			(g) => ventes[g].actif && !d.extras.some((x) => x.genre === g && enCours(x)),
		),
		v = saisie?.valeurs ?? {},
		erreurs = saisie?.erreurs ?? {},
		pris = (g: Genre) =>
			saisie?.genres.includes(g) ?? (choix === g || (libres.length === 1 && !passees.length));
	return (
		<Page titre="Musique et vidéo" scripts={["extras"]}>
			<section class="contenu commande chez-client musique-video">
				<div>
					<p class="retour">
						<a href={`/evenements/${e.code}`}>{e.titre}</a>
					</p>
					<h1>Musique et vidéo</h1>
					<p>Faites pour votre événement, à commander en plus de votre carton.</p>
					{retour && (
						<p class={retour.statut === "failed" ? "message erreur" : "message"} role="status">
							{retour.statut === "paid"
								? `Paiement de ${fcfa(retour.montant)} reçu, merci !`
								: retour.statut === "failed"
									? "Le paiement n'a pas abouti. Rien n'est perdu : vous pouvez réessayer."
									: "Nous attendons la confirmation de votre paiement. Rechargez cette page dans une minute."}
						</p>
					)}
					{passees.length > 0 && (
						<ul class="commandees">
							{passees.map((x) => (
								<Commandee e={e} d={d} x={x} />
							))}
						</ul>
					)}
					{!ouvert && !passees.length && (
						<div class="panneau reserve">
							<h2>Avec un forfait payant</h2>
							<p>
								{" "}
								La musique et la vidéo s'ajoutent à un carton dont le forfait est payé. Le vôtre
								attend encore le sien.
							</p>
							<a class="bouton" href={`/evenements/${e.code}/forfait`}>
								Voir les forfaits
							</a>
						</div>
					)}
					{libres.length > 0 && (
						<form
							method="post"
							action={`/evenements/${e.code}/musique-video`}
							class={ouvert ? "creations" : "creations fermees"}
						>
							{passees.length > 0 && ouvert && <h2>À ajouter</h2>}
							{libres.map((g) => (
								<div class="creation">
									<div class="creation-tete">
										<Oeuvre e={e} genre={g} />
										<div>
											<h2>{GENRES[g].nom}</h2>
											<p>{ventes[g].texte}</p>
											<b>{prixVente(ventes[g])}</b>
										</div>
										{ouvert && (
											<label class="choisir">
												<input
													type="checkbox"
													name="genre[]"
													value={g}
													checked={pris(g)}
													data-prix={ventes[g].prix ?? ""}
													aria-label={GENRES[g].nom}
												/>
												<span>Choisir</span>
												<span>Choisie</span>
											</label>
										)}
									</div>
									{ouvert && (
										<div class="details">
											<Souhaits
												genre={g}
												avant={`${g}_`}
												id={`${g}_`}
												valeurs={{
													style: v[`${g}_style`] ?? "",
													souhaits: v[`${g}_souhaits`] ?? "",
												}}
												erreur={erreurs[`${g}_souhaits`]}
											/>
										</div>
									)}
								</div>
							))}
							{erreurs["genre"] && <p class="erreur-champ">{erreurs["genre"]}</p>}
							{ouvert && (
								<div class="panneau finir">
									<ChampWhatsapp
										valeur={v["telephone"] ?? telephone}
										erreur={erreurs["telephone"]}
										label="Numéro WhatsApp où la recevoir"
										aide="Hors du Cameroun, commencez par + et l'indicatif."
									/>
									<button class="bouton">Commander</button>
									<small>
										{libres.some((g) => ventes[g].prix === null)
											? "Quand le prix est sur demande, nous vous l'écrivons sur WhatsApp. Rien ne commence sans votre accord."
											: "Vous payez à l'étape suivante."}
									</small>
								</div>
							)}
						</form>
					)}
					{!libres.length && !passees.length && (
						<p class="vide">Rien à commander pour l'instant.</p>
					)}
				</div>
				{(ouvert || passees.length > 0) && <Aside e={e} d={d} enLigne={enLigne} />}
			</section>
		</Page>
	);
}
