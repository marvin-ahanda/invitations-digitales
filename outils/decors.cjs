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

// Demi-largeur d'une feuille (en part de w) à une hauteur donnée (en part de l), sur la courbe de son bord.
const bord = (h) => {
	let t = 0;
	while (0.75 * t * (1 - t) ** 2 + 2.1 * t ** 2 * (1 - t) + t ** 3 < h) t += 0.002;
	return 3 * t * (1 - t);
};
const nervure = (l, w, t) =>
	`M0 ${-l * t}Q${w * 0.5 * bord(t + 0.05)} ${-l * (t + 0.05)} ${w * 0.8 * bord(t + 0.12)} ${-l * (t + 0.12)}`;
const feuille = (l, w, clair, sombre) => `
  <path d="M0 0C${w} ${-l * 0.25} ${w} ${-l * 0.7} 0 ${-l}C${-w} ${-l * 0.7} ${-w} ${-l * 0.25} 0 0" fill="${clair}"/>
  <path d="M0 0C${w} ${-l * 0.25} ${w} ${-l * 0.7} 0 ${-l}Z" fill="${sombre}"/>
  <path d="${[0.2, 0.35, 0.5, 0.65, 0.8].map((t) => nervure(l, w, t)).join("")}" stroke="${clair}" stroke-width="2.5" fill="none" opacity=".75"/>
  <path d="M0 0V${-l * 0.96}" stroke="${clair}" stroke-width="4"/>`;

