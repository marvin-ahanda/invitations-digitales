// Importe plusieurs images dans la bibliothèque, l'une après l'autre.
import { envoyer, preparer } from "./photos.js";

const zone = document.querySelector("[data-importer]");
if (zone) {
	const depot = zone.querySelector(".zone-depot"),
		champ = zone.querySelector("[type=file]"),
		etat = zone.querySelector("[role=status]"),
		max = Number(zone.dataset.max);

	async function importer(fichiers) {
		const refus = [];
		let faits = 0;
		zone.inert = true;
		depot.classList.add("en-cours");
		etat.classList.remove("erreur-champ");
		for (const [n, fichier] of fichiers.entries()) {
			etat.textContent = `Envoi de l'image ${n + 1} sur ${fichiers.length}…`;
			try {
				// Une couverture remplit l'écran : elle garde plus de détails qu'une photo de galerie.
				const champs = await preparer(fichier, { max, cote: 1920, poids: 700_000 });
				await envoyer(zone.dataset.importer, {
					...champs,
					dossier: zone.elements.namedItem("dossier").value,
					commande: zone.elements.namedItem("commande").value,
				});
				faits++;
			} catch (error) {
				refus.push(error.message);
			}
		}
		if (!refus.length) {
			location.reload();
			return;
		}
		zone.inert = false;
		depot.classList.remove("en-cours");
		champ.value = "";
		etat.classList.add("erreur-champ");
		etat.textContent = `${faits ? `${faits} sur ${fichiers.length} importées. ` : ""}${refus.join(" ")}`;
	}
	champ.addEventListener("change", () => champ.files.length && void importer([...champ.files]));
	for (const nom of ["dragenter", "dragover"]) {
		depot.addEventListener(nom, (ev) => {
			ev.preventDefault();
			depot.classList.add("visee");
		});
	}
	depot.addEventListener("dragleave", () => depot.classList.remove("visee"));
	depot.addEventListener("drop", (ev) => {
		ev.preventDefault();
		depot.classList.remove("visee");
		if (ev.dataTransfer.files.length) {
			void importer([...ev.dataTransfer.files]);
		}
	});
	zone.addEventListener("submit", (ev) => {
		ev.preventDefault();
		champ.click();
	});
}
