/** Le livre d'or : sur le carton de l'invité, dans l'espace de l'organisateur, et le livre à imprimer. */
import { env } from "cloudflare:workers";
import { html } from "hono/html";
import type { Gere } from "../acces.ts";
import { fermeture, JOURS_OUVERTS, MAX_MOT, MAX_SIGNATURE, motsPermis, parler } from "../livre.tsx";
import type { Comptes, EtatLivre, LivreInvite, Mot, Venu, VueLivre } from "../livre.tsx";
import { dateLongue, format, titreComplet } from "../modele.ts";
import type { Evenement, Invite } from "../modele.ts";
import { Carte, styleTheme } from "./carte.tsx";
import { Pages, s } from "./gestion.tsx";
import { Champ, Html, Message, Page } from "./page.tsx";

/** Le jour d'un instant, dans le fuseau de l'événement. */
const jourDe = (t: number, fuseau: string) =>
	dateLongue(
		format("en-CA", {
			timeZone: fuseau,
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
		}).format(t),
	);

export function Livre({
	e,
	invite: i,
	l,
}: {
	e: Evenement;
	invite: Invite | null;
	l: LivreInvite;
}) {
	const mots = parler(e),
		v = l.valeurs ?? {},
		erreurs = l.erreurs ?? {},
		venu = !!i && (i.reponse === "oui" || i.arrives > 0),
		reste = i ? motsPermis(i) - l.siens.length : 0;
	return (
		<section id="livre" class="reponse livre">
			<h2>{mots.nom}</h2>
			<Message />
			{l.etat === "ouvert" && (
				<>
					{!i && (
						<p>
							Vous étiez parmi nous ? Rouvrez votre lien personnel, celui de votre réponse, pour
							laisser un mot.
						</p>
					)}
					{venu && reste > 0 && !l.siens.length && <p>{mots.invitation}</p>}
					{venu && l.siens.length > 0 && (
						<ul class="siens">
							{l.siens.map(([id, signature, texte]) => (
								<li>
									<blockquote>{texte}</blockquote>
									<p>{signature}</p>
									<form method="post" action={`/i/${e.code}/${i.jeton}/livre-d-or`}>
										<button name="retirer" value={id}>
											Retirer ce mot
										</button>
									</form>
								</li>
							))}
						</ul>
					)}
					{venu && reste > 0 && (
						<>
							{l.siens.length > 0 && (
								<p>
									{reste > 1
										? `${reste} autres personnes peuvent signer avec cette invitation.`
										: "Une autre personne peut signer avec cette invitation."}
								</p>
							)}
							<form method="post" action={`/i/${e.code}/${i.jeton}/livre-d-or#livre`}>
								<Champ nom="texte" label="Votre mot" erreur={erreurs["texte"]}>
									<textarea id="texte" name="texte" rows={5} maxlength={MAX_MOT} required>
										{v["texte"] ?? ""}
									</textarea>
								</Champ>
								<Champ
									nom="signature"
									label="Signé"
									value={v["signature"] ?? (l.siens.length ? "" : i.nom)}
									erreur={erreurs["signature"]}
									required
									maxlength={MAX_SIGNATURE}
								/>
								<button>{mots.bouton}</button>
								<small>{mots.lecture}</small>
							</form>
						</>
					)}
				</>
			)}
			{l.montres.length > 0 && (
				<ul class="montres">
					{l.montres.map(([signature, texte]) => (
						<li>
							<blockquote>{texte}</blockquote>
							<p>{signature}</p>
						</li>
					))}
				</ul>
			)}
		</section>
	);
}

