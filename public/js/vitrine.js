// Joue les ouvertures ailleurs que chez l'invité : sur l'accueil, dans le formulaire et à l'essai.
import { ouvrir } from "./ouverture.js";

export const attendre = (ms) =>
	new Promise((fin) => {
		setTimeout(fin, ms);
	});

let numero = 0;
/** Pose dans un cadre la copie d'une scène fermée, devant celle d'un carton. Ses repères SVG sont renommés pour rester uniques. */
export function monter(cadre, scene, carte) {
	const tableau = document.createElement("div");
	numero++;
	tableau.className = "tableau";
	tableau.style.cssText = scene.style.cssText;
	tableau.innerHTML =
		carte.outerHTML +
		scene.outerHTML.replaceAll(
			/( id="|#)(sigle|jour|feuille|gratte|nuage)\b[\w-]*/g,
			`$1$2-n${numero}`,
		);
	cadre.append(tableau);
	return { tableau, scene: tableau.lastElementChild, carte: tableau.firstElementChild };
}

/** Attend les images du carton, mais pas plus de deux secondes. */
export function decor(carte) {
	const images = [...carte.querySelectorAll("img")],
		adresses = [...carte.querySelectorAll("image")].map((x) => x.getAttribute("href")),
		fond = carte.style.backgroundImage.slice(5, -2); // url("…")
	if (fond) {
		adresses.push(fond);
	}
	for (const src of adresses) {
		images.push(Object.assign(new Image(), { src }));
	}
	return Promise.race([Promise.all(images.map((x) => x.decode().catch(() => {}))), attendre(2000)]);
}

/** Joue une ouverture dans son cadre, puis la referme. Un cadre qui joue déjà va au bout. */
export async function jouer(cadre, scene, carte) {
	if (cadre.querySelector(":scope > .tableau")) {
		return;
	}
	const copie = monter(cadre, scene, carte);
	await Promise.all([decor(copie.carte), attendre(250)]);
	await ouvrir(copie.scene, copie.carte);
	await attendre(1400);
	await copie.tableau.animate({ opacity: 0 }, { duration: 400, fill: "forwards" }).finished;
	copie.tableau.remove();
}
