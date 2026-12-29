/** « Serez-vous des nôtres ? » : la dernière rubrique de tous les cartons. */
import { raw } from "hono/html";
import { encode } from "uqr";
import { dateLongue, INVITES_LIBRES } from "../modele.ts";
import type { Evenement, Invite } from "../modele.ts";
import { peut } from "../forfaits.ts";
import type { Erreurs } from "../saisie.ts";
import { Champ, Message } from "./page.tsx";

/** Masque imposé : départager les huit prend sept fois plus de calcul, et tous se lisent. Une bande par suite de cases noires. */
export function qrCode(contenu: string): string {
	const { data, size } = encode(contenu, { ecc: "M", border: 2, maskPattern: 0 });
	let trace = "";
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const debutBande = x;
			while (data[y][x]) {
				x++;
			}
			if (x > debutBande) {
				trace += `M${debutBande} ${y}h${x - debutBande}v1H${debutBande}z`;
			}
		}
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${size}v${size}H0z"/><path d="${trace}"/></svg>`;
}

/** Ce qu'un invité peut annoncer : les places de son carton, ou dix personnes s'il s'est inscrit par le lien commun. */
export const placesPermises = (i: Pick<Invite, "places" | "libre"> | null) =>
	!i || i.libre ? Math.max(INVITES_LIBRES, i?.places ?? 0) : i.places;

const personnes = (n: number) => `${n} personne${n > 1 ? "s" : ""}`;

/** La confirmation d'un invité, avec son code d'entrée quand le forfait en donne un. */
const Passe = ({ e, i, origine }: { e: Evenement; i: Invite; origine: string }) => {
	const code = peut(e, "qr_invites");
	return (
		<div class="passe">
			{code && <div class="qr">{raw(qrCode(`${origine}/entree/${e.code}/${i.jeton}`))}</div>}
			<p>
				<span class="fort">{i.nom}</span>
				<br />
				{personnes(i.presents)}
				{!!e.tables_visibles && i.numero_table && <>, {i.numero_table}</>}
			</p>
			<p>{code ? "Montrez ce code à l'entrée." : "Votre présence est confirmée."}</p>
		</div>
	);
};

export function Reponse({
	e,
	invite: i,
	origine,
	titre,
	sobre,
	hommage,
	ouvert,
	annonce,
	essai,
	erreurs,
	valeurs,
}: {
	e: Evenement;
	invite: Invite | null;
	origine: string;
	titre: string;
	sobre: boolean;
	hommage: boolean;
	ouvert: boolean;
	/** Le message de confirmation se lit ici, et non dans le livre d'or. */
	annonce: boolean;
	/** Un exemple ou un aperçu : on peut toucher, rien ne part, et ce texte le dit. */
	essai: string;
	erreurs: Erreurs;
	valeurs: Record<string, string>;
}) {
	const repondu = !!i && i.reponse !== "attente",
		choix = valeurs["reponse"] ?? (repondu ? i.reponse : ""),
		places = placesPermises(i),
		presents = Number(valeurs["presents"] ?? (i?.presents || (i?.libre ? 1 : i?.places) || 1));
	const formulaire = (
		<form
			method={essai ? "get" : "post"}
			action={essai ? "#reponse" : `/i/${e.code}${i ? `/${i.jeton}` : ""}`}
			data-essai={essai || undefined}
		>
			<div class="choix">
				<label>
					<input type="radio" name="reponse" value="oui" required checked={choix === "oui"} />
					<span>{sobre ? "Oui, je viendrai" : "Oui, avec joie"}</span>
				</label>
				<label>
					<input type="radio" name="reponse" value="non" checked={choix === "non"} />
					<span>{sobre ? "Non, je ne pourrai pas" : "Non, hélas"}</span>
				</label>
			</div>
			{erreurs["reponse"] && <p class="erreur-champ">{erreurs["reponse"]}</p>}
			<div class="combien">
				{places > 12 ? (
					<Champ nom="presents" label="Combien serez-vous ?" erreur={erreurs["presents"]}>
						<select id="presents" name="presents">
							{Array.from({ length: places }, (_, n) => (
								<option value={n + 1} selected={n + 1 === presents}>
									{n + 1}
								</option>
							))}
						</select>
					</Champ>
				) : places > 1 ? (
					<fieldset>
						<legend>Combien serez-vous ?</legend>
						<div class="nombres">
							{Array.from({ length: places }, (_, n) => (
								<label>
									<input type="radio" name="presents" value={n + 1} checked={n + 1 === presents} />
									<span>{n + 1}</span>
								</label>
							))}
						</div>
						{erreurs["presents"] && <p class="erreur-champ">{erreurs["presents"]}</p>}
					</fieldset>
				) : (
					<p>Ce carton est valable pour une personne.</p>
				)}
			</div>
			{!i && (
				<>
					<Champ
						nom="nom"
						label="Votre nom"
						value={valeurs["nom"]}
						erreur={erreurs["nom"]}
						required
						maxlength={100}
						autocomplete="name"
					/>
					<Champ
						nom="telephone"
						label="Votre téléphone (facultatif)"
						type="tel"
						value={valeurs["telephone"]}
						erreur={erreurs["telephone"]}
						maxlength={30}
						autocomplete="tel"
					/>
				</>
			)}
			<Champ
				nom="message"
				label={`Laissez un message ${hommage ? "à la famille" : sobre ? "aux organisateurs" : "aux hôtes"} (facultatif)`}
				erreur={erreurs["message"]}
			>
				<textarea id="message" name="message" rows={3} maxlength={500}>
					{valeurs["message"] ?? i?.message ?? ""}
				</textarea>
			</Champ>
			<button>Envoyer ma réponse</button>
		</form>
	);
	return (
		<section id="reponse" class="reponse" data-rubrique="reponse">
			<h2>{titre}</h2>
			{annonce && <Message />}
			{i?.reponse === "oui" && <Passe e={e} i={i} origine={origine} />}
			{i?.reponse === "non" && <p>Vous avez répondu que vous ne pourrez pas venir.</p>}
			{ouvert ? (
				<>
					{e.limite_reponse && !repondu && (
						<p>Merci de répondre avant le {dateLongue(e.limite_reponse)}.</p>
					)}
					{repondu ? (
						<details open={Object.keys(erreurs).length > 0}>
							<summary>Modifier ma réponse</summary>
							{formulaire}
						</details>
					) : (
						formulaire
					)}
				</>
			) : (
				!repondu && <p>Les réponses sont closes{e.contact && <>. Contact : {e.contact}</>}.</p>
			)}
		</section>
	);
}