/** Un mot reçu. En gabarit et non en JSX : une page en montre cinquante. */
const ligneMot = (e: Gere, m: Mot, vue: VueLivre) => {
	const bouton = (geste: string, nom: string, danger = false) =>
		html`<form method="post" action="/evenements/${e.code}/livre-d-or/${m.id}/${geste}">
			<input type="hidden" name="vue" value="${vue}" />
			<button class="lien${danger ? " danger" : ""}">${nom}</button>
		</form>`;
	return html`<li class="${m.montre && !m.masque ? "montre" : ""}">
		<blockquote>${m.texte}</blockquote>
		<p>
			<b>${m.signature}</b>
			<small
				>${[
					m.invite && m.invite !== m.signature ? `Invitation de ${m.invite}` : "",
					jourDe(m.cree_le, e.fuseau),
				]
					.filter(Boolean)
					.join(", ")}</small
			>
		</p>
		<div class="outils">
			${
				m.masque
					? [bouton("remettre", "Remettre dans le livre"), bouton("effacer", "Effacer", true)]
					: [
							m.montre
								? bouton("retirer", "Retirer du carton")
								: bouton("montrer", "Montrer sur le carton"),
							bouton("masquer", "Masquer"),
						]
			}
		</div>
	</li>`;
};
const ligneVenu = (e: Gere, i: Venu, ouvert: boolean) =>
	html`<li>
		<div>
			<b>${i.nom}</b>
			<small>${i.telephone}</small>
		</div>
		<span class="statut${i.ecrits ? " oui" : ""}"
			>${i.ecrits ? "A écrit" : i.merci_le ? "Remercié" : "À remercier"}</span
		>
		<div class="outils">
			${
				ouvert &&
				html`<form
					method="post"
					action="/evenements/${e.code}/livre-d-or/merci/${i.id}"
					target="_blank"
				>
					<button class="bouton petit whatsapp">${i.merci_le ? "Renvoyer" : "Remercier"}</button>
				</form>`
			}
		</div>
	</li>`;

export function PageLivre({
	e,
	etat,
	commence,
	mots,
	n,
	venus,
	vue,
	page,
	pages,
}: {
	e: Gere;
	etat: EtatLivre;
	/** L'heure de l'événement est passée. */
	commence: boolean;
	mots: Array<Mot>;
	n: Comptes;
	venus: Array<Venu>;
	vue: VueLivre;
	page: number;
	pages: number;
}) {
	const base = `/evenements/${e.code}/livre-d-or`,
		{ nom } = parler(e),
		ouvert = etat === "ouvert" && !!e.publie;
	const vues: Array<[VueLivre, string, number]> = [
		["", "Tous", n.recus],
		["montres", "Sur le carton", n.montres],
		["masques", "Masqués", n.masques],
	];
	return (
		<Page titre={nom} scripts={["gestion"]} tete={<link rel="stylesheet" href="/livre.css" />}>
			<section class="contenu pile page-livre">
				<p class="retour">
					<a href={`/evenements/${e.code}`}>{e.titre}</a>
				</p>
				<div class="ligne">
					<h1>{nom}</h1>
					{n.recus > 0 && (
						<a class="bouton" href={`${base}/imprimer`}>
							Voir et imprimer le livre
						</a>
					)}
				</div>
				<div class={ouvert ? "etat" : "etat brouillon"}>
					<p>
						{!e.publie
							? "Votre carton n'est pas en ligne : vos invités ne peuvent pas écrire."
							: etat === "avant"
								? commence
									? "Le livre s'ouvre demain matin à 8 h. Vous pouvez l'ouvrir dès maintenant."
									: "Le livre s'ouvre tout seul le lendemain de l'événement, à 8 h."
								: ouvert
									? `Ouvert : vos invités peuvent écrire jusqu'au ${jourDe(fermeture(e), e.fuseau)}.`
									: `Le livre est fermé aux nouveaux mots, après ${JOURS_OUVERTS} jours. Ceux que vous avez reçus restent ici.`}
					</p>
					{!!e.publie && etat === "avant" && commence && (
						<form method="post" action={`${base}/ouvrir`}>
							<button class="bouton petit">Ouvrir maintenant</button>
						</form>
					)}
				</div>

				{etat !== "clos" && (
					<div class="pile">
						<div class="ligne">
							<h2>Remercier vos invités</h2>
							{n.venus > 0 && (
								<p>
									{n.remercies} sur {n.venus} remercié{s(n.remercies)}
								</p>
							)}
						</div>
						<p>
							{ouvert
								? "WhatsApp s'ouvre avec votre remerciement et le lien personnel de l'invité. Vous le relisez, puis vous l'envoyez."
								: "Quand le livre sera ouvert, vous enverrez ici à chacun un remerciement et son lien pour écrire."}{" "}
							Y figurent ceux qui ont confirmé leur présence, ou dont l'entrée a été enregistrée.
						</p>
						{venus.length > 0 ? (
							<ul class="invites">{venus.map((i) => ligneVenu(e, i, ouvert))}</ul>
						) : (
							<p class="vide">Aucun invité n'a encore confirmé sa présence.</p>
						)}
						{n.venus > venus.length && (
							<p>
								Les {n.venus - venus.length} autres apparaissent à mesure que vous remerciez les
								premiers.
							</p>
						)}
					</div>
				)}

				<div class="pile" id="mots">
					<h2>Les mots reçus</h2>
					{n.recus + n.masques > 0 ? (
						<>
							<nav class="filtres" aria-label="Filtrer">
								{vues.map(([c, x, y]) => (
									<a
										href={`${base}${c ? `?vue=${c}` : ""}#mots`}
										aria-current={c === vue ? "page" : undefined}
									>
										{x} {y}
									</a>
								))}
							</nav>
							{mots.length > 0 ? (
								<ul class="mots">{mots.map((m) => ligneMot(e, m, vue))}</ul>
							) : (
								<p class="vide">
									{vue === "montres"
										? "Choisissez vos plus beaux mots : tous ceux qui ouvrent votre carton les liront."
										: "Aucun mot ici."}
								</p>
							)}
							<Pages page={page} pages={pages} vue={vue} />
						</>
					) : (
						<p class="vide">
							Les mots de vos invités arriveront ici. Vous seul les lisez, avec vos auxiliaires,
							tant que vous ne les montrez pas sur le carton.
						</p>
					)}
				</div>
			</section>
		</Page>
	);
}

