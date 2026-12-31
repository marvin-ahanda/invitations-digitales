import { installerGalerie } from "./galerie.js";
import { ouvrir } from "./ouverture.js";
import { installerPhoto } from "./photo.js";
import { installerRetouches } from "./retouches.js";
import { attendre, jouer, monter } from "./vitrine.js";
import { installerVisiteur } from "./visiteur.js";

const form = document.getElementById("editeur"),
	apercu = document.getElementById("apercu"),
	vitrines = [...form.querySelectorAll(".vitrine")],
	visiteur = "visiteur" in form.dataset ? installerVisiteur(form) : null;
const carte = () => apercu.querySelector(".carte"),
	scene = () => apercu.querySelector("template").content.firstElementChild,
	valeur = (nom) => form.elements[nom]?.value ?? "";

/** Le carton que dessine le serveur, le même que celui des invités. change : des champs à lire autrement. */
async function dessiner(signal, adresse = "", change = {}) {
	const champs = new URLSearchParams(new FormData(form));
	for (const [nom, v] of Object.entries(change)) {
		champs.set(nom, v);
	}
	const r = await fetch(`/evenements/apercu${adresse}`, { method: "POST", body: champs, signal });
	return r.ok && !r.redirected ? photo.localiser(await r.text()) : null;
}
/** Ne garde que la dernière demande, une fois le client un instant immobile. */
function dernier(delai, faire) {
	let requete;
	return async () => {
		requete?.abort();
		const { signal } = (requete = new AbortController());
		await attendre(delai);
		if (signal.aborted) {
			return;
		}
		try {
			await faire(signal);
		} catch (error) {
			if (error.name !== "AbortError") {
				console.error(error);
			}
		}
	};
}

let aJour = Promise.resolve(),
	montree = valeur("ouverture");
const actualiser = dernier(visiteur ? 350 : 200, async (signal) => {
	const html = await dessiner(signal);
	if (html) {
		apercu.innerHTML = html;
		retouches.montrer();
		accorder();
		habiller();
		presenter();
	}
});
// Les modèles de la fête, avec la photo et les mots du client. Seuls ceux qui sont à l'écran se dessinent, trois par trois.
const pages = form.querySelector(".choix-page"),
	LUS =
		"type nom_type titre age date heure lieu langue grand_titre premiere portrait_id cadrage".split(
			" ",
		),
	visibles = new Set(),
	dessinees = new Map(),
	/** L'image d'exemple de chaque modèle : elle revient quand le client retire sa photo. */
	exemples = new Map();
const seProposeA = (label, type) => (label.dataset.types ?? type).split(" ").includes(type);
let auTravail = false;
async function dessinerPages() {
	if (auTravail) {
		return;
	}
	if (!photo.posee()) {
		for (const [label, image] of exemples) {
			label.querySelector(".vignette").replaceChildren(image);
		}
		exemples.clear();
		dessinees.clear();
		return;
	}
	auTravail = true;
	try {
		for (;;) {
			const etat = LUS.map(valeur).join("\n"),
				lot = [...visibles].filter((l) => !l.hidden && dessinees.get(l) !== etat).slice(0, 3),
				html =
					lot.length > 0 &&
					(await dessiner(undefined, `?pages=${lot.map((l) => l.dataset.cle).join()}`));
			if (!html) {
				break;
			}
			const cadre = document.createElement("template");
			cadre.innerHTML = html;
			for (const [n, carton] of [...cadre.content.children].entries()) {
				const vignette = lot[n].querySelector(".vignette");
				if (!exemples.has(lot[n])) {
					exemples.set(lot[n], vignette.firstElementChild);
				}
				vignette.replaceChildren(carton);
				dessinees.set(lot[n], etat);
			}
		}
	} catch (error) {
		console.error(error);
	} finally {
		auTravail = false;
	}
	// La photo a été retirée pendant ce temps.
	if (!photo.posee()) {
		void dessinerPages();
	}
}
const actualiserPages = dernier(500, dessinerPages);
if (pages) {
	const oeil = new IntersectionObserver(
		(vus) => {
			for (const { target, isIntersecting } of vus) {
				if (isIntersecting) {
					visibles.add(target);
				} else {
					visibles.delete(target);
				}
			}
			void dessinerPages();
		},
		{ rootMargin: "120px 200px" },
	);
	for (const label of pages.querySelectorAll("[data-cle]")) {
		oeil.observe(label);
	}
}
/** Les modèles de cette fête, la langue de leur titre, et la place d'une seconde photo. */
function proposer() {
	if (!pages) {
		return;
	}
	const type = valeur("type"),
		titres = JSON.parse(pages.dataset.titres)[type],
		langue = pages.querySelector(".langue-titre"),
		choisi = form.querySelector("[name=modele]:checked")?.closest("label"),
		seconde = pages.querySelector(".seconde");
	let nombre = 0;
	for (const label of pages.querySelectorAll("[data-cle]")) {
		label.hidden = !seProposeA(label, type);
		nombre += label.hidden ? 0 : 1;
	}
	pages.querySelector("[data-nombre]").textContent = nombre;
	langue.hidden = !titres;
	if (titres) {
		for (const b of langue.querySelectorAll("[data-titre]")) {
			b.textContent = titres[b.dataset.titre];
		}
		if (!choisis.has("langue")) {
			form.elements.langue.value = titres.origine;
		}
	}
	const deux = !!choisi && "deux" in choisi.dataset;
	seconde.hidden = !deux || !photo.posee();
	if (deux) {
		for (const img of seconde.querySelectorAll("[data-apercu]")) {
			img.src = `/modeles/apercus/${choisi.dataset.cle}${img.dataset.apercu === "2" ? "-2" : ""}.webp`;
		}
	}
}
const rafraichir = () => {
	aJour = actualiser();
	void actualiserPages();
};

