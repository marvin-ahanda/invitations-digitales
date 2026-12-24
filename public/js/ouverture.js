// Joue l'ouverture choisie : la scène s'anime, le carton prend sa place, puis la scène disparaît.
const calme = matchMedia("(prefers-reduced-motion: reduce)");

/** Met une copie du carton dans la scène. Le style la fait partir de .depart et arriver exactement sur le vrai. */
export function poser(scene, carte) {
	const place = scene.querySelector(".sortie");
	if (!place) {
		return;
	}
	const [s, c, d] = [place.offsetParent, carte, scene.querySelector(".depart")].map((x) =>
		x.getBoundingClientRect(),
	);
	const k = d.width / c.width;
	const copie = carte.cloneNode(true);
	copie.style.visibility = ""; // le carton est déjà caché quand on a commencé à gratter
	place.replaceChildren(copie);
	carte.style.visibility = "hidden"; // jusqu'à l'arrivée de sa copie
	place.style.cssText = `left:${c.left - s.left}px;top:${c.top - s.top}px;width:${c.width}px;height:${c.height}px;
		--k:${k};--dx:${d.left - c.left}px;--dy:${d.top - c.top}px;--cache:${c.height - d.height / k}px`;
}

const hasard = (a, b) => a + Math.random() * (b - a);
/** Confettis, paillettes ou pétales : ils jaillissent d'un point, puis retombent. */
function semer(scene) {
	const [forme, nombre, quand, x, y] = scene.dataset.eclats?.split(" ") ?? [];
	if (!forme || scene.classList.contains("sobre")) {
		return;
	}
	const zone = document.createElement("span"),
		{ width: l, height: h } = scene.getBoundingClientRect(),
		r = Math.min(l, h);
	zone.className = `eclats ${forme}`;
	const couleurs = ["--metal", "--accent", "--metal-clair", "--clair"];
	for (let n = 0; n < Number(nombre); n++) {
		const i = document.createElement("i"),
			angle = hasard(-Math.PI, 0),
			force = hasard(0.25, 0.75) * r;
		const dx = Math.cos(angle) * force,
			dy = Math.sin(angle) * force;
		i.className = "eclat";
		i.style.cssText = `left:${x}%;top:${y}%;color:var(${couleurs[n % 4]})`;
		zone.append(i);
		const tour = hasard(-540, 540),
			t = hasard(0.5, 1.15);
		i.animate(
			[
				{ transform: "scale(0)", easing: "cubic-bezier(.1,.7,.3,1)" },
				{
					transform: `translate(${dx}px,${dy}px) rotate(${tour * 0.5}deg) scale(${t})`,
					opacity: 1,
					offset: 0.4,
					easing: "cubic-bezier(.5,0,.8,.6)",
				},
				{
					transform: `translate(${dx * 1.25}px,${dy + h * hasard(0.3, 0.7)}px) rotate(${tour}deg) scale(${t})`,
					opacity: 0,
				},
			],
			{ duration: hasard(1300, 2100), delay: Number(quand) + hasard(0, 180), fill: "both" },
		);
	}
	scene.querySelector(".plateau").append(zone);
}

const mouvements = (...elements) =>
	elements
		.flatMap((x) => x.getAnimations({ subtree: true }))
		.filter((a) => Number.isFinite(a.effect.getComputedTiming().endTime));

/** Ouvre la scène posée devant un carton. Toucher de nouveau va droit au carton. */
export async function ouvrir(scene, carte) {
	if (scene.classList.contains("ouverte")) {
		for (const a of mouvements(scene, carte)) {
			a.finish();
		}
		return;
	}
	if (calme.matches) {
		scene.classList.add("ouverte");
		await scene.animate({ opacity: [1, 0] }, 300).finished;
	} else {
		poser(scene, carte);
		semer(scene);
		// Le mouvement d'attente s'arrête où il en est : l'ouverture repart de là, sans à-coup.
		for (const a of scene.getAnimations({ subtree: true })) {
			if (a.effect.getComputedTiming().iterations === Infinity && !a.effect.pseudoElement) {
				a.commitStyles();
			}
		}
		scene.classList.add("ouverte");
		carte.classList.add(`arrive-${scene.dataset.cle}`);
		await Promise.allSettled(mouvements(scene, carte).map((a) => a.finished));
	}
	carte.style.visibility = "";
	carte.classList.remove(`arrive-${scene.dataset.cle}`);
	scene.remove();
}
