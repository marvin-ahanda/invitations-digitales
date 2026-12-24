import { ouvrir } from "./ouverture.js";
import { attendre, jouer, monter } from "./vitrine.js";

const form = document.getElementById("editeur"),
	apercu = document.getElementById("apercu"),
	vitrines = [...form.querySelectorAll(".vitrine")];
const carte = () => apercu.querySelector(".carte"),
	scene = () => apercu.querySelector("template").content.firstElementChild;

// Aperçu : le serveur rend le même carton et la même scène que ceux des invités.
let requete,
	aJour = Promise.resolve(),
	montree = form.elements.ouverture.value;
async function actualiser() {
	requete?.abort();
	const { signal } = (requete = new AbortController());
	await attendre(200);
	if (signal.aborted) {
		return;
	}
	try {
		const r = await fetch("/evenements/apercu", {
			method: "POST",
			body: new URLSearchParams(new FormData(form)),
			signal,
		});
		if (r.ok && !r.redirected) {
			apercu.innerHTML = await r.text();
			habiller();
			presenter();
		}
	} catch (error) {
		if (error.name !== "AbortError") {
			console.error(error);
		}
	}
}
const rafraichir = () => {
	aJour = actualiser();
};
form.addEventListener("input", rafraichir);

// Chaque affiche vient avec son ouverture, jusqu'à ce que le client en choisisse une lui-même.
let ouvertureChoisie = "modifier" in form.dataset;
const nommer = (nom, texte) => {
	form.querySelector(`[data-choisi=${nom}]`).textContent = texte;
};
const nomOuverture = (cle) => form.querySelector(`[for=ouverture-${cle}]`).textContent;
form.addEventListener("change", ({ target }) => {
	if (target.name === "ouverture") {
		ouvertureChoisie = true;
		nommer("ouverture", nomOuverture(target.value));
	} else if (target.name === "modele") {
		nommer("modele", target.parentElement.querySelector("span").textContent);
		const { ouverture } = target.dataset;
		if (ouverture && !ouvertureChoisie) {
			form.elements.ouverture.value = ouverture;
			nommer("ouverture", nomOuverture(ouverture));
			rafraichir();
		}
	}
});

/** Les vignettes prennent les couleurs, les initiales et le ton du carton. */
function habiller() {
	const modele = scene();
	for (const s of vitrines.map((v) => v.firstElementChild)) {
		s.style.cssText = modele.style.cssText;
		s.querySelector("symbol").innerHTML = modele.querySelector("symbol").innerHTML;
		for (const ton of ["union", "sobre"]) {
			s.classList.toggle(ton, modele.classList.contains(ton));
		}
	}
}
habiller();

/** À côté du formulaire, le grand aperçu joue l'ouverture qui vient d'être choisie. */
function presenter() {
	const modele = scene();
	if (montree !== modele.dataset.cle) {
		montree = modele.dataset.cle;
		if (matchMedia("(min-width: 761px)").matches) {
			void jouer(apercu, modele, carte());
		}
	}
}

// Une vignette se joue au passage de la souris, et quand on la choisit.
for (const v of vitrines) {
	const choix = v.previousElementSibling,
		montrer = () => jouer(v, v.firstElementChild, carte());
	choix.addEventListener("change", montrer);
	choix.addEventListener("pointerenter", (ev) => {
		if (ev.pointerType === "mouse") {
			void montrer();
		}
	});
}

const essai = document.getElementById("essai");
async function essayer() {
	await aJour;
	essai.querySelector(".tableau")?.remove();
	essai.classList.remove("fini");
	const copie = monter(essai, scene(), carte());
	const toucher = async () => {
		await ouvrir(copie.scene, copie.carte);
		essai.classList.add("fini");
	};
	copie.scene.addEventListener("click", toucher);
	if (copie.scene.dataset.cle === "grattage") {
		const { gratter } = await import("./grattage.js");
		gratter(copie.scene, copie.carte, toucher);
	}
	if (!essai.open) {
		essai.showModal();
	}
	copie.scene.querySelector("button")?.focus();
}
document.getElementById("essayer").addEventListener("click", essayer);
document.getElementById("rejouer").addEventListener("click", essayer);
essai.addEventListener("close", () => essai.querySelector(".tableau")?.remove());

// Après un refus, le premier champ à corriger est visible sans chercher.
form
	.querySelector(".erreur-champ")
	?.parentElement.querySelector("input, select, textarea")
	?.focus();

// La phrase suit le type tant qu'elle n'a pas été personnalisée.
const phrases = JSON.parse(form.dataset.phrases);
form.elements.type.addEventListener("change", () => {
	const p = form.elements.phrase;
	if (!p.value.trim() || Object.values(phrases).includes(p.value.trim())) {
		p.value = phrases[form.elements.type.value];
	}
	if (form.elements.type.value === "autre") {
		form.elements.nom_type.focus();
	}
	rafraichir();
});

// Thème : une idée remplit le champ et coche ses couleurs. Au maximum, les autres se bloquent.
const theme = form.querySelector(".theme"),
	couleurs = [...theme.querySelectorAll("[type=checkbox]")];
function limiter() {
	const plein = couleurs.filter((c) => c.checked).length >= Number(theme.dataset.max);
	for (const c of couleurs) {
		c.disabled = plein && !c.checked;
	}
}
theme.addEventListener("change", limiter);
theme.addEventListener("click", (ev) => {
	const idee = ev.target.closest("[data-couleurs]");
	if (idee) {
		form.elements.tenue.value = idee.textContent.trim();
		const choisies = idee.dataset.couleurs.split(",");
		for (const c of couleurs) {
			c.checked = choisies.includes(c.value);
		}
		limiter();
	}
});
limiter();

const ajouter = document.getElementById("ajouter-etape");
const modele = document.querySelector(".etape").cloneNode(true);
for (const i of modele.querySelectorAll("input")) {
	i.removeAttribute("value");
}
ajouter.addEventListener("click", () => {
	const ligne = modele.cloneNode(true);
	ajouter.before(ligne);
	ligne.querySelector("input").focus();
});
document.getElementById("etapes").addEventListener("click", (ev) => {
	if (ev.target.matches("[data-retirer-etape]")) {
		ev.target.closest(".etape").remove();
	}
});
