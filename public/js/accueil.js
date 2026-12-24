// L'accueil : les ouvertures se succèdent en vedette, et chacune se joue dans la vitrine.
import { ouvrir } from "./ouverture.js";
import { attendre, decor, jouer, monter } from "./vitrine.js";

const vedette = document.querySelector(".vedette"),
	vitrines = [...document.querySelectorAll(".vitrines .vitrine")];
const exemple = (vitrine) => [
	vitrine.querySelector(".ouverture"),
	vitrine.querySelector("template").content.firstElementChild,
];
const montrer = (vitrine) => jouer(vitrine, ...exemple(vitrine));

/** Tenue quand l'élément est assez visible. Un onglet caché attend aussi. */
const visible = (element, part) =>
	new Promise((fin) => {
		const observateur = new IntersectionObserver(
			([vue]) => {
				if (vue.isIntersecting) {
					observateur.disconnect();
					fin();
				}
			},
			{ threshold: part },
		);
		observateur.observe(element);
	});

/** Une scène se pose sur le carton précédent. Elle s'ouvre au toucher, ou seule après un moment. */
async function defiler() {
	for (let n = 0; ; n = (n + 1) % vitrines.length) {
		await visible(vedette, 0.4);
		const { tableau, scene, carte } = monter(vedette, ...exemple(vitrines[n]));
		const touchee = new Promise((fin) => {
			scene.addEventListener("click", fin, { once: true });
		});
		await Promise.all([decor(carte), tableau.animate({ opacity: [0, 1] }, 600).finished]);
		vedette.firstElementChild.remove();
		await Promise.race([touchee, attendre(2400)]);
		await ouvrir(scene, carte);
		await attendre(3000);
	}
}

for (const v of vitrines) {
	v.addEventListener("click", () => montrer(v));
	v.addEventListener("pointerenter", (ev) => {
		if (ev.pointerType === "mouse") {
			void montrer(v);
		}
	});
}

// Rien ne bouge seul pour qui a demandé le calme ou économise ses données.
if (!matchMedia("(prefers-reduced-motion: reduce)").matches && !navigator.connection?.saveData) {
	void defiler();
	// Dans la vitrine, chacune se joue une fois quand elle arrive à l'écran, l'une après l'autre.
	let tour = Promise.resolve();
	for (const v of vitrines) {
		void visible(v, 0.9).then(() => {
			tour = tour.then(() => {
				void montrer(v);
				return attendre(900);
			});
		});
	}
}
