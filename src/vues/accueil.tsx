import { useContext } from "hono/jsx";
import { exemple, TYPES } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { ContexteInfos } from "../rendu.tsx";
import { MODELES, THEMES } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { Page } from "./page.tsx";

const EXEMPLES: Array<Partial<Evenement>> = [
	{
		modele: "hibiscus-foret",
		surtitre: "Avec leurs parents",
		titre: "Inès & Karim",
		lieu: "Jardin des Hibiscus",
		heure: "16:00",
	},
	{
		modele: "wax-cobalt",
		surtitre: "Les familles Mballa et Diop",
		titre: "Aïcha & Samuel",
		phrase: TYPES["dot"].phrase,
		lieu: "Domaine des Manguiers",
		heure: "14:00",
	},
	{
		modele: "confettis-fete",
		titre: "Noah a 7 ans",
		phrase: "Gâteau, jeux et musique tout l'après-midi",
		lieu: "Chez Mamie Rose",
	},
	{
		modele: "nuit-crepuscule",
		surtitre: "L'association Étoiles",
		titre: "Le bal d'été",
		phrase: TYPES["soiree"].phrase,
		lieu: "Terrasse du Fleuve",
		heure: "20:30",
	},
	{
		modele: "palmes-aurore",
		titre: "Les 40 ans de Léa",
		phrase: "Tenue légère, bonne humeur obligatoire",
		lieu: "Plage des Cocotiers",
		heure: "17:00",
	},
	{
		modele: "classique-ivoire",
		surtitre: "Monsieur et Madame Ndiaye",
		titre: "Claire & David",
		lieu: "Hôtel du Parc",
		heure: "18:00",
	},
];

const RESUME =
	"Choisissez un carton, écrivez vos noms, envoyez-le sur WhatsApp. Chaque invité reçoit le sien et vous répond en un geste.";

export function Accueil({ origine }: { origine: string }) {
	const { utilisateur } = useContext(ContexteInfos);
	const cartes = EXEMPLES.map(exemple);
	const lien = utilisateur ? "/evenements/nouveau" : "/compte/inscription";
	return (
		<Page
			titre="Invitations digitales"
			classe="accueil"
			tete={
				<>
					<meta name="description" content={RESUME} />
					<meta property="og:title" content="Votre invitation, ouverte comme une vraie enveloppe" />
					<meta property="og:description" content={RESUME} />
					<meta property="og:image" content={`${origine}/partage.jpg`} />
					<meta property="og:type" content="website" />
				</>
			}
		>
			<section class="heros">
				<div>
					<h1>Votre invitation, ouverte comme une vraie enveloppe</h1>
					<p>{RESUME}</p>
					<a class="bouton" href={lien}>
						Créer mon carton
					</a>
				</div>
				<div class="eventail" aria-hidden="true">
					{[cartes[2], cartes[0], cartes[1]].map((e) => (
						<Carte e={e} mini />
					))}
				</div>
			</section>
			<section class="bande">
				<h2>
					{Object.keys(THEMES).length} décors, {MODELES.length} couleurs
				</h2>
				<p>Du mariage coutumier à l'anniversaire des enfants.</p>
				<div class="galerie">
					{cartes.map((e) => (
						<Carte e={e} mini />
					))}
				</div>
				<small>Noms et lieux d'exemple.</small>
			</section>
			<section class="bande suite">
				<h2>Du premier envoi à l'entrée de la salle</h2>
				<ol>
					<li>
						<h3>Composez</h3>
						<p>
							L'aperçu suit chaque mot. Ajoutez le programme, l'itinéraire et la tenue souhaitée,
							puis envoyez-nous sur WhatsApp les photos et vidéos qui serviront à créer votre
							carton.
						</p>
					</li>
					<li>
						<h3>Envoyez</h3>
						<p>
							Collez votre liste depuis Excel. Le message WhatsApp de chaque invité est déjà écrit,
							avec son lien personnel.
						</p>
					</li>
					<li>
						<h3>Suivez</h3>
						<p>Vous voyez qui a ouvert son carton, qui vient, et combien de personnes prévoir.</p>
					</li>
					<li>
						<h3>Accueillez</h3>
						<p>
							À l'entrée, scannez le QR code de l'invité : son nom, sa table et ses places
							s'affichent.
						</p>
					</li>
				</ol>
				<a class="bouton" href={lien}>
					Créer mon carton
				</a>
			</section>
		</Page>
	);
}
