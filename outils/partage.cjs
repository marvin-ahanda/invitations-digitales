// Image montrée quand on partage la page d'accueil (1200 × 630), enregistrée dans public/partage.jpg :
// le titre et quatre cartons, devant les bandes qui défilent.
// Usage : npm run dev, puis node outils/partage.cjs   (nécessite Playwright et Chromium)
const { chromium } = require("playwright");
const path = require("node:path");

(async () => {
	const nav = await chromium.launch();
	const page = await nav.newPage({
		viewport: { width: 1200, height: 630 },
		reducedMotion: "reduce",
	});
	await page.goto(process.argv[2] ?? "http://localhost:8787/");
	await page.addStyleTag({
		content: `
			.entete, .heros ~ *, .heros > :not(.bandes, h1, .appel), .appel > :not(.extrait), .appel::before { display: none !important }
			.heros { height: 630px; min-height: 0; padding-top: 62px; align-content: start; grid-template-rows: none }
			.bandes { bottom: 0; mask: none }
			.bandes > div { top: -110px }
			h1 { font-size: 106px }
			.appel { margin-top: 74px; background: none; box-shadow: none; border: 0 }
			.extrait:nth-child(n) { --h: 340px; bottom: auto; top: 0 }
			.extrait:nth-child(1) { left: -60px; top: 34px; rotate: -2deg }
			.extrait:nth-child(2) { left: 166px }
			.extrait:nth-child(3) { right: 166px }
			.extrait:nth-child(4) { right: -60px; top: 34px; rotate: 2deg }`,
	});
	await page.evaluate(() => document.fonts.ready);
	await page.waitForTimeout(500);
	await page.screenshot({
		path: path.join(__dirname, "..", "public", "partage.jpg"),
		type: "jpeg",
		quality: 74,
	});
	await nav.close();
})();
