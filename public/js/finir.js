// Après la connexion : envoie les photos gardées par ce navigateur, puis le formulaire. Le serveur crée le carton et le montre.
import { garder, lire, sortir } from "./brouillon.js";
import { envoyer } from "./photos.js";

const etat = document.getElementById("etat-finir"),
	progres = document.getElementById("progres-finir"),
	echec = document.getElementById("echec-finir");

async function deposer({ genre, nom, image, mini }) {
	const champs = { image: sortir(image), nom };
	if (mini) {
		champs.mini = sortir(mini);
	}
	if (genre === "galerie") {
		return (await (await envoyer("/evenements/galerie", champs)).json()).id;
	}
	champs[genre === "silhouette" ? "silhouette" : "detouree"] = "1";
	return (await envoyer("/evenements/portrait", champs)).headers.get("X-Fichier");
}

async function finir() {
	const b = await lire();
	if (!b) {
		location.replace("/evenements/nouveau");
		return;
	}
	echec.hidden = true;
	etat.className = "";
	etat.textContent = "Encore quelques secondes…";
	try {
		const images = Object.entries(b.images),
			ids = new Map();
		progres.max = images.length + 1;
		for (const [n, [id, image]] of images.entries()) {
			progres.value = n + 0.5;
			ids.set(id, await deposer(image));
		}
		progres.value = images.length + 0.7;
		const form = Object.assign(document.createElement("form"), {
			method: "post",
			action: "/evenements/nouveau",
			hidden: true,
		});
		for (const [name, valeur] of b.champs) {
			const lie = ["portrait_id", "silhouette_id", "galerie"].includes(name);
			form.append(
				Object.assign(document.createElement("textarea"), {
					name,
					value: lie
						? valeur
								.split(",")
								.map((x) => ids.get(x) ?? "")
								.join()
						: valeur,
				}),
			);
		}
		await garder({ ...b, envoye: true });
		document.body.append(form);
		form.submit();
	} catch (error) {
		console.error(error);
		etat.className = "erreur-champ";
		etat.textContent = `${error.message} Votre carton est toujours gardé sur cet appareil.`;
		echec.hidden = false;
	}
}
echec.querySelector("button").addEventListener("click", finir);
void finir();
