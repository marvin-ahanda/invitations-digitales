// Les quatre places d'une galerie : ajouter, remplacer, glisser pour changer l'ordre.
import { envoyer, preparer } from "./photos.js";
import { installerPlaces } from "./places.js";

for (const zone of document.querySelectorAll("[data-cadres]")) {
	const base = zone.dataset.cadres,
		max = Number(zone.dataset.max);
	const { cadres, dire, numeroter } = installerPlaces(zone, { recevoir, ranger });

	/** Envoie chaque image choisie, la première à la place touchée, les suivantes aux places libres. */
	async function recevoir(cadre, fichiers) {
		const libres = cadres().filter((x) => x !== cadre && !x.dataset.photo),
			vers = [cadre, ...libres];
		let faits = 0;
		zone.inert = true;
		try {
			for (const fichier of fichiers) {
				const place = vers[faits];
				if (!place) {
					throw new Error("Quatre photos au maximum : les suivantes n'ont pas été ajoutées.");
				}
				place.classList.add("en-cours");
				dire(
					fichiers.length > 1
						? `Envoi de la photo ${faits + 1} sur ${fichiers.length}…`
						: "Envoi de la photo…",
				);
				const champs = await preparer(fichier, { max });
				await envoyer(`${base}/photos`, {
					...champs,
					position: String(cadres().indexOf(place) + 1),
				});
				faits++;
			}
			location.reload();
		} catch (error) {
			for (const x of cadres()) {
				x.classList.remove("en-cours");
			}
			zone.inert = false;
			dire(error.message, true);
			if (faits) {
				// Les premières sont enregistrées : on les montre, après avoir laissé lire l'erreur.
				setTimeout(() => location.reload(), 4000);
			}
		}
	}

	/** Enregistre l'ordre affiché. Refusé, la page revient à ce que la base contient. */
	async function ranger() {
		dire("Enregistrement de l'ordre…");
		try {
			await envoyer(`${base}/ordre`, {
				ordre: cadres()
					.map((x) => x.dataset.photo)
					.join(),
			});
			dire("Ordre enregistré.");
			numeroter();
		} catch (error) {
			dire(error.message, true);
			setTimeout(() => location.reload(), 3000);
		}
	}
}
