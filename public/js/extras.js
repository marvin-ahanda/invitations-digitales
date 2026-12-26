// Le prix sur la touche suit ce qui est choisi. Le serveur refait le compte avant d'enregistrer.
const form = document.querySelector("form.creations"),
	bouton = form?.querySelector(".finir .bouton"),
	cases = [...(form?.querySelectorAll("[data-prix]") ?? [])];
const montrer = () => {
	const prix = cases.flatMap((x) => (x.checked ? [Number(x.dataset.prix)] : [])),
		total = prix.reduce((a, b) => a + b, 0);
	for (const x of cases) {
		form.elements[`${x.value}_souhaits`].required = x.checked && x.value === "musique";
	}
	bouton.textContent =
		total && prix.every(Boolean)
			? `Commander : ${String(total).replaceAll(/\B(?=(\d{3})+$)/g, "\u00A0")}\u00A0FCFA`
			: "Commander";
};
if (bouton) {
	form.addEventListener("change", montrer);
	montrer();
}
