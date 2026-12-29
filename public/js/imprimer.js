// Le livre d'or : la fenêtre d'impression du téléphone ou de l'ordinateur sait aussi enregistrer en PDF.
document.querySelector("[data-imprimer]").addEventListener("click", async () => {
	// Sans attendre les écritures, le livre partirait dans une police ordinaire.
	await document.fonts.ready;
	print();
});
