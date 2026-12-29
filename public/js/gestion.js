import { carre, telecharger } from "./image.js";

for (const b of document.querySelectorAll("[data-telecharger]")) {
	b.addEventListener("click", () => telecharger(b));
}

for (const b of document.querySelectorAll("[data-copier]")) {
	b.addEventListener("click", async () => {
		const texte = b.textContent;
		try {
			await navigator.clipboard.writeText(b.dataset.copier);
			b.textContent = b.dataset.dit ?? "Lien copié";
			setTimeout(() => {
				b.textContent = texte;
			}, 2000);
		} catch {
			prompt("Copiez ceci :", b.dataset.copier);
		}
	});
}

// Au retour de WhatsApp, la liste montre que l'invitation est partie.
let envoi = false;
document.addEventListener("submit", (ev) => {
	envoi ||= ev.target.target === "_blank";
});
document.addEventListener("visibilitychange", () => {
	if (envoi && document.visibilityState === "visible") {
		location.reload();
	}
});

// Prépare l'image montrée par WhatsApp quand le carton a changé.
const zone = document.querySelector("[data-apercu]");
if (zone) {
	const r = await fetch(zone.dataset.apercu, {
		method: "POST",
		headers: { "Content-Type": "image/jpeg" },
		body: await carre(zone.querySelector("[data-image]")),
	});
	if (!r.ok) {
		console.error("Image d'aperçu refusée :", r.status);
	}
}
