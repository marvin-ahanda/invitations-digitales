const form = document.getElementById("editeur"),
	apercu = document.getElementById("apercu");

// Aperçu : le serveur rend le même carton que celui des invités.
let attente, requete;
function rafraichir() {
	clearTimeout(attente);
	attente = setTimeout(async () => {
		requete?.abort();
		requete = new AbortController();
		try {
			const r = await fetch("/evenements/apercu", {
				method: "POST",
				body: new URLSearchParams(new FormData(form)),
				signal: requete.signal,
			});
			if (r.ok && !r.redirected) {
				apercu.innerHTML = await r.text();
			}
		} catch (error) {
			if (error.name !== "AbortError") {
				console.error(error);
			}
		}
	}, 200);
}
form.addEventListener("input", rafraichir);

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
	rafraichir();
});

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
