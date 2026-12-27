// L'auteur découvre son invitation. Sans compte, il la voit dix secondes, comptées par le serveur ; avec, autant qu'il veut.
// Dans les deux cas, « Partager sur WhatsApp » ouvre la fenêtre : la connexion, ou les forfaits.
import { effacer } from "./brouillon.js";

const fenetre = document.getElementById("arret"),
	visiteur = "visiteur" in fenetre.dataset;
let fini = "fini" in fenetre.dataset;

function montrer() {
	document.body.classList.add("voile");
	if (!fenetre.open) {
		fenetre.showModal();
		fenetre.scrollTop = 0;
	}
}
function finir() {
	fini = true;
	fenetre.dataset.fini = "";
	montrer();
}
document.querySelector("[data-partager]").addEventListener("click", montrer);
fenetre.querySelector(".fermer").addEventListener("click", () => fenetre.close());
fenetre.addEventListener("click", (ev) => {
	if (ev.target === fenetre && !fini) {
		fenetre.close(); // un toucher à côté de la fenêtre
	}
});
// Une fois le temps écoulé, elle ne se ferme plus : on se connecte, ou on retourne au formulaire.
fenetre.addEventListener("cancel", (ev) => {
	if (fini) {
		ev.preventDefault();
	}
});
fenetre.addEventListener("close", () => {
	if (fini) {
		montrer();
	} else {
		document.body.classList.remove("voile");
	}
});

async function ouverte() {
	const debut = Date.now();
	try {
		await fetch("/evenements/decouvrir/ouverte", { method: "POST" });
	} catch {
		// Réseau coupé : le temps passe quand même.
		await new Promise((ok) => {
			setTimeout(ok, 10_000 - (Date.now() - debut));
		});
	}
	finir();
}
if (!visiteur) {
	// Le carton est dans son compte : ce navigateur n'a plus à le garder.
	void effacer();
} else if (fini) {
	finir();
} else if (document.querySelector(".ouverture") && CSS.supports("width: 1cqw")) {
	document.addEventListener("carton-ouvert", ouverte, { once: true });
} else {
	void ouverte();
}
