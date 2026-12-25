import { ouvrir } from "./ouverture.js";

const scene = document.querySelector(".ouverture");
if (scene && CSS.supports("width: 1cqw")) {
	const page = document.querySelector("main");
	document.body.style.overflow = "hidden";
	page.inert = true;
	scene.querySelector("button").focus({ preventScroll: true });
	const carte = page.querySelector(".carte");
	const jouer = async () => {
		const premiere = !scene.classList.contains("ouverte");
		scrollTo(0, 0);
		if (premiere && scene.dataset.vu) {
			fetch(scene.dataset.vu, { method: "POST", keepalive: true }).catch(() => {});
		}
		await ouvrir(scene, carte);
		if (premiere) {
			document.body.style.overflow = "";
			page.inert = false;
			page.tabIndex = -1;
			page.focus({ preventScroll: true });
		}
	};
	scene.addEventListener("click", jouer);
	if (scene.dataset.cle === "grattage") {
		void import("./grattage.js").then(({ gratter }) => gratter(scene, carte, jouer));
	}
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

// Le dessin de l'image n'est chargé que pour qui la garde.
const garder = document.querySelector("[data-telecharger]");
garder?.addEventListener("click", async () => (await import("./image.js")).telecharger(garder));
