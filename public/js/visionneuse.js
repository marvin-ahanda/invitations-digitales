// Ouvre les photos d'une galerie en plein écran. Sans ce script, chaque lien ouvre simplement son image.
const liens = [...document.querySelectorAll("[data-grande]")];
let vue = null,
	ici = 0;

const bouton = (classe, nom, trace) => {
	const b = Object.assign(document.createElement("button"), { type: "button", className: classe });
	b.setAttribute("aria-label", nom);
	b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${trace}"/></svg>`;
	return b;
};
function creer() {
	const dialogue = Object.assign(document.createElement("dialog"), { className: "plein-ecran" }),
		image = document.createElement("img"),
		rang = document.createElement("p"),
		fermer = bouton("sortir", "Fermer", "M6 6l12 12M18 6L6 18"),
		avant = bouton("avant", "Photo précédente", "M14.5 6l-6 6 6 6"),
		apres = bouton("apres", "Photo suivante", "m9.5 6 6 6-6 6");
	dialogue.setAttribute("aria-label", "Galerie");
	rang.setAttribute("aria-live", "polite");
	dialogue.append(image, rang, avant, apres, fermer);
	document.body.append(dialogue);
	avant.hidden = apres.hidden = liens.length < 2;
	avant.addEventListener("click", () => montrer(ici - 1));
	apres.addEventListener("click", () => montrer(ici + 1));
	fermer.addEventListener("click", () => dialogue.close());
	dialogue.addEventListener("click", (ev) => ev.target === dialogue && dialogue.close());
	dialogue.addEventListener("keydown", (ev) => {
		const sens = { ArrowLeft: -1, ArrowRight: 1 }[ev.key];
		if (sens) {
			montrer(ici + sens);
		}
	});
	let depart = null;
	dialogue.addEventListener("pointerdown", (ev) => {
		depart = [ev.clientX, ev.clientY];
	});
	dialogue.addEventListener("pointerup", (ev) => {
		const dx = depart ? ev.clientX - depart[0] : 0,
			dy = depart ? ev.clientY - depart[1] : 0;
		depart = null;
		if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
			montrer(ici - Math.sign(dx));
		} else if (dy > 90) {
			dialogue.close();
		}
	});
	dialogue.addEventListener("close", () => {
		document.documentElement.style.overflow = "";
		liens[ici].focus();
	});
	image.draggable = false;
	return { dialogue, image, rang };
}
function montrer(n) {
	ici = (n + liens.length) % liens.length;
	const mini = liens[ici].querySelector("img"),
		{ href } = liens[ici];
	// La miniature s'affiche tout de suite ; la grande la remplace dès qu'elle est là.
	vue.image.src = mini.currentSrc || mini.src;
	vue.image.alt = mini.alt;
	vue.rang.textContent = `${ici + 1} / ${liens.length}`;
	const grande = new Image();
	grande.addEventListener("load", () => {
		if (liens[ici].href === href) {
			vue.image.src = href;
		}
	});
	grande.src = href;
}
for (const [n, lien] of liens.entries()) {
	lien.addEventListener("click", (ev) => {
		ev.preventDefault();
		vue ??= creer();
		montrer(n);
		vue.dialogue.showModal();
		document.documentElement.style.overflow = "hidden";
	});
}
