// La galerie dans le formulaire du carton : chaque photo part dès qu'elle est choisie, et rejoint le carton à l'enregistrement.
import { envoyer, preparer } from "./photos.js";
import { installerPlaces } from "./places.js";

export function installerGalerie(form, visiteur) {
	const zone = form.querySelector("[data-galerie]");
	if (!zone) {
		return () => {};
	}
	const champ = zone.querySelector("[name=galerie]"),
		max = Number(zone.dataset.max);
	const { cadres, dire, numeroter } = installerPlaces(zone, { recevoir, ranger });
	const nombre = () => cadres().filter((x) => x.dataset.photo).length;

	/** Le formulaire garde l'ordre affiché. */
	function ranger() {
		champ.value = cadres()
			.map((x) => x.dataset.photo)
			.join();
		numeroter();
	}
	/** adresse : l'image à montrer. Sans elle, la place redevient libre. */
	function remplir(cadre, id, adresse) {
		cadre.replaceChildren(
			zone.querySelector(`[data-place=${adresse ? "pleine" : "libre"}]`).content.cloneNode(true),
		);
		cadre.dataset.photo = id;
		cadre.classList.toggle("pleine", !!adresse);
		if (adresse) {
			cadre.querySelector("a").href = cadre.querySelector("img").src = adresse;
		}
	}
	/** La première image à la place touchée, les suivantes aux places libres. */
	async function recevoir(cadre, fichiers) {
		const vers = [cadre, ...cadres().filter((x) => x !== cadre && !x.dataset.photo)];
		let place;
		zone.inert = true;
		zone.dataset.occupe = "";
		try {
			for (const [n, fichier] of fichiers.entries()) {
				place = vers[n];
				if (!place) {
					throw new Error("Quatre photos au maximum : les suivantes n'ont pas été ajoutées.");
				}
				place.classList.add("en-cours");
				dire(
					fichiers.length > 1
						? `Envoi de la photo ${n + 1} sur ${fichiers.length}…`
						: "Envoi de la photo…",
				);
				const champs = await preparer(fichier, { max }),
					id = visiteur
						? await visiteur.deposer("galerie", champs)
						: (await (await envoyer(zone.dataset.galerie, champs)).json()).id;
				remplir(place, id, URL.createObjectURL(champs.image));
				place.classList.remove("en-cours");
				ranger();
				void visiteur?.suivre();
			}
			const total = nombre();
			dire(
				total > 1
					? `${total} photos prêtes. Elles rejoignent le carton quand vous l'enregistrez.`
					: "Photo prête. Elle rejoint le carton quand vous l'enregistrez.",
			);
		} catch (error) {
			place?.classList.remove("en-cours");
			dire(error.message, true);
		} finally {
			for (const f of zone.querySelectorAll("[type=file]")) {
				f.value = "";
			}
			delete zone.dataset.occupe;
			zone.inert = false;
		}
	}
	zone.addEventListener("click", (ev) => {
		if (ev.target.closest("[data-enlever]")) {
			const cadre = ev.target.closest("li");
			remplir(cadre, "");
			ranger();
			dire(
				nombre() ? "Photo retirée." : "Photo retirée. Sans photo, le carton n'a pas de galerie.",
			);
			cadre.querySelector("input").focus();
		}
	});
	/** Remet en place les photos gardées par ce navigateur. */
	return (adresses) => {
		const ids = champ.value.split(",");
		for (const [n, cadre] of cadres().entries()) {
			if (adresses.has(ids[n])) {
				remplir(cadre, ids[n], adresses.get(ids[n]));
			}
		}
		ranger();
	};
}
