import { installerGalerie } from "./galerie.js";
import { ouvrir } from "./ouverture.js";
import { installerPhoto } from "./photo.js";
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
	montree = valeur("ouverture"),
	dessinees = "";
const actualiser = dernier(visiteur ? 350 : 200, async (signal) => {
	const html = await dessiner(signal);
	if (html) {
		apercu.innerHTML = html;
		habiller();
		presenter();
	}
});
// Les cinq premières pages, avec la photo et les mots du client. Elles ne changent qu'avec ce qui s'y lit.
const pages = form.querySelector(".choix-page"),
	LUS =
		"type nom_type titre age surtitre phrase date heure lieu palette ecriture couleur_fond couleur_encre couleur_accent portrait_id cadrage".split(
			" ",
		);
const actualiserPages = dernier(700, async (signal) => {
	const etat = LUS.map(valeur).join("\n");
	if (!pages || pages.hidden || etat === dessinees) {
		return;
	}
	const html = await dessiner(signal, "?pages");
	if (html) {
		dessinees = etat;
		const cadre = document.createElement("template");
		cadre.innerHTML = html;
		const cartes = [...cadre.content.children];
		for (const [n, v] of pages.querySelectorAll("label:not([data-actuelle]) .vignette").entries()) {
			v.replaceChildren(cartes[n]);
		}
	}
});
const rafraichir = () => {
	aJour = actualiser();
	void actualiserPages();
};

/** Ce qui suit la fête tant que le client ne l'a pas choisi lui-même. Un carton déjà enregistré garde tout. */
const SUIVENT = ["modele", "ouverture", "palette", "ecriture"],
	choisis = new Set("neuf" in form.dataset ? [] : SUIVENT),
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
			// Sans silhouette, une seule page convient : celle où aucun texte ne passe derrière la personne.
			modele: `photo-${photo.entiere() ? "paraphe" : c.page}`,
			ouverture: c.ouverture,
			palette: teintes && type !== "hommage" ? "fonce" : c.palette,
			ecriture: c.ecriture,
		};
	for (const nom of SUIVENT) {
		if (!choisis.has(nom)) {
			choisir(nom, voulus[nom]);
		}
	}
}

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
			if (!valeur("modele").startsWith("photo-") || photo.entiere()) {
				choisis.delete("modele");
			}
			conseiller();
		}
		pages.hidden = !photo.posee();
		pages.toggleAttribute("data-entiere", photo.entiere());
		rafraichir();
		void visiteur?.suivre();
	},
	visiteur,
);
form.addEventListener("input", rafraichir);
form.addEventListener("change", ({ target }) => {
	if (SUIVENT.includes(target.name)) {
		choisis.add(target.name);
		choisir(target.name, target.value);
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
	const recap = form.querySelector(".recap:not([hidden])"),
		gratuit = form.querySelector(".recap")
			? recap && !("photo" in recap.dataset) && !("devis" in recap.dataset)
			: photo.nouvelle;
	if (!offre || !gratuit || !photo.posee() || ev.submitter?.name === "photo") {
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

// Un visiteur retrouve le carton qu'il avait commencé, même après avoir quitté la page.
const reprise = await visiteur?.reprendre();
if (reprise) {
	for (const nom of SUIVENT) {
		choisis.add(nom);
	}
	poserGalerie(reprise.adresses);
	photo.reprendre(reprise.adresses, reprise.teintes);
	for (const nom of SUIVENT) {
		nommer(nom);
	}
	limiter();
	rafraichir();
}
