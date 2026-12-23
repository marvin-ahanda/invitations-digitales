// Le mot de passe ne quitte jamais l'appareil : seule une clé calculée ici est envoyée.
// Le calcul est volontairement long, pour décourager qui essaierait des mots de passe en série.
// L'adresse e-mail entre dans la clé : la changer un jour obligera à redemander le mot de passe.
const TOURS = 600_000;
const form = document.querySelector("[data-mdp]"),
	champ = document.getElementById("mdp"),
	bouton = form.querySelector("button");
const libelle = bouton.textContent;

async function calculer(email, mdp) {
	const octets = (s) => new TextEncoder().encode(s);
	const base = await crypto.subtle.importKey(
		"raw",
		octets(mdp.normalize("NFKC")),
		"PBKDF2",
		false,
		["deriveBits"],
	);
	const salt = octets(`invitations-digitales:${email.trim().toLowerCase()}`);
	const bits = await crypto.subtle.deriveBits(
		{ name: "PBKDF2", hash: "SHA-256", salt, iterations: TOURS },
		base,
		256,
	);
	return [...new Uint8Array(bits)].map((x) => x.toString(16).padStart(2, "0")).join("");
}

champ.addEventListener("input", () => champ.setCustomValidity(""));
form.addEventListener("submit", async (ev) => {
	ev.preventDefault();
	if (champ.autocomplete === "new-password" && /^\d+$/.test(champ.value)) {
		champ.setCustomValidity(
			"Ajoutez des lettres : des chiffres seuls sont trop faciles à deviner.",
		);
		champ.reportValidity();
		return;
	}
	bouton.disabled = true;
	bouton.textContent = "Un instant…";
	try {
		form.elements.cle.value = await calculer(form.elements.email.value, champ.value);
		form.submit();
	} catch (error) {
		console.error(error);
		bouton.disabled = false;
		bouton.textContent = libelle;
		alert(
			"Votre navigateur n'a pas pu protéger le mot de passe. Mettez-le à jour, puis réessayez.",
		);
	}
});
// Retour en arrière : la page revient telle qu'on l'a quittée.
addEventListener("pageshow", () => {
	bouton.disabled = false;
	bouton.textContent = libelle;
});
