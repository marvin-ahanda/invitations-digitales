/** Les ouvertures : ce que l'invité touche pour découvrir son carton. Chacune a son dessin (.tsx) et son style (.css). */
import { raw } from "hono/html";
import type { FC } from "hono/jsx";
import { ton } from "../modele.ts";
import type { Evenement, Invite } from "../modele.ts";
import { allure } from "../style.ts";
import { imageFond } from "../themes.ts";
import type { Allure } from "../themes.ts";
import commun from "./commun.css?inline";
import { couleursScene } from "./couleurs.ts";
import { Ballons } from "./ballons.tsx";
import ballons from "./ballons.css?inline";
import { Cadeau } from "./cadeau.tsx";
import cadeau from "./cadeau.css?inline";
import { Ecrin } from "./ecrin.tsx";
import ecrin from "./ecrin.css?inline";
import { Enveloppe } from "./enveloppe.tsx";
import enveloppe from "./enveloppe.css?inline";
import { Grattage } from "./grattage.tsx";
import grattage from "./grattage.css?inline";
import { Livre } from "./livre.tsx";
import livre from "./livre.css?inline";
import { Nuages } from "./nuages.tsx";
import nuages from "./nuages.css?inline";
import { Parchemin } from "./parchemin.tsx";
import parchemin from "./parchemin.css?inline";
import { Petales } from "./petales.tsx";
import petales from "./petales.css?inline";
import { Porte } from "./porte.tsx";
import porte from "./porte.css?inline";
import { Rideau } from "./rideau.tsx";
import rideau from "./rideau.css?inline";
import { Sigle } from "./sigle.tsx";
import vitrine from "./vitrine.css?inline";

interface Definition {
	nom: string;
	consigne: string;
	Dessin: FC;
	style: string;
	/** Vrai si le texte est posé sur la matière et non sur le fond du décor. */
	surVelours?: boolean;
	/** Ce qui jaillit : forme, nombre, moment en ms, et point de départ en % de la scène. */
	eclats?: [
		forme: "confettis" | "paillettes" | "petales" | "copeaux",
		nombre: number,
		quand: number,
		x: number,
		y: number,
	];
}
const OUVERTURES: Record<string, Definition> = {
	enveloppe: {
		nom: "Enveloppe",
		consigne: "Touchez pour ouvrir",
		Dessin: Enveloppe,
		style: enveloppe,
		eclats: ["paillettes", 22, 700, 50, 40],
	},
	porte: {
		nom: "Double porte",
		consigne: "Touchez pour entrer",
		Dessin: Porte,
		style: porte,
		surVelours: true,
	},
	rideau: {
		nom: "Rideau de scène",
		consigne: "Touchez pour lever le rideau",
		Dessin: Rideau,
		style: rideau,
		surVelours: true,
	},
	cadeau: {
		nom: "Cadeau à ruban",
		consigne: "Touchez pour déballer",
		Dessin: Cadeau,
		style: cadeau,
		eclats: ["confettis", 46, 620, 50, 40],
	},
	parchemin: {
		nom: "Parchemin",
		consigne: "Touchez pour dérouler",
		Dessin: Parchemin,
		style: parchemin,
	},
	livre: { nom: "Livre", consigne: "Touchez pour ouvrir le livre", Dessin: Livre, style: livre },
	ecrin: {
		nom: "Écrin à bijou",
		consigne: "Touchez pour ouvrir l'écrin",
		Dessin: Ecrin,
		style: ecrin,
		eclats: ["paillettes", 30, 1050, 50, 38],
	},
	grattage: {
		nom: "Carte à gratter",
		consigne: "Grattez pour découvrir",
		Dessin: Grattage,
		style: grattage,
		eclats: ["copeaux", 34, 700, 50, 44],
	},
	ballons: {
		nom: "Ballons",
		consigne: "Touchez pour les libérer",
		Dessin: Ballons,
		style: ballons,
		eclats: ["confettis", 40, 900, 50, 45],
	},
	petales: {
		nom: "Pétales de fleurs",
		consigne: "Touchez pour la faire éclore",
		Dessin: Petales,
		style: petales,
		eclats: ["petales", 34, 1000, 50, 40],
	},
	nuages: {
		nom: "Nuages",
		consigne: "Touchez pour écarter les nuages",
		Dessin: Nuages,
		style: nuages,
		eclats: ["paillettes", 30, 800, 50, 36],
	},
};
export const CLES = Object.keys(OUVERTURES);
export const lireOuverture = (cle: string) => OUVERTURES[cle] ?? OUVERTURES["enveloppe"];

