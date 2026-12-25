// Chaque rubrique arrive quand l'invité descend jusqu'à elle. Sans ce script, elles sont simplement là.
const suite = document.querySelector("[data-apparition]");
if (suite && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
	const vue = new IntersectionObserver(
		(entrees) => {
			for (const { target, isIntersecting, boundingClientRect: r } of entrees) {
				// Ce qui est déjà au-dessus de l'écran ne se rejoue pas.
				if (isIntersecting || r.bottom < 0) {
					target.classList.add("arrive");
					target.classList.remove("attend");
					vue.unobserve(target);
				}
			}
		},
		{ rootMargin: "0px 0px -12% 0px" },
	);
	for (const x of suite.children) {
		x.classList.add("attend");
		vue.observe(x);
	}
	// Un lien vers une rubrique, ou une recherche dans la page, ne doit jamais tomber sur du vide.
	addEventListener("beforeprint", () => {
		for (const x of suite.querySelectorAll(".attend")) {
			x.classList.remove("attend");
		}
	});
}
