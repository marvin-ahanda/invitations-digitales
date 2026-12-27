// L'invitation d'un visiteur : ce navigateur envoie les textes qu'il garde, reçoit le vrai carton, et y remet ses photos.
import { lire, sortir } from "./brouillon.js";

const etat = document.getElementById("etat-finir"),
	echec = document.getElementById("echec-finir");
async function montrer() {
	const b = await lire();
	if (!b) {
		location.replace("/evenements/nouveau");
		return;
	}
	echec.hidden = true;
	etat.className = "";
	etat.textContent = "Encore quelques secondes…";
	const r = await fetch("/evenements/decouvrir", {
		method: "POST",
		body: new URLSearchParams(b.champs),
	}).catch(() => null);
	if (r?.status === 422) {
		location.replace("/evenements/nouveau");
		return;
	}
	if (!r?.ok) {
		etat.className = "erreur-champ";
		etat.textContent =
			"La connexion a été coupée. Votre invitation est toujours gardée sur cet appareil.";
		echec.hidden = false;
		return;
	}
	let html = await r.text();
	for (const [id, x] of Object.entries(b.images)) {
		html = html.replaceAll(
			new RegExp(String.raw`[^"'(\s]+/${id}(\?mini)?`, "g"),
			URL.createObjectURL(sortir(x.image)),
		);
	}
	// Les photos n'existent que pour cette page : le carton doit s'y écrire, sans en ouvrir une autre.
	document.open();
	document.write(html);
	document.close();
}
echec.querySelector("button").addEventListener("click", montrer);
void montrer();
