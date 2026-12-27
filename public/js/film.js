// Le lecteur du film d'exemple : lecture, avance, chapitres, son et plein écran.
// Le film ne se télécharge qu'au premier toucher ; sa couverture, quand on s'approche.
const film = document.querySelector(".film"),
	video = film.querySelector("video"),
	chapitres = [...document.querySelectorAll("[data-debut]")],
	curseur = film.querySelector("input"),
	temps = film.querySelector("output"),
	panne = film.querySelector(".panne"),
	bouton = (nom) => film.querySelector(`[data-film="${nom}"]`),
	pause = bouton("pause"),
	son = bouton("son"),
	plein = bouton("plein"),
	lecture = film.querySelector(".lecture");
const DUREE = Number(curseur.max),
	debuts = chapitres.map((c) => Number(c.dataset.debut));
const minutes = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function ecrire() {
	const t = Math.min(video.currentTime, DUREE),
		lancee = film.classList.contains("lancee");
	curseur.value = t;
	curseur.setAttribute("aria-valuetext", minutes(t));
	temps.textContent = `${minutes(t)} / ${minutes(DUREE)}`;
	for (const [n, c] of chapitres.entries()) {
		const fin = debuts[n + 1] ?? DUREE,
			part = lancee ? Math.min(1, Math.max(0, (t - debuts[n]) / (fin - debuts[n]))) : 0;
		c.style.setProperty("--part", part);
		c.classList.toggle("actif", lancee && t >= debuts[n] && t < fin);
	}
}
/** Avance de façon fluide tant que le film joue. */
function suivre() {
	ecrire();
	if (!video.paused) {
		requestAnimationFrame(suivre);
	}
}
/** Va à cette seconde, même si le film n'est pas encore chargé. */
function aller(s) {
	if (video.readyState) {
		video.currentTime = s;
	} else {
		video.addEventListener("loadedmetadata", () => (video.currentTime = s), { once: true });
	}
}
function rate() {
	film.classList.remove("lancee", "attend", "enjeu");
	panne.hidden = false;
	ecrire();
}
function jouer() {
	if (!panne.hidden) {
		panne.hidden = true;
		video.load();
	}
	film.classList.add("lancee");
	video.play().catch((/** @type {unknown} */ error) => {
		// Une pause demandée pendant le chargement n'est pas une panne.
		if (error.name !== "AbortError") {
			rate();
		}
	});
}
const basculer = () => (video.paused ? jouer() : video.pause());

video.addEventListener("play", () => {
	film.classList.add("enjeu");
	pause.setAttribute("aria-label", "Mettre en pause");
	suivre();
});
video.addEventListener("pause", () => {
	film.classList.remove("enjeu", "attend");
	pause.setAttribute("aria-label", "Lire");
});
video.addEventListener("waiting", () => film.classList.add("attend"));
video.addEventListener("playing", () => film.classList.remove("attend"));
video.addEventListener("seeked", ecrire);
video.addEventListener("error", rate);
video.addEventListener("ended", () => {
	if (document.fullscreenElement) {
		void document.exitFullscreen();
	}
	// La couverture revient, prête à relancer le film.
	film.classList.remove("lancee");
	video.currentTime = 0;
	ecrire();
});

lecture.addEventListener("click", () => {
	jouer();
	pause.focus({ preventScroll: true });
});
pause.addEventListener("click", basculer);
son.addEventListener("click", () => (video.muted = !video.muted));
video.addEventListener("volumechange", () => {
	film.classList.toggle("muet", video.muted);
	son.setAttribute("aria-label", video.muted ? "Remettre le son" : "Couper le son");
});
curseur.addEventListener("input", () => aller(Number(curseur.value)));
for (const [n, c] of chapitres.entries()) {
	c.addEventListener("click", () => {
		aller(debuts[n]);
		jouer();
		film.scrollIntoView({ block: "nearest" });
	});
}
// Un toucher montre les commandes un moment ; un clic de souris met en pause.
let touche;
video.addEventListener("click", (ev) => {
	if (ev.pointerType === "mouse") {
		basculer();
		return;
	}
	film.classList.add("touchee");
	clearTimeout(touche);
	touche = setTimeout(() => film.classList.remove("touchee"), 2600);
});
if (document.fullscreenEnabled) {
	plein.addEventListener("click", () =>
		document.fullscreenElement ? document.exitFullscreen() : film.requestFullscreen(),
	);
} else if (video.webkitEnterFullscreen) {
	// Sur iPhone, seul le lecteur du téléphone passe en plein écran.
	plein.addEventListener("click", () => video.webkitEnterFullscreen());
} else {
	plein.remove();
}
// La couverture attend qu'on s'approche ; le film s'arrête quand on s'éloigne.
new IntersectionObserver(
	([vue]) => {
		if (vue.isIntersecting) {
			film.style.setProperty("--couverture", `url("${video.dataset.couverture}")`);
		} else if (!video.paused) {
			video.pause();
		}
	},
	{ rootMargin: "400px" },
).observe(film);
