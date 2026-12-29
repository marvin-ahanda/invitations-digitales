// Montre le forfait qui correspond au nombre d'invités saisi. Le serveur refait le calcul avant d'enregistrer.
const champ = document.querySelector("[data-calcul]"),
	recaps = [...document.querySelectorAll(".recap")];
const montrer = () => {
	const n = Number(champ.value),
		valable = Number.isInteger(n) && n >= 1;
	let trouve = false;
	for (const r of recaps) {
		const bon =
			valable &&
			("devis" in r.dataset ? !trouve : n >= Number(r.dataset.min) && n <= Number(r.dataset.max));
		trouve ||= bon;
		r.hidden = !bon;
		const nombre = r.querySelector("[data-nombre]");
		if (bon && nombre) {
			nombre.textContent = String(n).replaceAll(/\B(?=(\d{3})+$)/g, "\u00A0");
		}
	}
};
if (champ && recaps.length) {
	champ.addEventListener("input", montrer);
	montrer();
}

// Un code collé, ou écrit puis quitté, s'applique tout seul. Le nouveau montant vient du serveur.
const promo = document.querySelector("#promo"),
	appliquer = promo?.nextElementSibling;
promo?.addEventListener("paste", () => {
	setTimeout(() => {
		if (promo.value.trim()) {
			promo.form.requestSubmit(appliquer);
		}
	});
});
promo?.addEventListener("change", () => {
	if (promo.value.trim()) {
		promo.form.requestSubmit(appliquer);
	}
});
