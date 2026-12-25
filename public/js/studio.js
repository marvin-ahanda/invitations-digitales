// Studio : essaie une couverture importée à côté de l'actuelle, avant de l'enregistrer dans le brouillon.
import { envoyer, preparer } from "./photos.js";

for (const zone of document.querySelectorAll("[data-couverture]")) {
	const champ = zone.querySelector("[type=file]"),
		essai = zone.querySelector(".essai"),
		image = essai.querySelector("figure:last-of-type img"),
		etat = zone.querySelector("[role=status]");
	let champs = null;
	const dire = (texte, erreur = false) => {
		etat.textContent = texte;
		etat.classList.toggle("erreur-champ", erreur);
	};
	const fermer = () => {
		essai.hidden = true;
		champs = null;
		champ.value = "";
		if (image.src) {
			URL.revokeObjectURL(image.src);
			image.removeAttribute("src");
		}
	};
	champ.addEventListener("change", async () => {
		const [fichier] = champ.files;
		if (!fichier) {
			return;
		}
		dire("Préparation de l'image…");
		try {
			champs = await preparer(fichier, {
				max: Number(zone.dataset.max),
				cote: 1920,
				poids: 700_000,
			});
			image.src = URL.createObjectURL(champs.image);
			essai.hidden = false;
			dire("");
			essai.scrollIntoView({ block: "nearest", behavior: "smooth" });
		} catch (error) {
			fermer();
			dire(error.message, true);
		}
	});
	zone.querySelector("[data-annuler]").addEventListener("click", () => {
		fermer();
		dire("Rien n'a changé.");
	});
	zone.querySelector("[data-garder]").addEventListener("click", async () => {
		essai.inert = true;
		dire("Envoi de la couverture…");
		try {
			await envoyer(zone.dataset.couverture, champs);
			location.reload();
		} catch (error) {
			essai.inert = false;
			dire(error.message, true);
		}
	});
}
