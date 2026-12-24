// Mode clair ou sombre. Chargé dans l'en-tête, avant l'affichage : la page ne change pas de couleur sous les yeux.
// Le choix reste dans le navigateur de la personne ; sans choix, le site est sombre.
{
	const racine = document.documentElement;
	const lire = () => {
		try {
			return localStorage.getItem("mode") === "clair";
		} catch {
			return false; // mémoire du navigateur bloquée
		}
	};
	const habiller = (clair) => {
		racine.classList.toggle("mode-clair", clair);
		document.querySelector('[name="theme-color"]').content = clair ? "#f7f5ef" : "#191a1a";
		document.querySelector("[data-mode]")?.setAttribute("aria-pressed", String(clair));
	};
	const changer = async (bouton) => {
		const clair = !racine.classList.contains("mode-clair");
		try {
			localStorage.setItem("mode", clair ? "clair" : "sombre");
		} catch {
			// le choix ne vaudra que pour cette page
		}
		if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
			habiller(clair);
			return;
		}
		// Le nouveau mode s'étend en cercle depuis le bouton.
		const r = bouton.getBoundingClientRect(),
			x = r.x + r.width / 2,
			y = r.y + r.height / 2,
			rayon = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
		try {
			await document.startViewTransition(() => habiller(clair)).ready;
			racine.animate(
				{ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${rayon}px at ${x}px ${y}px)`] },
				{ duration: 520, easing: "ease-in-out", pseudoElement: "::view-transition-new(root)" },
			);
		} catch {
			// transition abandonnée (onglet masqué, double appui) : le mode a changé quand même
		}
	};
	habiller(lire());
	document.addEventListener("DOMContentLoaded", () => habiller(lire()));
	document.addEventListener("click", (ev) => {
		const bouton = ev.target.closest("[data-mode]");
		if (bouton) {
			void changer(bouton);
		}
	});
	// Les autres onglets et le retour en arrière suivent le dernier choix.
	addEventListener("storage", () => habiller(lire()));
	addEventListener("pageshow", (ev) => ev.persisted && habiller(lire()));
}
