import "./image.js";

const enveloppe = document.getElementById("enveloppe");
if (enveloppe) {
	const bouton = document.getElementById("ouvrir"),
		suite = document.querySelector("main");
	document.body.style.overflow = "hidden";
	suite.inert = true;
	bouton.focus({ preventScroll: true });
	bouton.addEventListener(
		"click",
		() => {
			enveloppe.classList.add("ouverte");
			document.body.style.overflow = "";
			suite.inert = false;
			if (bouton.dataset.vu) {
				fetch(bouton.dataset.vu, { method: "POST", keepalive: true }).catch(() => {});
			}
			setTimeout(() => enveloppe.remove(), 1500);
		},
		{ once: true },
	);
}

const compte = document.getElementById("compte");
if (compte) {
	const battre = () => {
		const min = Math.floor((Number(compte.dataset.debut) - Date.now()) / 60_000);
		compte.hidden = min < 0;
		const v = { j: Math.floor(min / 1440), h: Math.floor(min / 60) % 24, m: min % 60 };
		for (const x of compte.querySelectorAll("[data-u]")) {
			x.textContent = v[x.dataset.u];
		}
	};
	battre();
	setInterval(battre, 10_000);
}