/** Ce qui suit la fête tant que le client ne l'a pas choisi lui-même. Un carton déjà enregistré garde tout. */
const SUIVENT = ["modele", "ouverture", "palette", "ecriture"],
	choisis = new Set("neuf" in form.dataset ? [] : [...SUIVENT, "langue"]),
	conseils = JSON.parse(form.dataset.conseils);
let teintes = null;
/** Le nom de ce qui est choisi, au-dessus de la liste repliée. */
function nommer(nom) {
	const lieu = form.querySelector(`[data-choisi=${nom}]`),
		champ = form.querySelector(`[name=${nom}]:checked`);
	if (lieu && champ) {
		const label = nom === "ouverture" ? champ.labels[0] : champ.closest("label");
		lieu.textContent = (label.querySelector("b") ?? label.lastChild).textContent.trim();
	}
}
/** Une palette remplit les trois couleurs libres : « Mes couleurs » part de la dernière regardée. */
function remplir(couleurs) {
	for (const [n, nom] of ["couleur_fond", "couleur_encre", "couleur_accent"].entries()) {
		form.elements[nom].value = couleurs[n];
	}
}
function choisir(nom, v) {
	form.elements[nom].value = v;
	if (nom === "palette") {
		const couleurs =
			teintes?.[v] ?? form.querySelector("[name=palette]:checked")?.dataset.teintes?.split(",");
		if (couleurs) {
			remplir(couleurs);
		}
	}
	nommer(nom);
}
function conseiller() {
	const type = valeur("type"),
		c = conseils[type],
		voulus = {
			modele: `photo-${c.page}`,
			ouverture: c.ouverture,
			palette: c.palette,
			ecriture: c.ecriture,
		},
		choisi = form.querySelector("[name=modele]:checked")?.closest("label");
	// Un modèle d'anniversaire ne reste pas sur un hommage, même choisi par le client.
	if (choisi && !seProposeA(choisi, type)) {
		choisis.delete("modele");
	}
	for (const nom of SUIVENT) {
		if (!choisis.has(nom)) {
			choisir(nom, voulus[nom]);
		}
	}
	proposer();
}

