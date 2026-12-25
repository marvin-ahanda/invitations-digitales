// Remplit la liste avec un fichier CSV lu sur l'appareil. Il n'est pas envoyé.
const zone = document.querySelector("[data-csv]");
zone.hidden = false;
zone.querySelector("input").addEventListener("change", async ({ target }) => {
	const [fichier] = target.files;
	if (fichier) {
		const octets = await fichier.arrayBuffer();
		let texte;
		try {
			texte = new TextDecoder("utf-8", { fatal: true }).decode(octets);
		} catch {
			texte = new TextDecoder("windows-1252").decode(octets); // CSV d'un Excel ancien
		}
		document.getElementById("liste").value = texte;
	}
});