function hibiscus(p) {
	const fleur = (x, y, r, rot, t) => {
		const petale = `<path d="M0 0C${-0.5 * r} ${-0.2 * r} ${-0.78 * r} ${-0.72 * r} ${-0.42 * r} ${-0.93 * r}Q${-0.3 * r} ${-1.04 * r} ${-0.17 * r} ${-0.95 * r}Q${-0.04 * r} ${-1.08 * r} ${0.1 * r} ${-0.97 * r}Q${0.26 * r} ${-1.05 * r} ${0.38 * r} ${-0.9 * r}C${0.74 * r} ${-0.66 * r} ${0.44 * r} ${-0.2 * r} 0 0" fill="url(#petale${t})"/>
      <path d="M0 0C${0.12 * r} ${-0.35 * r} ${0.5 * r} ${-0.5 * r} ${0.5 * r} ${-0.76 * r}C${0.6 * r} ${-0.45 * r} ${0.3 * r} ${-0.15 * r} 0 0" fill="${p.ombre}" opacity=".28"/>
      ${[-0.3, -0.15, 0, 0.15, 0.28].map((k) => `<path d="M0 ${-0.12 * r}Q${k * 0.5 * r} ${-0.5 * r} ${k * 1.25 * r} ${-0.82 * r}" stroke="${p.ombre}" stroke-width="${r * 0.012}" fill="none" opacity=".4"/>`).join("")}`;
		const grains = Array.from({ length: 16 }, (_, i) => {
			const t = 0.5 + i / 32;
			return `<circle cx="${0.5 * r * t + alea(-0.07, 0.07) * r}" cy="${-0.62 * r * t + alea(-0.07, 0.07) * r}" r="${r * 0.028}" fill="${p.pollen}"/>`;
		}).join("");
		return place(
			x,
			y,
			rot,
			[0, 144, 288, 72, 216]
				.map((a) => `<g transform="rotate(${a + alea(-5, 5)})">${petale}</g>`)
				.join("") +
				`<circle r="${0.13 * r}" fill="${p.coeur}"/><path d="M0 0Q${0.2 * r} ${-0.38 * r} ${0.52 * r} ${-0.64 * r}" stroke="${p.pistil}" stroke-width="${r * 0.05}" stroke-linecap="round" fill="none"/>${grains}`,
		);
	};
	const f = (x, y, rot, l, w, s = 0) =>
		place(x, y, rot, feuille(l, w, s ? p.f3 : p.f1, s ? p.f4 : p.f2));
	return `<defs>${lineaire("fond", p.fond, p.fond2)}
    ${[0, 1].map((i) => `<radialGradient id="petale${i}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="230"><stop stop-color="${p.coeur}"/><stop offset=".3" stop-color="${i ? p.b1 : p.a1}"/><stop offset="1" stop-color="${i ? p.b2 : p.a2}"/></radialGradient>`).join("")}</defs>
    <rect width="${W}" height="${H}" fill="url(#fond)"/>
    ${f(330, 60, 118, 420, 95, 1)}${f(760, 70, 235, 400, 90, 1)}${f(150, 230, 172, 430, 100, 1)}${f(960, 210, 186, 400, 95, 1)}
    ${f(250, 150, 140, 370, 88)}${f(60, 280, 158, 330, 80)}${f(560, 10, 165, 250, 70)}${f(840, 130, 222, 340, 84)}${f(1010, 240, 205, 330, 80)}
    ${fleur(205, 165, 235, 20, 0)}${fleur(905, 130, 205, -40, 1)}${fleur(520, 15, 150, 170, 1)}${fleur(20, 430, 120, 60, 1)}
    ${f(180, 1760, 10, 440, 100, 1)}${f(900, 1700, -8, 440, 105, 1)}${f(420, 1860, 58, 380, 86, 1)}${f(690, 1870, -55, 380, 86, 1)}
    ${f(90, 1690, -14, 330, 80)}${f(990, 1640, 14, 340, 80)}${f(330, 1800, 38, 340, 84)}${f(760, 1790, -36, 340, 84)}${f(545, 1930, 0, 240, 70)}
    ${fleur(880, 1745, 250, -15, 0)}${fleur(190, 1790, 215, 35, 1)}${fleur(545, 1915, 160, 10, 0)}${fleur(1060, 1440, 115, -70, 1)}`;
}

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

function palmes(p) {
	const palme = (x, y, rot, l, courbe, c1, c2) => {
		let s = "";
		const n = 30;
		const pt = (t) => [courbe * t * t, -l * t];
		for (let i = 2; i <= n; i++) {
			const t = i / n,
				[a, b] = pt(t),
				long = l * 0.46 * Math.sin(Math.PI * Math.min(1, 0.16 + t * 0.8)) + 26,
				pente = (Math.atan2(2 * courbe * t, l) * 180) / Math.PI;
			for (const c of [-1, 1]) {
				s += place(
					a,
					b,
					pente + c * (74 - 46 * t),
					`<path d="M0 0C${l * 0.021} ${-long * 0.3} ${l * 0.017} ${-long * 0.7} 0 ${-long}C${-l * 0.017} ${-long * 0.7} ${-l * 0.021} ${-long * 0.3} 0 0" fill="${c > 0 ? c1 : c2}"/>`,
				);
			}
		}
		return place(
			x,
			y,
			rot,
			s +
				`<path d="M0 0Q0 ${-l * 0.5} ${courbe} ${-l}" stroke="${p.nerf}" stroke-width="7" fill="none" stroke-linecap="round"/>`,
		);
	};
	return `<defs>${lineaire("fond", p.fond, p.fond2)}${lineaire("soleil", p.soleil, p.soleil2)}</defs><rect width="${W}" height="${H}" fill="url(#fond)"/>
    <circle cx="540" cy="250" r="215" fill="url(#soleil)"/>
    ${palme(-60, 60, 118, 720, -120, p.v5, p.v6)}${palme(1140, 60, -118, 720, 120, p.v5, p.v6)}
    ${palme(-40, -60, 142, 720, -110, p.v3, p.v4)}${palme(1120, -60, -142, 720, 110, p.v3, p.v4)}
    ${palme(-80, -20, 92, 560, 130, p.v1, p.v2)}${palme(1160, -20, -92, 560, -130, p.v1, p.v2)}
    ${palme(-60, 1900, 32, 660, 130, p.v5, p.v6)}${palme(1140, 1900, -32, 660, -130, p.v5, p.v6)}
    ${palme(-60, 1960, 58, 700, 130, p.v3, p.v4)}${palme(1140, 1960, -58, 700, -130, p.v3, p.v4)}
    ${palme(-30, 1980, 8, 620, -60, p.v1, p.v2)}${palme(1110, 1980, -8, 620, 60, p.v1, p.v2)}`;
}

function confettis(p) {
	const ballon = (x, y, r, rot, c, o, fil = 420) =>
		place(
			x,
			y,
			rot,
			`<path d="M0 ${r * 1.3}Q${r * 0.3} ${r * 1.3 + fil * 0.4} 0 ${r * 1.3 + fil}" stroke="${p.fil}" stroke-width="3" fill="none"/>
    <path d="M0 ${r * 1.22}C${-r * 0.75} ${r * 0.95} ${-r} ${r * 0.35} ${-r} ${-r * 0.05}A${r} ${r} 0 0 1 ${r} ${-r * 0.05}C${r} ${r * 0.35} ${r * 0.75} ${r * 0.95} 0 ${r * 1.22}Z" fill="${c}"/>
    <path d="M0 ${r * 1.22}C${r * 0.3} ${r * 0.8} ${r * 0.75} ${r * 0.3} ${r * 0.5} ${-r * 0.85}A${r} ${r} 0 0 1 ${r} ${-r * 0.05}C${r} ${r * 0.35} ${r * 0.75} ${r * 0.95} 0 ${r * 1.22}Z" fill="${o}"/>
    <path d="M${-r * 0.1} ${r * 1.34}L0 ${r * 1.18}L${r * 0.1} ${r * 1.34}Z" fill="${o}"/><ellipse cx="${-r * 0.45}" cy="${-r * 0.45}" rx="${r * 0.13}" ry="${r * 0.25}" transform="rotate(35 ${-r * 0.45} ${-r * 0.45})" fill="#fff" opacity=".7"/>`,
		);
	let s = `<rect width="${W}" height="${H}" fill="${p.fond}"/>`;
	for (let i = 0; i < 210; i++) {
		const x = alea(0, W),
			y = alea(0, H);
		if (x > 130 && x < 950 && y > 450 && y < 1490) {
			continue;
		}
		const c = p.c[Math.floor(alea(0, p.c.length))][0],
			k = alea();
		s += place(
			x,
			y,
			alea(0, 360),
			k < 0.4
				? `<rect x="-14" y="-6" width="28" height="12" fill="${c}"/>`
				: k < 0.7
					? `<circle r="8" fill="${c}"/>`
					: `<path d="M-24 0Q-12 -18 0 0T24 0" stroke="${c}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
		);
	}
	const b = (x, y, r, rot, i, fil) => ballon(x, y, r, rot, ...p.c[i], fil);
	return (
		s +
		b(330, 100, 112, 8, 3, 150) +
		b(100, 150, 150, -6, 0, 330) +
		b(250, 290, 92, 7, 1, 200) +
		b(790, 90, 118, -8, 2, 160) +
		b(985, 190, 155, 6, 1, 300) +
		b(845, 310, 84, -5, 0, 170) +
		b(560, 60, 78, 3, 0, 130) +
		b(120, 1660, 140, 7, 2) +
		b(330, 1790, 120, -4, 0) +
		b(960, 1640, 148, -7, 3) +
		b(750, 1800, 125, 5, 1) +
		b(545, 1850, 92, 0, 2)
	);
}