/** Du papier clair, quelles que soient les couleurs du carton : il s'imprime sans vider l'encre. */
export const LivreImprime = ({
	e,
	mots,
	volume,
	volumes,
}: {
	e: Gere;
	mots: Array<Pick<Mot, "signature" | "texte">>;
	volume: number;
	volumes: number;
}) => {
	const { nom } = parler(e);
	return (
		<Html
			titre={`${nom}, ${titreComplet(e)}`}
			corps={{ class: "livre-imprime", style: styleTheme(e) }}
			tete={
				<>
					<meta name="robots" content="noindex" />
					<link rel="stylesheet" href="/livre.css" />
					<script src="/js/imprimer.js" type="module" />
				</>
			}
		>
			<nav class="barre">
				<a href={`/evenements/${e.code}/livre-d-or`}>Retour</a>
				<button type="button" data-imprimer>
					Imprimer ou enregistrer en PDF
				</button>
				{volumes > 1 && (
					<span>
						{volume > 1 && <a href={`?page=${volume - 1}`}>Volume précédent</a>} Volume {volume} sur{" "}
						{volumes} {volume < volumes && <a href={`?page=${volume + 1}`}>Volume suivant</a>}
					</span>
				)}
			</nav>
			<main>
				<header>
					<h1>{nom}</h1>
					<div class="photo">
						<Carte e={e} mini essai />
					</div>
					<p class="noms">{titreComplet(e)}</p>
					<p>
						{dateLongue(e.date)}
						<br />
						{e.lieu}
						{volumes > 1 && (
							<>
								<br />
								Volume {volume} sur {volumes}
							</>
						)}
					</p>
				</header>
				<div class="mots">
					{mots.map(
						(m) =>
							html`<article>
								<blockquote>${m.texte}</blockquote>
								<p>${m.signature}</p>
							</article>`,
					)}
				</div>
				<footer>{env.NOM_SITE}</footer>
			</main>
		</Html>
	);
};
