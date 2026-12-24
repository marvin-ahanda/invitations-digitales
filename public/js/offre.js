// La fenêtre de paiement s'ouvre là où le client voudrait mettre sa photo : sur la silhouette du carton.
const offre = document.getElementById("offre");
document.addEventListener("click", (ev) => {
	const bouton = ev.target.closest("[data-offre]");
	if (bouton) {
		// Le modèle a pu changer depuis l'affichage de la page.
		const affiche = document.querySelector(".ma-photo[data-offre]"),
			cle = affiche?.dataset.offre ?? bouton.dataset.offre;
		offre.querySelector("source").srcset = `/modeles/${cle}.avif`;
		offre.querySelector(".apres img").src = `/modeles/${cle}.webp`;
		const carte = document.querySelector("#apercu .carte, .evenement .carte").cloneNode(true);
		carte.removeAttribute("data-image");
		offre.querySelector(".avant div").replaceChildren(carte);
		offre.showModal();
	} else if (ev.target === offre) {
		offre.close(); // un toucher à côté de la fenêtre
	}
});
offre?.addEventListener("submit", (ev) => {
	if (ev.target.method !== "dialog") {
		offre.close();
	}
});
