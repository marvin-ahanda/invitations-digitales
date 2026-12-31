/** Avant le formulaire : le client dit ce qu'il fête, et tout le reste s'y accorde. */
import { TYPES } from "../modele.ts";
import { FETES } from "../fetes.ts";
import { FINIR } from "./compte.tsx";
import { ImageExemple } from "./exemple.tsx";
import { Page } from "./page.tsx";

/** Ce que l'on fête, en quelques mots. */
const AIDES: Record<string, string> = {
	mariage: "Civil, religieux, ou les deux",
	dot: "La cérémonie des deux familles",
	anniversaire: "Pour un enfant ou un adulte",
	bapteme: "Baptême, présentation à l'église",
	naissance: "Présenter bébé à vos proches",
	diplome: "Diplôme, soutenance, fin d'études",
	soiree: "Soirée, gala, concert",
	professionnel: "Conférence, inauguration, lancement",
	hommage: "Obsèques, veillée, messe, avec témoignages",
	autre: "Retraite, retrouvailles… vous le nommez",
};
/** Le carton d'exemple de chaque fête, le même que sur sa page (src/fetes.ts). */
const IMAGES = Object.fromEntries(Object.values(FETES).map((f) => [f.type, f.image]));
/** Où reprendre un carton commencé sans compte. */
export const REPRENDRE = "/evenements/nouveau?reprendre";

/** Un carton commencé attend encore dans ce navigateur (public/js/reprise.js). */
export const CartonEnAttente = ({ visiteur = false }: { visiteur?: boolean }) => (
	<p class="message" id="carton-en-attente" hidden>
		Un carton commencé sur cet appareil vous attend.{" "}
		<a href={visiteur ? REPRENDRE : FINIR}>{visiteur ? "Le continuer" : "Le terminer"}</a>
	</p>
);

export const ChoixFete = ({
	invites,
	visiteur,
}: {
	/** Le nombre d'invités du forfait choisi sur la page des tarifs. */
	invites: number | null;
	visiteur: boolean;
}) => (
	<Page titre="Quel événement préparez-vous ?" scripts={["reprise"]}>
		<section class="choix-fete">
			<h1>Quel événement préparez-vous&nbsp;?</h1>
			<p>Choisissez-le : les modèles, les textes et les réglages s'y accordent.</p>
			<CartonEnAttente visiteur={visiteur} />
			<ul>
				{Object.entries(TYPES).map(([type, t]) => (
					<li>
						<a href={`/evenements/nouveau?type=${type}${invites ? `&invites=${invites}` : ""}`}>
							<ImageExemple cle={IMAGES[type]} />
							<span>
								<b>{type === "autre" ? "Autre événement" : t.nom}</b>
								<small>{AIDES[type]}</small>
							</span>
						</a>
					</li>
				))}
			</ul>
		</section>
	</Page>
);
