// Dessine les décors des cartons (1080 × 1920) et les enregistre dans public/decors.
// Usage : node outils/decors.cjs [thème…]   (nécessite Playwright avec Chromium, et Python avec Pillow)
const { chromium } = require("playwright");
const path = require("node:path");
const W = 1080,
	H = 1920;

let graine = 1;
const alea = (a = 0, b = 1) => {
	graine = (graine * 16_807) % 2_147_483_647;
	return a + (b - a) * (graine / 2_147_483_647);
};
const place = (x, y, rot, contenu, ech = 1) =>
	`<g transform="translate(${x} ${y}) rotate(${rot}) scale(${ech})">${contenu}</g>`;
const lineaire = (id, a, b, vertical = true) =>
	`<linearGradient id="${id}" x1="0" y1="0" x2="${vertical ? 0 : 1}" y2="${vertical ? 1 : 0}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;

function wax(p) {
	const medaillon = (r) => {
		const tour = (n, d, forme) =>
			Array.from(
				{ length: n },
				(_, i) => `<g transform="rotate(${(i * 360) / n}) translate(0 ${-d})">${forme}</g>`,
			).join("");
		return `<circle r="${r}" fill="${p.c}"/><circle r="${r * 0.93}" fill="${p.a}"/>
      ${tour(16, r * 0.8, `<path d="M0 ${-r * 0.13}L${r * 0.11} ${r * 0.1}H${-r * 0.11}Z" fill="${p.b}"/>`)}
      <circle r="${r * 0.66}" fill="${p.d}"/>
      ${tour(12, r * 0.47, `<ellipse rx="${r * 0.095}" ry="${r * 0.17}" fill="${p.c}"/><ellipse rx="${r * 0.04}" ry="${r * 0.1}" fill="${p.a}"/>`)}
      <circle r="${r * 0.27}" fill="${p.b}"/><circle r="${r * 0.18}" fill="${p.a}"/><circle r="${r * 0.08}" fill="${p.d}"/>`;
	};
	const t = 270,
		tv = H / 7;
	let s = `<rect width="${W}" height="${H}" fill="${p.b}"/>`;
	for (let y = 0; y <= 7; y++) {
		for (let x = 0; x <= 4; x++) {
			s += place(x * t, y * tv, 0, medaillon(118));
			if (x < 4 && y < 7) {
				s += place(
					(x + 0.5) * t,
					(y + 0.5) * tv,
					45,
					`<rect x="-52" y="-52" width="104" height="104" fill="${p.a}"/><rect x="-36" y="-36" width="72" height="72" fill="${p.c}"/><rect x="-17" y="-17" width="34" height="34" fill="${p.d}"/>`,
				);
				for (const a of [0, 90, 180, 270])
					s += place((x + 0.5) * t, (y + 0.5) * tv, a, `<circle cy="-94" r="9" fill="${p.a}"/>`);
			}
		}
	}
	const panneau = (m, c) => {
		const x = 130 + m,
			y = 230 + m,
			w = W - 2 * x,
			h = H - 2 * y,
			e = 110;
		return `<path d="M${x + e} ${y}H${x + w - e}A${e} ${e} 0 0 0 ${x + w} ${y + e}V${y + h - e}A${e} ${e} 0 0 0 ${x + w - e} ${y + h}H${x + e}A${e} ${e} 0 0 0 ${x} ${y + h - e}V${y + e}A${e} ${e} 0 0 0 ${x + e} ${y}Z" fill="${c}"/>`;
	};
	return s + panneau(-22, p.d) + panneau(-8, p.c) + panneau(6, p.b) + panneau(16, p.panneau);
}

function nuit(p) {
	const etoiles = Array.from(
		{ length: 230 },
		() =>
			`<circle cx="${alea(0, W)}" cy="${Math.pow(alea(), 1.3) * 1500}" r="${alea(1, 3.6)}" fill="${p.etoile}" opacity="${alea(0.3, 1)}"/>`,
	).join("");
	const branche = (x, y, a, l, w, n) => {
		if (!n) {
			return `<ellipse cx="${x}" cy="${y}" rx="${l * 1.7}" ry="${l * 0.8}" fill="${p.sol2}"/>`;
		}
		const x2 = x + Math.sin(a) * l,
			y2 = y - Math.cos(a) * l;
		return (
			`<path d="M${x} ${y}Q${x + Math.sin(a) * l * 0.3} ${y - Math.cos(a) * l * 0.7} ${x2} ${y2}" stroke="${p.sol2}" stroke-width="${w}" stroke-linecap="round" fill="none"/>` +
			[-0.55, 0.1, 0.6]
				.map((d) => branche(x2, y2, a + d * alea(0.8, 1.2), l * 0.66, w * 0.55, n - 1))
				.join("")
		);
	};
	const baobab = (x, y, e) =>
		place(
			x,
			y,
			0,
			`<path d="M-62 20C-34 -60 -48 -170 -58 -260L-20 -240L4 -275L30 -240L62 -262C46 -170 36 -60 70 20Z" fill="${p.sol2}"/>` +
				[
					[-50, -250, -0.75],
					[0, -262, 0],
					[52, -252, 0.75],
				]
					.map(([a, b, r]) => branche(a, b, r, 90, 26, 3))
					.join(""),
			e,
		);
	const guirlande = (x1, y1, x2, y2, c, n) => {
		let s = `<path d="M${x1} ${y1}Q${(x1 + x2) / 2} ${c} ${x2} ${y2}" stroke="${p.fil}" stroke-width="3" fill="none"/>`;
		for (let i = 1; i < n; i++) {
			const t = i / n,
				x = (1 - t) ** 2 * x1 + (2 * t * (1 - t) * (x1 + x2)) / 2 + t * t * x2,
				y = (1 - t) ** 2 * y1 + 2 * t * (1 - t) * c + t * t * y2;
			s += `<circle cx="${x}" cy="${y + 20}" r="46" fill="url(#halo)"/><rect x="${x - 5}" y="${y - 2}" width="10" height="13" fill="${p.fil}"/><circle cx="${x}" cy="${y + 20}" r="12" fill="${p.lampe}"/>`;
		}
		return s;
	};
	return `<defs>${lineaire("ciel", p.ciel, p.ciel2)}<radialGradient id="halo"><stop stop-color="${p.lampe}" stop-opacity=".55"/><stop offset="1" stop-color="${p.lampe}" stop-opacity="0"/></radialGradient>
    <radialGradient id="lueur"><stop offset=".3" stop-color="${p.lune}" stop-opacity=".4"/><stop offset="1" stop-color="${p.lune}" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#ciel)"/>${etoiles}
    <circle cx="800" cy="330" r="330" fill="url(#lueur)"/><circle cx="800" cy="330" r="118" fill="${p.lune}"/><circle cx="760" cy="300" r="22" fill="${p.lune2}"/><circle cx="832" cy="362" r="31" fill="${p.lune2}"/><circle cx="822" cy="272" r="13" fill="${p.lune2}"/>
    ${guirlande(-20, 40, 640, -10, 330, 9)}${guirlande(560, -10, 1110, 120, 230, 7)}
    <path d="M0 1650C220 1560 420 1610 620 1580S960 1530 1080 1590V1920H0Z" fill="${p.sol}"/>
    ${baobab(215, 1770, 1)}${baobab(905, 1720, 0.72)}
    <path d="M0 1770C260 1700 480 1780 700 1740S980 1700 1080 1730V1920H0Z" fill="${p.sol2}"/>
    ${guirlande(270, 1520, 850, 1535, 1690, 9)}`;
}

const decors = {
	wax: [
		wax,
		{
			cobalt: { a: "#ffc61a", b: "#1436a8", c: "#ff5a1f", d: "#0b1b54", panneau: "#1436a8" },
		},
	],
	nuit: [
		nuit,
		{
			minuit: {
				ciel: "#0d1440",
				ciel2: "#4a3f8f",
				etoile: "#fff",
				lune: "#fff2cf",
				lune2: "#ecd9a8",
				fil: "#080c28",
				lampe: "#ffd873",
				sol: "#2a2768",
				sol2: "#0b0f30",
			},
		},
	],
};

Object.assign(decors, require("./decors-premium.cjs")({ W, H, alea, place, lineaire }));
// Les motifs denses pèsent lourd : leur qualité baisse jusqu'où l'œil ne voit pas la différence.
const QUALITE = {
	roses: 66,
	ndop: 52,
	toghu: 44,
	marbre: 66,
	deco: 50,
	aura: 74,
};
// Un dessin en aplats se compresse mieux sans perte : nombre de teintes gardées.
const TEINTES = { wax: 40 };

(async () => {
	const choix = process.argv.slice(2);
	const nav = await chromium.launch();
	const page = await nav.newPage({ viewport: { width: W, height: H } });
	const { execFileSync } = require("node:child_process");
	for (const [theme, [dessin, variantes]] of Object.entries(decors)) {
		if (choix.length && !choix.includes(theme)) {
			continue;
		}
		for (const [nom, palette] of Object.entries(variantes)) {
			graine = 42;
			await page.setContent(
				`<body style="margin:0"><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block">${dessin(palette)}</svg>`,
			);
			const png = await page.screenshot();
			const base = path.join(__dirname, "..", "public", "decors", `${theme}-${nom}`);
			execFileSync(
				"python3",
				[
					"-c",
					`import sys,io
from PIL import Image
i=Image.open(io.BytesIO(sys.stdin.buffer.read())).convert("RGB")
q,t=map(int,sys.argv[2:])
def ecrire(i,nom,q):
	if t: i.quantize(t,dither=Image.Dither.NONE).convert("RGB").save(nom,lossless=True,quality=100,method=6)
	else: i.save(nom,quality=q,method=6)
ecrire(i,sys.argv[1]+".webp",q)
ecrire(i.resize((360,640),Image.LANCZOS),sys.argv[1]+"-mini.webp",min(80,q+8))`,
					base,
					String(QUALITE[theme] ?? 84),
					String(TEINTES[theme] ?? 0),
				],
				{ input: png },
			);
		}
	}
	await nav.close();
})();
