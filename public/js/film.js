// Joue l'exemple d'invitation comme une vidéo : lecture, pause, avance, chapitres et plein écran.
// Toutes ses images sont des animations CSS : les poser à la même seconde suffit à montrer cet instant.
const film = document.querySelector(".film"),
	scene = film.querySelector(".scene"),
	chapitres = [...document.querySelectorAll("[data-chapitre]")],
	curseur = film.querySelector("input"),
	temps = film.querySelector("output"),
	pause = film.querySelector('[data-film="pause"]'),
	plein = film.querySelector('[data-film="plein"]'),
	lecture = film.querySelector(".lecture");
const DUREE = Number(curseur.max),
	CHAPITRE = DUREE / chapitres.length,
	AFFICHE = 10_900;

const horloge = scene.animate([], { duration: DUREE, fill: "both" });
horloge.pause();
const images = [scene, ...chapitres].flatMap((x) => x.getAnimations({ subtree: true }));
const minutes = (ms) => {
	const s = Math.floor(ms / 1000);
	return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

function ecrire() {
	const t = horloge.currentTime;
	curseur.value = t;
	curseur.setAttribute("aria-valuetext", minutes(t));
	temps.textContent = `${minutes(t)} / ${minutes(DUREE)}`;
	for (const [n, c] of chapitres.entries()) {
		c.classList.toggle(
			"actif",
			film.classList.contains("lancee") && Math.floor(t / CHAPITRE) === n,
		);
	}
}
/** Montre l'instant voulu. */
function aller(ms) {
	for (const a of images) {
		a.currentTime = ms;
	}
	ecrire();
}
let battement;
function arreter() {
	clearInterval(battement);
	for (const a of images) {
		a.pause();
	}
	film.classList.remove("enjeu");
	pause.setAttribute("aria-label", "Lire");
}
function jouer() {
	if (!film.classList.contains("lancee") || horloge.currentTime >= DUREE) {
		aller(0);
	}
	const t = horloge.currentTime;
	for (const a of images) {
		a.play();
		a.currentTime = t; // play() renvoie au début une animation déjà finie
	}
	film.classList.add("lancee", "enjeu");
	pause.setAttribute("aria-label", "Mettre en pause");
	clearInterval(battement);
	battement = setInterval(ecrire, 200);
}

lecture.addEventListener("click", () => {
	jouer();
	pause.focus({ preventScroll: true });
});
pause.addEventListener("click", () => (film.classList.contains("enjeu") ? arreter() : jouer()));
horloge.addEventListener("finish", () => {
	arreter();
	aller(DUREE);
	film.classList.remove("lancee");
	ecrire();
});
curseur.addEventListener("input", () => aller(Number(curseur.value)));
for (const [n, c] of chapitres.entries()) {
	c.addEventListener("click", () => {
		film.classList.add("lancee");
		aller(n * CHAPITRE);
		jouer();
		film.scrollIntoView({ block: "nearest" });
	});
}
// Un toucher montre les commandes un moment ; un clic de souris met en pause.
let touche;
scene.addEventListener("click", (ev) => {
	if (ev.pointerType !== "mouse") {
		film.classList.add("touchee");
		clearTimeout(touche);
		touche = setTimeout(() => film.classList.remove("touchee"), 2600);
	} else if (film.classList.contains("lancee")) {
		pause.click();
	}
});
if (document.fullscreenEnabled) {
	plein.addEventListener("click", () =>
		document.fullscreenElement ? document.exitFullscreen() : film.requestFullscreen(),
	);
} else {
	plein.remove();
}
// Ses grandes images attendent qu'on s'approche ; il s'arrête quand on s'éloigne.
new IntersectionObserver(
	([vue]) => {
		if (vue.isIntersecting) {
			film.classList.add("proche");
		} else if (film.classList.contains("enjeu")) {
			arreter();
		}
	},
	{ rootMargin: "400px" },
).observe(film);

arreter();
aller(AFFICHE);
temps.textContent = `0:00 / ${minutes(DUREE)}`;
