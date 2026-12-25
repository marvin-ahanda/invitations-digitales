/** Le client découvre la version préparée pour lui. Pensé pour un téléphone : on regarde, puis on répond d'un geste. */
import type { Gere } from "../acces.ts";
import { fcfa } from "../forfaits.ts";
import { habiller, MAX_MOT } from "../versions.ts";
import type { Atelier, Contenu, Version } from "../versions.ts";
import { Carte } from "./carte.tsx";
import { s } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";
import { changements, Comparaison } from "./studio.tsx";

const Demande = ({
	choix,
	titre,
	aide,
	bouton,
}: {
	choix: string;
	titre: string;
	aide: string;
	bouton: string;
}) => (
	<details class="panneau">
		<summary>{titre}</summary>
		<form method="post" class="pile">
			<input type="hidden" name="choix" value={choix} />
			<Champ nom={`mot-${choix}`} name="mot" label="Que faut-il changer ?" aide={aide}>
				<textarea id={`mot-${choix}`} name="mot" rows={4} maxlength={MAX_MOT} required />
			</Champ>
			<button class="bouton second">{bouton}</button>
		</form>
	</details>
);

export function PageValidation({
	e,
	a,
	v,
	contenu,
	images,
	solde,
}: {
	e: Gere;
	a: Atelier;
	v: Version;
	contenu: Contenu;
	images: string;
	solde: number;
}) {
	const base = `/evenements/${e.code}/validation`,
		lignes = changements(a.publique, contenu),
		reste = Math.max(0, a.e.forfait.corrections - a.e.corrections),
		acceptee = v.statut === "acceptee";
	return (
		<Page titre={acceptee ? "Votre carton est validé" : "Votre invitation est prête"}>
			<section class="contenu validation">
				<div class="annonce">
					<p class="retour">
						<a href={`/evenements/${e.code}`}>{e.titre}</a>
					</p>
					<h1>{acceptee ? "Votre carton est validé" : "Votre invitation est prête !"}</h1>
					<p>
						{acceptee
							? e.publie
								? "Vos invités voient encore l'ancien. Publiez le nouveau quand vous voulez."
								: "Une dernière touche : mettez-le en place, puis partagez-le."
							: "Regardez chaque détail : les noms, la date, l'heure et le lieu. Rien ne change pour vos invités tant que vous n'avez pas accepté."}
					</p>
					{v.motif && <blockquote>{v.motif}</blockquote>}
				</div>
				<div class="regarder">
					<Carte e={habiller(e, contenu, images)} />
					<a class="bouton second" href={`${base}/apercu`} target="_blank">
						Voir comme un invité
					</a>
				</div>
				<div class="pile repondre">
					{acceptee ? (
						<form method="post">
							<button class="bouton" name="choix" value="publier">
								{e.publie ? "Publier ce carton" : "Mettre ce carton en place"}
							</button>
						</form>
					) : (
						<>
							<form method="post">
								<button class="bouton" name="choix" value="accepter">
									J'accepte ce carton
								</button>
							</form>
							{reste > 0 ? (
								<Demande
									choix="corriger"
									titre={`Demander une correction (${reste} restante${s(reste)})`}
									aide="Un autre cadrage, une couleur, une photo à changer…"
									bouton="Envoyer ma demande"
								/>
							) : (
								<small>Toutes les corrections de votre forfait sont utilisées.</small>
							)}
							<Demande
								choix="signaler"
								titre="Signaler une erreur"
								aide="Un nom mal écrit, une mauvaise date… Cela ne compte pas dans vos corrections."
								bouton="Signaler l'erreur"
							/>
						</>
					)}
					{solde > 0 && (
						<p class="message">
							Il reste {fcfa(solde)} à régler.{" "}
							<a href={`/evenements/${e.code}/forfait`}>Payer le solde</a>
						</p>
					)}
					{lignes.length > 0 && (
						<details>
							<summary>
								Ce qui change ({lignes.length} point{s(lignes.length)})
							</summary>
							<Comparaison lignes={lignes} />
						</details>
					)}
					<details>
						<summary>Revoir mon carton actuel</summary>
						<div class="actuel">
							<Carte e={e} />
						</div>
					</details>
				</div>
			</section>
		</Page>
	);
}
