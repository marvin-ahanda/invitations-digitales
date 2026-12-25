// « Personnaliser » : chaque choix se voit aussitôt sur la vraie page de l'invité, dans un cadre à la taille d'un téléphone.
const racine = document.querySelector("[data-perso]"),
	form = document.getElementById("style"),
	vue = racine.querySelector("[data-vue]"),
	liste = form.querySelector(".liste-rubriques");
const LARGEUR = 390,
	HAUTEUR = 780;
let cadre = null,
	requete = null,
	attente = 0;

/** La page garde la taille d'un téléphone et se réduit à la place disponible. Si le bas dépasse, elle s'allonge d'autant. */
function ajuster() {
	const k = vue.clientWidth / LARGEUR,
		place = vue.clientHeight / k,
		haut = Math.max(HAUTEUR, place);
	for (const x of vue.querySelectorAll("iframe")) {
		x.style.height = `${haut}px`;
		x.style.transform = `scale(${k})`;
		x.contentDocument?.body?.style.setProperty("padding-bottom", `${haut - place}px`);
	}
}
new ResizeObserver(ajuster).observe(vue);

/** Où se placer : là où l'on regardait, ou sur la rubrique qui vient de changer. */
function placer(doc, ou, avant) {
	const page = doc.scrollingElement;
	let haut = avant;
	if (ou === "suite") {
		haut = doc.querySelector(".suite").offsetTop;
	} else if (ou) {
		const x = doc.querySelector(`[data-rubrique="${ou}"]`);
		haut = x ? x.getBoundingClientRect().top + page.scrollTop - 90 : avant;
	}
	doc.documentElement.style.scrollBehavior = "auto";
	page.scrollTop = Math.max(0, haut);
}
/** Le nouveau cadre attend d'être prêt derrière l'ancien : l'aperçu ne clignote pas. */
async function montrer(ou = "", anime = false) {
	requete?.abort();
	const { signal } = (requete = new AbortController());
	try {
		const r = await fetch(`${racine.dataset.perso}/apercu`, {
			method: "POST",
			body: new URLSearchParams(new FormData(form)),
			signal,
		});
		if (!r.ok || r.redirected) {
			return;
		}
		const html = await r.text(),
			neuf = Object.assign(document.createElement("iframe"), {
				title: "Aperçu de la page de vos invités",
				srcdoc: html,
			});
		neuf.classList.add("prepare");
		neuf.addEventListener("load", async () => {
			if (signal.aborted) {
				neuf.remove();
				return;
			}
			const doc = neuf.contentDocument;
			ajuster();
			// Dans l'aperçu, on regarde : ni envoi de réponse, ni page qui s'ouvre.
			doc.addEventListener("submit", (ev) => ev.preventDefault(), true);
			doc.addEventListener(
				"click",
				(ev) => {
					if (ev.target.closest("a, [data-telecharger]")) {
						ev.preventDefault();
						ev.stopPropagation();
					}
				},
				true,
			);
			if (!anime) {
				// Seul un changement d'animation la rejoue.
				doc.querySelector("[data-apparition]")?.removeAttribute("data-apparition");
			}
			await Promise.race([
				doc.fonts.ready,
				new Promise((ok) => {
					setTimeout(ok, 700);
				}),
			]);
			placer(doc, ou, cadre?.contentDocument?.scrollingElement?.scrollTop ?? 0);
			const ancien = cadre;
			cadre = neuf;
			neuf.classList.remove("prepare");
			setTimeout(() => ancien?.remove(), 180);
		});
		vue.append(neuf);
		ajuster();
	} catch (error) {
		if (error.name !== "AbortError") {
			console.warn(error);
		}
	}
}
const bientot = (ou, anime) => {
	clearTimeout(attente);
	attente = setTimeout(() => montrer(ou, anime), 220);
};

/** La rubrique que touche un champ, pour y conduire l'aperçu. */
function rubriqueDe(champ) {
	const ligne = champ.closest("li[data-cle]");
	return ligne
		? ligne.dataset.cle
		: ({ disposition: "galerie", cadre: "galerie" }[champ.name] ?? "");
}
form.addEventListener("input", ({ target }) => {
	if (target.type === "color") {
		form.elements.palette.value = "libre";
	} else if (target.name === "palette" && target.dataset.teintes) {
		// « Mes couleurs » part de la dernière palette regardée.
		for (const [n, teinte] of target.dataset.teintes.split(",").entries()) {
			form.elements[["couleur_fond", "couleur_encre", "couleur_accent"][n]].value = teinte;
		}
	}
	const anime = target.name === "apparition";
	bientot(anime || target.name === "presentation" ? "suite" : rubriqueDe(target), anime);
});
// Ouvrir un volet amène l'aperçu à ce qu'il change.
for (const volet of form.querySelectorAll("details")) {
	volet.addEventListener("toggle", () => {
		const doc = cadre?.contentDocument;
		if (volet.open && doc?.querySelector(".suite")) {
			placer(doc, volet.dataset.voir === "haut" ? "" : volet.dataset.voir, 0);
		}
	});
}
form.querySelector("[data-revoir]").addEventListener("click", () => montrer("suite", true));

// Les rubriques : une ligne cachée ou vide ne compte pas quand on monte ou descend.
const visibles = () => [...liste.children].filter((x) => !x.hidden);
function bornes() {
	const l = visibles();
	for (const [n, x] of l.entries()) {
		x.querySelector("[data-sens='-1']").disabled = n === 0;
		x.querySelector("[data-sens='1']").disabled = n === l.length - 1;
	}
}
liste.addEventListener("click", ({ target }) => {
	const bouton = target.closest("[data-sens]");
	if (!bouton) {
		return;
	}
	const ligne = bouton.closest("li"),
		l = visibles(),
		autre = l[l.indexOf(ligne) + Number(bouton.dataset.sens)];
	if (bouton.dataset.sens === "1") {
		autre.after(ligne);
	} else {
		autre.before(ligne);
	}
	bornes();
	(bouton.disabled ? ligne.querySelector("[data-sens]:not(:disabled)") : bouton).focus();
	bientot(ligne.dataset.cle);
});
const ajouter = form.querySelector("[data-ajouter]");
ajouter.addEventListener("click", () => {
	const caches = [...liste.children].filter((x) => x.hidden),
		ligne = caches[0];
	ligne.hidden = false;
	ligne.querySelector("[type=checkbox]").checked = true;
	ajouter.hidden = caches.length === 1;
	bornes();
	ligne.querySelector("[name^=titre]").focus();
});
bornes();
void montrer();
