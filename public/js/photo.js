// La photo de la première page. Le navigateur l'allège, le site détache la personne du fond, et le carton se compose autour
// d'elle : où est sa tête, quelle place reste à côté, quelles couleurs vont avec.
import { compresser, envoyer, preparer } from "./photos.js";
import { monter } from "./portrait.js";

/** quand est appelé à chaque changement, avec les couleurs de la photo quand une nouvelle vient d'arriver. */
/** visiteur : sans compte, la photo reste dans ce navigateur. Le serveur ne fait que la détourer. */
export function installerPhoto(form, quand, visiteur) {
	const zone = form.querySelector(".choix-photo");
	if (!zone) {
		// La première page est une image complète, importée par le Studio.
		return { nouvelle: false, posee: () => false, entiere: () => false, localiser: (html) => html };
	}
	const fichier = zone.querySelector("[type=file]"),
		etat = zone.querySelector(".etat-photo"),
		reglages = [...zone.querySelectorAll("[data-reglage]")],
		{ portrait_id: portrait, silhouette_id: silhouette, cadrage } = form.elements;
	/** Les images que ce navigateur vient d'envoyer : il n'a pas à les télécharger pour les montrer. */
	const locales = new Map();
	const photo = {
		nouvelle: false,
		posee: () => portrait.value !== "",
		/** Aucune personne n'a été détachée du fond : rien ne peut passer derrière elle. */
		entiere: () => portrait.value !== "" && silhouette.value === "",
		localiser(html) {
			for (const [id, adresse] of locales) {
				html = html.replaceAll(new RegExp(String.raw`[^"'(\s]+/${id}`, "g"), adresse);
			}
			return html;
		},
		/** Remet en place une photo gardée par ce navigateur. */
		reprendre(adresses, teintes) {
			for (const [id, adresse] of adresses) {
				locales.set(id, adresse);
			}
			if (photo.posee()) {
				photo.nouvelle = true;
				regler(JSON.parse(cadrage.value).d ?? [0, 0, 1]);
				montrerEtat();
				quand({ arrivee: true, teintes });
			}
		},
	};
	const dire = (texte, erreur = false) => {
		etat.textContent = texte;
		etat.classList.toggle("erreur-champ", erreur);
	};
	const montrerEtat = () => {
		zone.toggleAttribute("data-posee", photo.posee());
		zone.querySelector("[data-choisir]").textContent = photo.posee()
			? "Changer de photo"
			: "Choisir ma photo";
	};
	const regler = (d) => {
		for (const [n, r] of reglages.entries()) {
			r.value = d[n];
		}
		if (cadrage.value) {
			cadrage.value = JSON.stringify({ ...JSON.parse(cadrage.value), d });
		}
	};
	const garder = async (champs, image) => {
		let r, id;
		if (visiteur) {
			r = champs.silhouette ? null : await envoyer(zone.dataset.envoi, { image: champs.image });
			id = await visiteur.deposer(champs.silhouette ? "silhouette" : "portrait", champs);
		} else {
			r = await envoyer(zone.dataset.envoi, champs);
			id = r.headers.get("X-Fichier");
		}
		locales.set(id, URL.createObjectURL(image));
		return { r, id };
	};

	fichier.addEventListener("change", async () => {
		const [choisi] = fichier.files;
		if (!choisi || "occupe" in zone.dataset) {
			return;
		}
		zone.dataset.occupe = "";
		try {
			dire("Préparation de la photo…");
			const p = await preparer(choisi, { max: 30 });
			dire("Le site détache la personne du fond. Quelques secondes…");
			const { r, id } = await garder(p, p.image),
				decoupe = r.status === 200 ? await createImageBitmap(await r.blob()) : null,
				m = monter(await createImageBitmap(p.image), decoupe);
			let contour = "";
			if (m.silhouette) {
				const image = await compresser(m.silhouette, 0.8);
				contour = (await garder({ image, nom: "Silhouette", silhouette: "1" }, image)).id;
			}
			portrait.value = id;
			silhouette.value = contour;
			cadrage.value = JSON.stringify(m.cadrage);
			regler([0, 0, 1]);
			photo.nouvelle = true;
			dire(
				contour
					? "Votre photo est en place."
					: "La personne n'a pas pu être détachée du fond : votre photo s'affiche entière.",
			);
			montrerEtat();
			quand({ arrivee: true, teintes: m.teintes });
		} catch (error) {
			dire(error.message, true);
		} finally {
			delete zone.dataset.occupe;
			fichier.value = "";
		}
	});
	// Avant l'écouteur du formulaire, qui redessine l'aperçu.
	zone.addEventListener("input", ({ target }) => {
		if (target.matches("[data-reglage]")) {
			regler(reglages.map((r) => Number(r.value)));
		}
	});
	zone.querySelector("[data-recentrer]").addEventListener("click", () => {
		regler([0, 0, 1]);
		quand({});
	});
	zone.querySelector("[data-retirer-photo]").addEventListener("click", () => {
		portrait.value = silhouette.value = cadrage.value = "";
		photo.nouvelle = false;
		dire("");
		montrerEtat();
		quand({ retiree: true });
	});
	return photo;
}