/** Une page d'invité n'emporte que le style de son ouverture. */
export const styleOuverture = (cle: string) => commun + lireOuverture(cle).style;
/** L'accueil et le formulaire les montrent toutes, en petit. */
export const STYLES =
	commun +
	Object.values(OUVERTURES)
		.map((o) => o.style)
		.join("") +
	vitrine;

// Dessinées une fois pour toutes : elles ne coûtent presque aucun calcul par visite.
const DESSINS = new Map(
	Object.entries(OUVERTURES).map(([cle, { Dessin }]) => [
		cle,
		(
			<div class="plateau" aria-hidden="true">
				<span class="fond" />
				<Dessin />
			</div>
		).toString(),
	]),
);
/** Les repères SVG d'un dessin sont uniques dans la page : chaque scène y ajoute sa marque. */
const dessin = (cle: string, marque: string) =>
	raw(
		DESSINS.get(cle)!.replaceAll(/( id="|#)(sigle|jour|feuille|gratte|nuage)\b/g, `$1$2${marque}`),
	);

/** Corps du nom de l'invité, en em de la scène : le mot le plus long tient, et l'ensemble reste sur trois lignes. */
function tailleNom(nom: string, t: Allure): number {
	const mot = Math.max(...nom.split(/\s+/).map((m) => m.length));
	const tient = Math.min(0.5, 8 / mot, 21 / nom.length) / t.chasse;
	return Math.round(tient * 100) / 100;
}

/** Les fêtes où l'écrin contient une bague. */
const UNIONS = new Set(["mariage", "dot"]);

/** La scène, telle que l'invité la trouve. Les pages qui en montrent plusieurs donnent à chacune sa marque. */
export function Ouverture({
	e,
	invite: i,
	marque = "",
	mini,
}: {
	e: Evenement;
	invite: Pick<Invite, "nom" | "jeton"> | null;
	marque?: string;
	mini?: boolean;
}) {
	const cle = e.ouverture in OUVERTURES ? e.ouverture : "enveloppe",
		{ consigne, eclats, surVelours } = OUVERTURES[cle],
		{ theme } = allure(e);
	const nom = i ? i.nom : "Une invitation pour vous";
	const classes = ["ouverture", `o-${cle}`];
	if (surVelours) {
		classes.push("sur-velours");
	}
	if (UNIONS.has(ton(e))) {
		classes.push("union");
	}
	if (ton(e) === "hommage") {
		classes.push("sobre"); // rien ne jaillit
	}
	return (
		<div
			class={classes.join(" ")}
			data-cle={cle}
			style={`${couleursScene(e)};--decor:url(${imageFond(e.modele, mini)});--nom:${tailleNom(nom, theme)}em`}
			data-eclats={eclats?.join(" ")}
			data-vu={i?.jeton ? `/i/${e.code}/${i.jeton}/vu` : undefined}
		>
			<Sigle e={e} theme={theme} marque={marque} />
			{dessin(cle, marque)}
			<button type="button" class="toucher">
				{i && <small>Une invitation pour</small>}
				<strong>
					<span>{nom}</span>
				</strong>
				<span class="consigne">{consigne}</span>
			</button>
		</div>
	);
}
