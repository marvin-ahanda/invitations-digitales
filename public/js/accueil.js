// L'accueil : les exemples de cartons s'ouvrent tour à tour.
import "./film.js";
import "./menu.js";
import { ouvrir } from "./ouverture.js";
import { attendre, decor, monter } from "./vitrine.js";

/** Referme le carton sous son ouverture, laisse le temps de la voir, puis l'ouvre. */
async function rejouer(cadre) {
	if (cadre.querySelector(".tableau")) {
		return;
	}
	const { tableau, scene, carte } = monter(
		cadre,
		cadre.querySelector("template").content.firstElementChild,
		cadre.querySelector(".carte"),
	);
	await Promise.all([
		decor(carte),
		tableau.animate({ opacity: [0, 1] }, { duration: 450, easing: "ease" }).finished,
	]);
	await attendre(850);
	await ouvrir(scene, carte);
	tableau.remove();
}

const cadres = [...document.querySelectorAll(".cartons .vitrine")];
for (const cadre of cadres) {
	cadre.parentElement.addEventListener("pointerenter", (ev) => {
		if (ev.pointerType === "mouse") {
			void rejouer(cadre);
		}
	});
}

const calme =
	matchMedia("(prefers-reduced-motion: reduce)").matches || navigator.connection?.saveData;

/** L'un après l'autre, jamais deux voisins de suite : la section vit sans jamais tout cacher. */
async function animer() {
	const visibles = new Set(),
		ordre = [0, 2, 1, 3];
	const observateur = new IntersectionObserver(
		(vues) => {
			for (const v of vues) {
				visibles[v.isIntersecting ? "add" : "delete"](v.target);
			}
		},
		{ threshold: 0.75 },
	);
	for (const cadre of cadres) {
		observateur.observe(cadre);
	}
	for (let n = 0; ; n = (n + 1) % ordre.length) {
		const cadre = cadres[ordre[n]];
		if (visibles.has(cadre) && !document.hidden) {
			void rejouer(cadre);
			await attendre(4200);
		} else {
			await attendre(visibles.size ? 20 : 500);
		}
	}
}

if (!calme) {
	void animer();
}
