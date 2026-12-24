// Image montrée quand on partage la page d'accueil (1200 × 630), enregistrée dans public/partage.jpg :
// l'enveloppe de la vedette, au moment où le carton en sort.
// Usage : npm run dev, puis node outils/partage.cjs   (nécessite Playwright et Chromium)
const { chromium } = require("playwright");
const path = require("node:path");

(async () => {
	const nav = await chromium.launch();
	const page = await nav.newPage({ viewport: { width: 1200, height: 630 } });
	await page.goto(process.argv[2] ?? "http://localhost:8787/");
	await page.addStyleTag({
		content:
			".heros{position:fixed;inset:0;z-index:9;padding-top:0}.heros p,.heros .bouton{display:none}",
	});
	await page.evaluate(() => document.fonts.ready);
	await page.waitForSelector(".vedette .ouverte");
	await page.evaluate(() => {
		for (const a of document.getAnimations()) {
			a.pause();
			a.currentTime = 1450;
		}
	});
	await page.screenshot({
		path: path.join(__dirname, "..", "public", "partage.jpg"),
		type: "jpeg",
		quality: 85,
	});
	await nav.close();
})();
