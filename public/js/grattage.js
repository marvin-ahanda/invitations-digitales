// La carte à gratter : le doigt ou la souris enlève la feuille, et le reste part tout seul une fois la moitié grattée.
import { poser } from "./ouverture.js";

const LARGEUR = 90,
	HAUTEUR = 160,
	RAYON = 9.5,
	CASE = 10; // ceux du dessin, dans src/ouvertures/grattage.tsx et grattage.css

/** Appelle finir() quand la carte est assez grattée. Un simple toucher reste un clic : la carte se gratte alors seule. */
export function gratter(scene, carte, finir) {
	const feuille = scene.querySelector(".feuille"),
		trait = scene.querySelector(".trait"),
		bouton = scene.querySelector(".toucher"),
		grattees = new Set();
	let trace = "",
		avant = null,
		parcouru = 0;
	const lire = (ev) => {
		const r = feuille.getBoundingClientRect();
		return [
			((ev.clientX - r.left) / r.width) * LARGEUR,
			((ev.clientY - r.top) / r.height) * HAUTEUR,
		];
	};
	/** Marque les cases passées sous le doigt entre deux points. */
	const compter = ([x1, y1], [x2, y2]) => {
		const pas = Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 5) || 1;
		for (let n = 0; n <= pas; n++) {
			const x = x1 + ((x2 - x1) * n) / pas,
				y = y1 + ((y2 - y1) * n) / pas;
			for (let cx = CASE / 2; cx < LARGEUR; cx += CASE) {
				for (let cy = CASE / 2; cy < HAUTEUR; cy += CASE) {
					if (Math.hypot(cx - x, cy - y) < RAYON) {
						grattees.add(cx * 1000 + cy);
					}
				}
			}
		}
	};
	bouton.addEventListener("pointerdown", (ev) => {
		if (scene.classList.contains("ouverte") || !ev.isPrimary) {
			return;
		}
		parcouru = 0;
		avant = lire(ev);
		bouton.setPointerCapture(ev.pointerId);
	});
	bouton.addEventListener("pointermove", (ev) => {
		if (!avant || scene.classList.contains("ouverte")) {
			return;
		}
		const ici = lire(ev),
			ecart = Math.hypot(ici[0] - avant[0], ici[1] - avant[1]);
		if (ecart < 1.5) {
			return;
		}
		if (!trace) {
			poser(scene, carte);
			scene.classList.add("main");
			trait.classList.add("main");
		}
		trace += `${parcouru ? "" : `M${avant.map(Math.round)}`}L${ici.map(Math.round)}`;
		trait.setAttribute("d", trace);
		compter(avant, ici);
		parcouru += ecart;
		avant = ici;
		if (grattees.size > (LARGEUR * HAUTEUR) / CASE ** 2 / 2) {
			finir();
		}
	});
	for (const fin of ["pointerup", "pointercancel"]) {
		bouton.addEventListener(fin, () => {
			avant = null;
		});
	}
	// Relever le doigt après avoir gratté n'est pas un toucher.
	scene.addEventListener(
		"click",
		(ev) => {
			if (parcouru > 6) {
				ev.stopImmediatePropagation();
			}
			parcouru = 0;
		},
		true,
	);
}
