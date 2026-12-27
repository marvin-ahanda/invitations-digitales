// Un carton commencé sans compte attend dans ce navigateur : on le dit à qui vient de se connecter.
import { lire } from "./brouillon.js";

const b = await lire();
if (b && !b.envoye) {
	document.getElementById("carton-en-attente")?.removeAttribute("hidden");
}