function classique(p) {
	const rameau = (n, l, sens) => {
		let s = `<path d="M0 0Q${sens * l * 0.5} ${-l * 0.13} ${sens * l} ${l * 0.04}" stroke="${p.trait}" stroke-width="3" fill="none"/>`;
		for (let i = 1; i <= n; i++) {
			const t = i / n,
				x = sens * l * t,
				y = 2 * t * (1 - t) * -l * 0.13 + t * t * l * 0.04,
				g = 74 - 28 * t;
			for (const c of [-1, 1]) {
				s += place(
					x,
					y,
					sens * (90 + c * 46 * (i === n ? 0.4 : 1)),
					`<path d="M0 0C${g * 0.3} ${-g * 0.3} ${g * 0.26} ${-g * 0.75} 0 ${-g}C${-g * 0.26} ${-g * 0.75} ${-g * 0.3} ${-g * 0.3} 0 0" fill="${c > 0 ? p.feuille : p.feuille2}"/><path d="M0 0V${-g * 0.8}" stroke="${p.papier}" stroke-width="1.6"/>`,
				);
			}
			if (i % 2) {
				s += `<circle cx="${x}" cy="${y - 26}" r="7" fill="${p.trait}"/>`;
			}
		}
		return s;
	};
	const motif = `${rameau(8, 300, 1)}${rameau(8, 300, -1)}<circle r="11" fill="${p.trait}"/>`;
	const cadre = (m, w, r) =>
		`<path d="M${m + r} ${m}H${W - m - r}Q${W - m - r} ${m + r} ${W - m} ${m + r}V${H - m - r}Q${W - m - r} ${H - m - r} ${W - m - r} ${H - m}H${m + r}Q${m + r} ${H - m - r} ${m} ${H - m - r}V${m + r}Q${m + r} ${m + r} ${m + r} ${m}Z" fill="none" stroke="${p.trait}" stroke-width="${w}"/>`;
	return `<defs>${lineaire("fond", p.papier, p.papier2)}</defs><rect width="${W}" height="${H}" fill="${p.bord}"/><rect x="34" y="34" width="${W - 68}" height="${H - 68}" fill="url(#fond)"/>
    ${cadre(66, 5, 62)}${cadre(84, 1.8, 62)}${place(540, 285, 0, motif)}${place(540, 1635, 180, motif)}`;
}

