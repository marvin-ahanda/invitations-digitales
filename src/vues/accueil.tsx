import { useContext } from "hono/jsx";
import { exemple, TYPES } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { lireOuverture, Ouverture } from "../ouvertures/index.tsx";
import { ContexteInfos } from "../rendu.tsx";
import { MODELES, THEMES } from "../themes.ts";
import { Carte } from "./carte.tsx";
import { Page } from "./page.tsx";

/** Un carton d'exemple par ouverture, chacun dans un autre décor. */
const EXEMPLES: Array<Partial<Evenement>> = [
	{
		ouverture: "enveloppe",
		modele: "hibiscus-foret",
		surtitre: "Avec leurs parents",
		titre: "Inès & Karim",
		lieu: "Jardin des Hibiscus",
		heure: "16:00",
	},
	{
		ouverture: "porte",
		modele: "classique-ivoire",
		surtitre: "Monsieur et Madame Ndiaye",
		titre: "Claire & David",
		lieu: "Hôtel du Parc",
		heure: "18:00",
	},
	{
		ouverture: "rideau",
		modele: "nuit-crepuscule",
		type: "soiree",
		surtitre: "L'association Étoiles",
		titre: "Le bal d'été",
		phrase: TYPES["soiree"].phrase,
		lieu: "Terrasse du Fleuve",
		heure: "20:30",
	},
	{
		ouverture: "cadeau",
		modele: "confettis-fete",
		type: "anniversaire",
		titre: "Noah a 7 ans",
		phrase: "Gâteau, jeux et musique tout l'après-midi",
		lieu: "Chez Mamie Rose",
	},
	{
		ouverture: "parchemin",
		modele: "wax-cobalt",
		type: "dot",
		surtitre: "Les familles Mballa et Diop",
		titre: "Aïcha & Samuel",
		phrase: TYPES["dot"].phrase,
		lieu: "Domaine des Manguiers",
		heure: "14:00",
	},
	{
		ouverture: "livre",
		modele: "nuit-lagune",
		type: "diplome",
		titre: "Awa est diplômée",
		phrase: "Venez fêter avec nous la fin de ses études",
		lieu: "Salle des Palmiers",
		heure: "19:00",
	},
	{
		ouverture: "ecrin",
		modele: "nuit-minuit",
		surtitre: "Avec leurs familles",
		titre: "Léa & Moussa",
		lieu: "Villa Baobab",
		heure: "17:00",
	},
	{
		ouverture: "grattage",
		modele: "confettis-bonbon",
		type: "naissance",
		titre: "C'est une fille !",
		phrase: TYPES["naissance"].phrase,
		lieu: "Chez Rose et Paul",
	},
	{
		ouverture: "ballons",
		modele: "palmes-aurore",
		type: "anniversaire",
		titre: "Les 40 ans de Sarah",
		phrase: "Thème tropical, bonne humeur obligatoire",
		lieu: "Plage des Cocotiers",
		heure: "17:00",
	},
	{
		ouverture: "petales",
		modele: "hibiscus-rose",
		type: "bapteme",
		titre: "Baptême de Maya",
		phrase: TYPES["bapteme"].phrase,
		lieu: "Chapelle Sainte-Anne",
		heure: "10:00",
	},
];
const TITRE = "Une invitation qu'on a envie d'ouvrir";
const RESUME =
	"Choisissez un décor et une ouverture, écrivez vos noms, envoyez sur WhatsApp. Chaque invité reçoit son carton et vous répond en un geste.";

export function Accueil({ origine }: { origine: string }) {
	const { utilisateur } = useContext(ContexteInfos);
	const cartes = EXEMPLES.map(exemple);
	const parTheme = Object.keys(THEMES).map((t) => cartes.find((e) => e.modele.startsWith(t))!);
	const lien = utilisateur ? "/evenements/nouveau" : "/compte/inscription";
	return (
		<Page
			titre="Invitations digitales"
			classe="accueil"
			scripts={["accueil"]}
			tete={
				<>
					<meta name="description" content={RESUME} />
					<meta property="og:title" content={TITRE} />
					<meta property="og:description" content={RESUME} />
					<meta property="og:image" content={`${origine}/partage.jpg`} />
					<meta property="og:type" content="website" />
					<link rel="stylesheet" href="/ouvertures.css" />
				</>
			}
		>
			<section class="heros">
				<div>
					<h1>{TITRE}</h1>
					<p>{RESUME}</p>
					<a class="bouton" href={lien}>
						Créer mon carton
					</a>
				</div>
				<div class="eventail">
					<Carte e={cartes[3]} mini />
					<Carte e={cartes[4]} mini />
					<div class="vedette">
						<Carte e={cartes[0]} mini />
					</div>
				</div>
			</section>
			<section class="bande">
				<h2>Dix façons de l'ouvrir</h2>
				<p>Vos invités touchent l'écran et le carton apparaît. Touchez pour essayer.</p>
				<ul class="vitrines">
					{cartes.map((e) => (
						<li>
							<div class="vitrine">
								<Ouverture e={e} invite={null} marque={`-${e.ouverture}`} mini />
								<template>
									<Carte e={e} mini />
								</template>
							</div>
							<p>{lireOuverture(e.ouverture).nom}</p>
						</li>
					))}
				</ul>
			</section>
			<section class="bande claire">
				<h2>
					{Object.keys(THEMES).length} décors, {MODELES.length} couleurs
				</h2>
				<p>Du mariage coutumier à l'anniversaire des enfants.</p>
				<div class="galerie">
					{parTheme.map((e) => (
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
							L'aperçu suit chaque mot. Ajoutez le programme, l'itinéraire et le thème de la fête,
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