const retouches = installerRetouches(form, apercu);
const photo = installerPhoto(
	form,
	({ arrivee, teintes: nouvelles }) => {
		if (arrivee) {
			teintes = nouvelles;
			visiteur?.noterTeintes(teintes);
			for (const label of form.querySelectorAll("[data-tiree]")) {
				const couleurs = teintes?.[label.dataset.tiree];
				label.hidden = !couleurs;
				if (couleurs) {
					const [fond, encre, accent] = couleurs,
						{ style } = label.querySelector(".teintes");
					style.background = fond;
					style.color = accent;
					style.setProperty("--trait-encre", encre);
				} else if (label.querySelector("input").checked) {
					choisir("palette", "");
				}
			}
			// Un ancien modèle n'a pas de place pour elle : le carton passe à la première page conseillée.
			if (!valeur("modele").startsWith("photo-")) {
				choisis.delete("modele");
			}
			conseiller();
		}
		proposer();
		rafraichir();
		void visiteur?.suivre();
	},
	visiteur,
);
form.addEventListener("input", rafraichir);
form.addEventListener("change", ({ target }) => {
	if (target.name === "langue") {
		choisis.add("langue");
	} else if (SUIVENT.includes(target.name)) {
		choisis.add(target.name);
		choisir(target.name, target.value);
		if (target.name === "modele") {
			proposer();
		}
	} else if (target.name.startsWith("couleur_")) {
		choisis.add("palette");
		form.elements.palette.value = "libre";
		nommer("palette");
	}
});
if (photo.posee()) {
	void actualiserPages();
}
const poserGalerie = installerGalerie(form, visiteur);

// La photo est réservée aux forfaits payants : on montre le carton sans, puis avec elle, et le client décide.
const offre = document.getElementById("offre");
form.addEventListener("submit", async (ev) => {
	const occupe = form.querySelector("[data-occupe]");
	if (occupe) {
		// Une photo part encore : on montre laquelle.
		ev.preventDefault();
		occupe.querySelector("[role=status]").scrollIntoView({ block: "center" });
		return;
	}
	if (!offre || !photo.nouvelle || !photo.posee() || ev.submitter?.name === "photo") {
		if (visiteur) {
			ev.preventDefault();
			offre?.close();
			await visiteur.voir(ev.submitter);
		}
		return;
	}
	ev.preventDefault();
	const avec = carte().cloneNode(true);
	delete avec.dataset.image;
	offre.querySelector("[data-avec]").replaceChildren(avec);
	offre.showModal();
	const cadre = document.createElement("template");
	cadre.innerHTML = (await dessiner(undefined, "", { portrait_id: "" })) ?? "";
	const sans = cadre.content.querySelector(".carte");
	if (sans) {
		delete sans.dataset.image;
		offre.querySelector("[data-sans]").replaceChildren(sans);
	}
});
offre?.addEventListener("click", (ev) => {
	if (ev.target === offre) {
		offre.close(); // un toucher à côté de la fenêtre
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
	conseiller();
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

/** Des lignes que le client ajoute et retire : les étapes du programme, les témoignages. */
function lignes(zone, ligne, ajouter, max = Infinity) {
	const modele = zone.querySelector(ligne).cloneNode(true),
		borner = () => (ajouter.hidden = zone.querySelectorAll(ligne).length >= max);
	for (const i of modele.querySelectorAll("input, textarea, select")) {
		i.removeAttribute("value");
		i.value = "";
	}
	ajouter.addEventListener("click", () => {
		const neuve = modele.cloneNode(true);
		ajouter.before(neuve);
		neuve.querySelector("input, textarea").focus();
		borner();
	});
	zone.addEventListener("click", ({ target }) => {
		if (target.matches("[data-retirer-ligne]")) {
			target.closest(ligne).remove();
			borner();
		}
	});
	borner();
}
lignes(document.getElementById("etapes"), ".etape", document.getElementById("ajouter-etape"));
const temoins = document.getElementById("temoins");
lignes(temoins, ".temoin", document.getElementById("ajouter-temoin"), Number(temoins.dataset.max));
/** Les témoignages ne se proposent que pour un hommage, même saisi sous « Autre ». */
function accorder() {
	temoins.hidden = apercu.querySelector("template").dataset.ton !== "hommage";
}

// Un visiteur retrouve le carton qu'il avait commencé, même après avoir quitté la page.
const reprise = await visiteur?.reprendre();
if (reprise) {
	for (const nom of [...SUIVENT, "langue"]) {
		choisis.add(nom);
	}
	proposer();
	poserGalerie(reprise.adresses);
	photo.reprendre(reprise.adresses, reprise.teintes);
	for (const nom of SUIVENT) {
		nommer(nom);
	}
	retouches.relire();
	limiter();
	rafraichir();
}