const V = { f1: "#2f7a4d", f2: "#21613b", f3: "#1c5236", f4: "#15432b" };
const decors = {
	hibiscus: [
		hibiscus,
		{
			foret: {
				...V,
				fond: "#0f3d2b",
				fond2: "#0a2e20",
				a1: "#e0203f",
				a2: "#ff5a5f",
				b1: "#ff8fa3",
				b2: "#ffd0d6",
				ombre: "#8a0d2b",
				coeur: "#7d0a26",
				pistil: "#ffe9b8",
				pollen: "#ffc93c",
			},
			rose: {
				f1: "#4f9466",
				f2: "#3a7a51",
				f3: "#7fb58d",
				f4: "#6aa47a",
				fond: "#ffe3e6",
				fond2: "#ffd0d8",
				a1: "#d81e5b",
				a2: "#ff5f8f",
				b1: "#ff9a62",
				b2: "#ffd1a1",
				ombre: "#8f0f3c",
				coeur: "#8f0f3c",
				pistil: "#fff3cf",
				pollen: "#ffb703",
			},
			prune: {
				f1: "#5a7d5a",
				f2: "#466648",
				f3: "#3d5745",
				f4: "#304738",
				fond: "#451437",
				fond2: "#330d29",
				a1: "#ff7a3d",
				a2: "#ffb56b",
				b1: "#fff",
				b2: "#ffe6ef",
				ombre: "#a13a3a",
				coeur: "#8f1d3f",
				pistil: "#fff0c9",
				pollen: "#ffd23f",
			},
		},
	],
	wax: [
		wax,
		{
			cobalt: { a: "#ffc61a", b: "#1436a8", c: "#ff5a1f", d: "#0b1b54", panneau: "#1436a8" },
			soleil: { a: "#fff3d1", b: "#e8431f", c: "#0f6b6b", d: "#4a0f1c", panneau: "#ffcf33" },
			emeraude: { a: "#ffd84a", b: "#00694f", c: "#e63973", d: "#07332a", panneau: "#00593f" },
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
			crepuscule: {
				ciel: "#3b1452",
				ciel2: "#c9485b",
				etoile: "#ffe9e0",
				lune: "#ffe2bd",
				lune2: "#f5c795",
				fil: "#210a30",
				lampe: "#ffe08a",
				sol: "#7a2456",
				sol2: "#270b36",
			},
			lagune: {
				ciel: "#042f3a",
				ciel2: "#12706f",
				etoile: "#eafffb",
				lune: "#f3ffe9",
				lune2: "#cfe8cc",
				fil: "#021a21",
				lampe: "#ffe58f",
				sol: "#0b4c52",
				sol2: "#021f27",
			},
		},
	],
	palmes: [
		palmes,
		{
			aurore: {
				fond: "#ffd9c7",
				fond2: "#ffc3b8",
				soleil: "#ff7d5c",
				soleil2: "#ffb06b",
				v1: "#0f5b47",
				v2: "#0a4838",
				v3: "#2b8265",
				v4: "#1f7056",
				v5: "#7fb59a",
				v6: "#6da78a",
				nerf: "#0a3f31",
			},
			lagon: {
				fond: "#c9f0ec",
				fond2: "#a5e0de",
				soleil: "#fff2a8",
				soleil2: "#ffd35c",
				v1: "#0b4a5e",
				v2: "#083c4d",
				v3: "#1f7a86",
				v4: "#176974",
				v5: "#66b7b6",
				v6: "#55a8a8",
				nerf: "#063242",
			},
			jungle: {
				fond: "#0c3a2c",
				fond2: "#082a20",
				soleil: "#f4c84a",
				soleil2: "#ec8f3a",
				v1: "#3fa06f",
				v2: "#318a5d",
				v3: "#1f6d4b",
				v4: "#185d3f",
				v5: "#14503a",
				v6: "#114633",
				nerf: "#0a2e22",
			},
		},
	],
	confettis: [
		confettis,
		{
			fete: {
				fond: "#ffffff",
				fil: "#3b3b58",
				c: [
					["#ff3d6e", "#db1f51"],
					["#ffc400", "#eda600"],
					["#1fa2ff", "#0b83db"],
					["#7a3cff", "#5f22db"],
				],
			},
			bonbon: {
				fond: "#ffd6e8",
				fil: "#8c2f5c",
				c: [
					["#ff5fa2", "#e83f86"],
					["#ffffff", "#f3e3ec"],
					["#a06bff", "#8650e6"],
					["#ff9a5a", "#ec7d3a"],
				],
			},
			azur: {
				fond: "#103a8c",
				fil: "#a9c4ff",
				c: [
					["#ffd23f", "#eeb71c"],
					["#ff6b5e", "#e24d42"],
					["#5fd0ff", "#38b4e8"],
					["#ffffff", "#d9e4ff"],
				],
			},
		},
	],
	classique: [
		classique,
		{
			ivoire: {
				papier: "#ffffff",
				papier2: "#f7f7f4",
				bord: "#e6e6e1",
				trait: "#8f7434",
				feuille: "#b0934e",
				feuille2: "#cbb377",
			},
			encre: {
				papier: "#1c1c22",
				papier2: "#131318",
				bord: "#09090c",
				trait: "#c9ccd4",
				feuille: "#8e939f",
				feuille2: "#b1b5c0",
			},
			sauge: {
				papier: "#eaf0e6",
				papier2: "#dfe8da",
				bord: "#c3d1bc",
				trait: "#4a6b4d",
				feuille: "#5d8161",
				feuille2: "#83a585",
			},
		},
	],
};

Object.assign(decors, require("./decors-premium.cjs")({ W, H, alea, place, lineaire }));
// Les motifs denses pèsent lourd : leur qualité baisse jusqu'où l'œil ne voit pas la différence.
const QUALITE = {
	palmes: 60,
	roses: 66,
	ndop: 52,
	toghu: 44,
	marbre: 66,
	arche: 64,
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
