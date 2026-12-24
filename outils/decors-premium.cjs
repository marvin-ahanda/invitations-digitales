// Les décors haut de gamme : matières, dorures et ombres. Appelé par outils/decors.cjs.
module.exports = ({ W, H, alea, place, lineaire }) => {
	/** Une dorure continue sur toute la hauteur du carton. */
	const dorure = (id, c = ["#8a5a1c", "#d9a94e", "#fff1c2", "#c99334", "#8f5f1e", "#f3d488"]) =>
		`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${W}" y2="${H}">${[
			0, 0.1, 0.18, 0.27, 0.36, 0.46, 0.55, 0.63, 0.72, 0.82, 0.91, 1,
		]
			.map((o, i) => `<stop offset="${o}" stop-color="${c[i % c.length]}"/>`)
			.join("")}</linearGradient>`;
	/** Une dorure propre à chaque petite forme, qu'elle soit déplacée ou tournée. */
	const feuilleDor = `<linearGradient id="feuille-or" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fbe9b4"/><stop offset=".45" stop-color="#d8a748"/><stop offset="1" stop-color="#a9762b"/></linearGradient>`;
	const OR = "#cf9f4a";
	const ombre = (id, dy, flou, force, c = "#000") =>
		`<filter id="${id}" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="${dy}" stdDeviation="${flou}" flood-color="${c}" flood-opacity="${force}"/></filter>`;
	const polaire = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];
	const tour = (n, forme, depart = 0) =>
		Array.from(
			{ length: n },
			(_, i) => `<g transform="rotate(${depart + (i * 360) / n})">${forme}</g>`,
		).join("");

	/** Roses de papier : des couches de pétales ombrés, du bord vers le cœur. */
	function roses(p) {
		const rose = (x, y, r, rot, t) => {
			const c = p.fleurs[t];
			let s = "";
			const couches = [
				[6, 1, 0.66],
				[6, 0.86, 0.6],
				[5, 0.7, 0.55],
				[5, 0.55, 0.46],
				[4, 0.4, 0.36],
				[3, 0.26, 0.26],
			];
			for (const [n, [nombre, l, w]] of couches.entries()) {
				for (let i = 0; i < nombre; i++) {
					const a = (i * 360) / nombre + n * 34 + alea(-9, 9),
						L = l * r * alea(0.94, 1.05),
						K = w * r * alea(0.92, 1.08),
						creux = L * alea(0.9, 0.97);
					s += `<g transform="rotate(${a})" filter="url(#petale)"><path d="M0 ${r * 0.05}C${-K * 0.75} ${-L * 0.12} ${-K * 1.12} ${-L * 0.8} ${-K * 0.5} ${-L * 0.98}Q${-K * 0.18} ${-L * 1.06} 0 ${-creux}Q${K * 0.2} ${-L * 1.07} ${K * 0.52} ${-L * 0.96}C${K * 1.12} ${-L * 0.78} ${K * 0.75} ${-L * 0.12} 0 ${r * 0.05}Z" fill="url(#rose${t}-${Math.min(n, 3)})"/></g>`;
				}
			}
			s += `<path d="M${-r * 0.1} ${-r * 0.02}C${-r * 0.08} ${-r * 0.16} ${r * 0.13} ${-r * 0.14} ${r * 0.1} ${r * 0.02}C${r * 0.08} ${r * 0.12} ${-r * 0.06} ${r * 0.1} ${-r * 0.04} 0C${-r * 0.02} ${-r * 0.06} ${r * 0.05} ${-r * 0.05} ${r * 0.04} ${r * 0.02}" fill="${c[3]}" fill-opacity=".55" stroke="${c[4]}" stroke-width="${r * 0.018}" stroke-linecap="round"/>`;
			return place(x, y, rot, s);
		};
		const rameau = (x, y, rot, l, n, or) => {
			let s = `<path d="M0 0Q${l * 0.12} ${-l * 0.5} 0 ${-l}" stroke="${or ? OR : p.tige}" stroke-width="${or ? 4 : 5}" fill="none"/>`;
			for (let i = 1; i <= n; i++) {
				const t = i / n,
					g = l * (0.27 - 0.13 * t),
					X = l * 0.24 * t * (1 - t),
					Y = -l * t;
				for (const c of i === n ? [0] : [-1, 1]) {
					s += place(
						X,
						Y,
						c * (62 - 24 * t),
						or
							? `<path d="M0 0C${g * 0.26} ${-g * 0.3} ${g * 0.2} ${-g * 0.8} 0 ${-g}C${-g * 0.2} ${-g * 0.8} ${-g * 0.26} ${-g * 0.3} 0 0" fill="url(#feuille-or)"/><path d="M0 0V${-g * 0.86}" stroke="#7a4d12" stroke-opacity=".5" stroke-width="2"/>`
							: `<path d="M0 0C${g * 0.62} ${-g * 0.12} ${g * 0.56} ${-g * 0.86} 0 ${-g * 0.94}C${-g * 0.56} ${-g * 0.86} ${-g * 0.62} ${-g * 0.12} 0 0" fill="url(#feuille${(i + (c > 0 ? 1 : 0)) % 2})"/><path d="M0 0V${-g * 0.8}" stroke="${p.nervure}" stroke-width="2.4" opacity=".6"/>`,
					);
				}
			}
			return `<g filter="url(#leger)">${place(x, y, rot, s)}</g>`;
		};
		const perles = (points) =>
			points
				.map(
					([x, y, r]) =>
						`<circle cx="${x}" cy="${y}" r="${r}" fill="url(#feuille-or)" filter="url(#leger)"/>`,
				)
				.join("");
		return `<defs>${lineaire("fond", p.fond, p.fond2)}${dorure("or")}${feuilleDor}${ombre("petale", 5, 9, p.force, p.ombre)}${ombre("leger", 7, 9, p.force * 0.8, p.ombre)}
    <radialGradient id="lueur" cx=".5" cy=".48" r=".55"><stop stop-color="${p.lueur}" stop-opacity=".9"/><stop offset="1" stop-color="${p.lueur}" stop-opacity="0"/></radialGradient>
    ${p.fleurs
			.map((c, t) =>
				[0, 1, 2, 3]
					.map(
						(n) =>
							`<linearGradient id="rose${t}-${n}" x1="0" y1="1" x2="0" y2="0"><stop stop-color="${c[Math.min(4, n + 2)]}"/><stop offset=".55" stop-color="${c[Math.min(3, n < 2 ? 1 : 2)]}"/><stop offset="1" stop-color="${c[n < 2 ? 0 : 1]}"/></linearGradient>`,
					)
					.join(""),
			)
			.join("")}
    ${p.feuilles.map(([a, b], i) => `<linearGradient id="feuille${i}" x1="0" y1="1" x2="1" y2="0"><stop stop-color="${b}"/><stop offset="1" stop-color="${a}"/></linearGradient>`).join("")}</defs>
    <rect width="${W}" height="${H}" fill="url(#fond)"/><rect width="${W}" height="${H}" fill="url(#lueur)"/>
    <rect x="64" y="64" width="${W - 128}" height="${H - 128}" rx="4" fill="none" stroke="url(#or)" stroke-width="5"/><rect x="82" y="82" width="${W - 164}" height="${H - 164}" rx="2" fill="none" stroke="url(#or)" stroke-width="1.8"/>
    <g transform="translate(-70 -78) scale(.88)">${rameau(330, 190, 104, 430, 7, 1)}${rameau(180, 330, 172, 430, 7, 1)}${rameau(300, 260, 128, 420, 6)}${rameau(120, 300, 198, 400, 6)}${rameau(410, 120, 88, 400, 6)}${rameau(230, 330, 150, 380, 6)}
    ${rose(420, 118, 128, 40, 1)}${rose(112, 415, 118, 10, 1)}${rose(195, 178, 218, 0, 0)}${rose(560, 40, 84, 20, 2)}${rose(330, 330, 82, 70, 2)}${rose(40, 590, 66, 0, 0)}${perles(
			[
				[520, 215, 9],
				[560, 180, 6],
				[255, 560, 9],
				[215, 640, 6],
			],
		)}</g>
    <g transform="translate(${W * 0.12 + 70} ${H * 0.12 + 78}) scale(.88)">${rameau(750, 1730, -76, 430, 7, 1)}${rameau(900, 1590, -8, 430, 7, 1)}${rameau(780, 1660, -52, 420, 6)}${rameau(960, 1620, 18, 400, 6)}${rameau(670, 1800, -92, 400, 6)}${rameau(850, 1590, -30, 380, 6)}
    ${rose(660, 1802, 128, 100, 1)}${rose(968, 1505, 118, 60, 1)}${rose(885, 1742, 218, 180, 0)}${rose(520, 1880, 84, 20, 2)}${rose(750, 1590, 82, 30, 2)}${rose(1040, 1330, 66, 90, 0)}${perles(
			[
				[560, 1705, 9],
				[520, 1740, 6],
				[825, 1360, 9],
				[865, 1280, 6],
			],
		)}</g>`;
	}

	/** Ndop, l'étoffe indigo des Grassfields : des motifs cousus puis réservés à la teinture. */
	function ndop(p) {
		const c = 180,
			f = `fill="none" stroke="${p.motif}" stroke-width="7" stroke-linecap="round" stroke-dasharray="1 10.5"`,
			plein = `fill="${p.motif}"`;
		const losange = (r) => `<path d="M0 ${-r}L${r} 0L0 ${r}L${-r} 0Z" ${f}/>`;
		const motifs = [
			// losanges emboîtés
			`${losange(60)}${losange(42)}<path d="M0 -24L24 0L0 24L-24 0Z" ${plein}/>`,
			// damier
			[-3, -1, 1, 3]
				.flatMap((x, i) =>
					[-3, -1, 1, 3].map((y, j) =>
						(i + j) % 2
							? ""
							: `<rect x="${x * 15 - 13}" y="${y * 15 - 13}" width="26" height="26" rx="3" ${plein}/>`,
					),
				)
				.join(""),
			// l'araignée, signe de sagesse
			`<circle r="17" ${plein}/>${tour(8, `<path d="M0 -18L10 -36L0 -58" ${f}/>`)}`,
			// quatre triangles
			tour(4, `<path d="M0 -12L25 -56H-25Z" ${plein}/>`) + `<circle r="7" ${plein}/>`,
			// le double gong
			`<path d="M-34 52V0Q-34 -42 -12 -42H12Q34 -42 34 0V52Q17 60 17 8Q17 -14 0 -14T-17 8Q-17 60 -34 52Z" ${plein}/><path d="M0 -58V-44" stroke="${p.motif}" stroke-width="9"/>`,
			// le soleil
			`<circle r="24" ${plein}/><circle r="38" ${f}/>${tour(12, `<path d="M0 -46V-60" stroke="${p.motif}" stroke-width="8" stroke-linecap="round"/>`)}`,
			// chevrons
			[-36, -8, 20, 48]
				.map(
					(y) =>
						`<path d="M-56 ${y + 6}L-28 ${y - 18}L0 ${y + 6}L28 ${y - 18}L56 ${y + 6}" fill="none" stroke="${p.motif}" stroke-width="9" stroke-linejoin="round"/>`,
				)
				.join(""),
		];
		const ordre = [0, 3, 1, 5, 6, 2, 4];
		let s = "";
		for (let y = 0; y < 11; y++) {
			for (let x = 0; x < 6; x++) {
				s += place((x + 0.5) * c, (y + 0.5) * c - 30, 0, motifs[ordre[(x * 3 + y * 5) % 7]], 1.16);
			}
		}
		for (let x = 1; x < 6; x++) s += `<path d="M${x * c} 0V${H}" ${f} opacity=".75"/>`;
		for (let y = 0; y <= 11; y++) s += `<path d="M0 ${y * c - 30}H${W}" ${f} opacity=".75"/>`;
		const panneau = (m, attributs) =>
			`<path d="M${135 + m} ${352 + m}Q${540} ${120 + m * 1.15} ${W - 135 - m} ${352 + m}V${H - 352 - m}Q540 ${H - 120 - m * 1.15} ${135 + m} ${H - 352 - m}Z" ${attributs}/>`;
		return `<defs>${lineaire("fond", p.fond, p.fond2)}${lineaire("panneau", p.panneau, p.panneau2)}${dorure("or")}${ombre("pose", 10, 26, 0.6)}
    <filter id="fait-main" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="9" xChannelSelector="R" yChannelSelector="G"/></filter></defs>
    <rect width="${W}" height="${H}" fill="url(#fond)"/><g filter="url(#fait-main)">${s}</g>
    ${panneau(-14, `fill="${p.fond2}" filter="url(#pose)"`)}${panneau(0, `fill="url(#panneau)" stroke="url(#or)" stroke-width="7"`)}${panneau(22, `fill="none" stroke="url(#or)" stroke-width="2.2"`)}
    ${[330, H - 330]
			.map((y) =>
				place(
					540,
					y,
					0,
					`<path d="M0 -30L24 0L0 30L-24 0Z" fill="${p.or}"/><path d="M-120 0H-44M44 0H120" stroke="${p.or}" stroke-width="3"/><circle cx="-134" r="6" fill="${p.or}"/><circle cx="134" r="6" fill="${p.or}"/>`,
				),
			)
			.join("")}`;
	}

	/** Toghu, le velours brodé des Grassfields. Un trait épais en tirets très courts imite le point de broderie. */
	function toghu(p) {
		const fil = (d, c, l) =>
			`<path d="${d}" stroke="${c}" stroke-width="${l}" fill="none" stroke-dasharray="6.6 2"/><path d="${d}" stroke="#fff" stroke-opacity=".16" stroke-width="${l * 0.3}" fill="none"/>`;
		const arc = (r, a = 1) => `M${-r} 0A${r} ${r * a} 0 0 1 ${r} 0`;
		const soleil = (r) =>
			[
				[1, p.b1, 0.09],
				[0.86, p.b2, 0.1],
				[0.72, p.b3, 0.09],
				[0.42, p.b1, 0.09],
				[0.29, p.b4, 0.08],
			]
				.map(([k, c, l]) => fil(arc(r * k), c, r * l))
				.join("") +
			Array.from({ length: 9 }, (_, i) => {
				const a = -Math.PI / 2 + ((i + 0.5) * Math.PI) / 9,
					[x1, y1] = polaire(r * 0.49, a),
					[x2, y2] = polaire(r * 0.64, a);
				return fil(`M${x1} ${y1}L${x2} ${y2}`, i % 2 ? p.b4 : p.b2, r * 0.055);
			}).join("") +
			Array.from({ length: 13 }, (_, i) => {
				const a = -Math.PI / 2 + ((i + 0.5) * Math.PI) / 13,
					[x1, y1] = polaire(r * 1.08, a),
					[x2, y2] = polaire(r * 1.2, a);
				return fil(`M${x1} ${y1}L${x2} ${y2}`, i % 2 ? p.b3 : p.b1, r * 0.06);
			}).join("");
		const crosse = (x, y, e, sens) =>
			place(
				x,
				y,
				0,
				`<g transform="scale(${sens * e} ${e})">${fil("M0 0C0 -90 90 -130 120 -60C136 -10 70 14 58 -32", p.b1, 17)}${fil("M-22 0C-22 -120 122 -170 146 -58C162 32 34 40 32 -34", p.b2, 14)}${fil("M-42 0C-42 -146 150 -208 170 -56C186 66 8 66 8 -36", p.b3, 11)}</g>`,
			);
		const lisiere = (x) => {
			let s = "";
			for (let y = 500; y < H - 480; y += 62) {
				const c = [p.b1, p.b2, p.b3, p.b4][Math.round((y - 500) / 62) % 4];
				s += fil(`M${x - 17} ${y + 46}L${x} ${y + 10}L${x + 17} ${y + 46}`, c, 9);
			}
			return (
				s + fil(`M${x - 34} 470V${H - 470}`, p.b3, 7) + fil(`M${x + 34} 470V${H - 470}`, p.b3, 7)
			);
		};
		const bout = `${soleil(286)}${crosse(352, -2, 0.98, 1)}${crosse(-352, -2, 0.98, -1)}`;
		const bande = (y) =>
			fil(`M0 ${y}H${W}`, p.b2, 12) +
			fil(`M0 ${y + 20}H${W}`, p.b1, 12) +
			fil(`M0 ${y + 38}H${W}`, p.b3, 9);
		return `<defs>${dorure("or")}<radialGradient id="velours" cx=".5" cy=".46" r=".72"><stop stop-color="${p.clair}"/><stop offset=".62" stop-color="${p.fond}"/><stop offset="1" stop-color="${p.sombre}"/></radialGradient>
    <linearGradient id="reflet" x1="0" y1="0" x2="1" y2=".35"><stop stop-color="#fff" stop-opacity="0"/><stop offset=".38" stop-color="#fff" stop-opacity=".05"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset=".74" stop-color="#fff" stop-opacity=".045"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>${ombre("relief", 5, 4, 0.7)}</defs>
    <rect width="${W}" height="${H}" fill="url(#velours)"/><rect width="${W}" height="${H}" fill="url(#reflet)"/>
    <g filter="url(#relief)">${bande(26)}${place(540, 432, 0, bout)}${place(540, H - 432, 180, bout)}${bande(H - 64)}${lisiere(62)}${lisiere(W - 62)}</g>`;
	}

	/** Marbre veiné d'or, encadré d'une arche. Les veines suivent une ligne de niveau d'un bruit. */
	function marbre(p) {
		const veines = (id, seed, fx, fy, pic) =>
			`<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="${fx} ${fy}" numOctaves="5" seed="${seed}"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0"/><feComponentTransfer result="v"><feFuncA type="table" tableValues="${pic}"/></feComponentTransfer><feGaussianBlur in="v" stdDeviation="1.6" result="v"/><feComposite in="SourceGraphic" in2="v" operator="in"/></filter>`;
		const arche = (m, attributs) =>
			`<path d="M${118 + m} ${H - 150 - m}V${600}A${W / 2 - 118 - m} ${W / 2 - 118 - m} 0 0 1 ${W - 118 - m} 600V${H - 150 - m}Z" ${attributs}/>`;
		return `<defs>${lineaire("fond", p.fond, p.fond2)}${dorure("or")}${ombre("pose", 14, 34, p.force)}
    ${veines("nuage", 11, 0.0016, 0.0024, "0 0 0 0 .1 .5 .75 .3 .05 0 0 0")}${veines("fine", 23, 0.0023, 0.0034, "0 0 0 0 0 0 0 0 0 0 .05 .8 .05 0 0 0 0 0 0 0 0 0")}${veines("doree", 5, 0.0015, 0.0026, "0 0 0 0 0 0 0 0 0 0 0 .04 1 .04 0 0 0 0 0 0 0 0 0 0")}
    <linearGradient id="voile" x1="0" y1="0" x2="1" y2="1"><stop stop-color="${p.papier}" stop-opacity=".9"/><stop offset="1" stop-color="${p.papier2}" stop-opacity=".94"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#fond)"/><rect width="${W}" height="${H}" fill="${p.nuage}" filter="url(#nuage)"/><rect width="${W}" height="${H}" fill="${p.veine}" filter="url(#fine)"/><rect width="${W}" height="${H}" fill="url(#or)" filter="url(#doree)"/>
    ${arche(0, `fill="url(#voile)" filter="url(#pose)"`)}${arche(20, `fill="none" stroke="url(#or)" stroke-width="7"`)}${arche(40, `fill="none" stroke="url(#or)" stroke-width="2"`)}
    ${place(540, 372, 0, tour(12, `<path d="M0 -20C9 -34 7 -50 0 -62C-7 -50 -9 -34 0 -20" fill="url(#lame)"/>`) + `<circle r="9" fill="${p.or}"/>`)}<defs><linearGradient id="lame" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff1c2"/><stop offset="1" stop-color="${p.or}"/></linearGradient></defs>
    ${place(540, H - 262, 0, `<path d="M-150 0H-34M34 0H150" stroke="${p.or}" stroke-width="3"/><path d="M0 -20L18 0L0 20L-18 0Z" fill="${p.or}"/>`)}`;
	}

	/** Arches de papier superposées, soleil et herbes sèches. */
	function arche(p) {
		const porte = (x, y, r, c, h = H) =>
			`<path d="M${x - r} ${h}V${y}A${r} ${r} 0 0 1 ${x + r} ${y}V${h}Z" fill="${c}" filter="url(#pose)"/>`;
		const pampa = (x, y, rot, l, c1, c2) => {
			let s = `<path d="M0 0Q${l * 0.08} ${-l * 0.5} 0 ${-l * 0.62}" stroke="${p.tige}" stroke-width="5" fill="none"/>`;
			for (let i = 0; i < 74; i++) {
				const t = i / 74,
					Y = -l * (0.46 + 0.5 * t),
					g = l * 0.16 * Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.86)) + 8,
					sens = i % 2 ? 1 : -1;
				s += `<path d="M0 ${Y}q${sens * g * 0.5} ${-g * 0.2} ${sens * g} ${-g * alea(0.7, 1.25)}" stroke="${i % 3 ? c1 : c2}" stroke-width="${alea(3, 6)}" stroke-linecap="round" fill="none" opacity=".92"/>`;
			}
			return place(x, y, rot, s);
		};
		const eventail = (x, y, rot, l, c1, c2) => {
			let s = "";
			for (let i = -7; i <= 7; i++) {
				const g = l * (1 - Math.abs(i) * 0.028);
				s += `<g transform="rotate(${i * 9.6})"><path d="M0 0L${l * 0.05} ${-g * 0.72}L0 ${-g}L${-l * 0.05} ${-g * 0.72}Z" fill="${i % 2 ? c1 : c2}"/></g>`;
			}
			return place(
				x,
				y,
				rot,
				s + `<path d="M0 0V${l * 0.4}" stroke="${p.tige}" stroke-width="7"/>`,
			);
		};
		return `<defs>${lineaire("fond", p.fond, p.fond2)}${lineaire("papier", p.papier, p.papier2)}${ombre("pose", 8, 24, p.force, p.ombre)}${ombre("leger", 8, 10, p.force * 0.8, p.ombre)}<linearGradient id="soleil" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${p.soleil}"/><stop offset="1" stop-color="${p.soleil2}"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#fond)"/>
    ${porte(540, 560, 500, p.a1)}${porte(540, 580, 440, p.a2)}${porte(540, 602, 380, "url(#papier)")}
    <g filter="url(#leger)"><circle cx="540" cy="420" r="104" fill="url(#soleil)"/></g>
    <g filter="url(#leger)">${eventail(96, 1640, -14, 400, p.f1, p.f2)}${eventail(984, 1640, 14, 400, p.f1, p.f2)}${pampa(190, 1860, -9, 660, p.g1, p.g2)}${pampa(890, 1860, 9, 660, p.g1, p.g2)}</g>
    <g filter="url(#leger)">${eventail(255, 1800, 10, 300, p.f3, p.f4)}${eventail(825, 1800, -10, 300, p.f3, p.f4)}${pampa(60, 1900, -20, 520, p.g2, p.g1)}${pampa(1020, 1900, 20, 520, p.g2, p.g1)}</g>
    <path d="M0 ${H}V1770Q160 1700 330 1762T640 1780T900 1742T1080 1770V${H}Z" fill="${p.sol}" filter="url(#pose)"/><path d="M0 ${H}V1846Q220 1790 470 1836T860 1838T1080 1826V${H}Z" fill="${p.sol2}" filter="url(#pose)"/>`;
	}

	/** Art déco : éventails et rayons dorés. */
	function deco(p) {
		const eventail = (r) =>
			[1, 0.8, 0.6, 0.4]
				.map((k) => `<path d="M${-r * k} 0A${r * k} ${r * k} 0 0 1 ${r * k} 0" ${p.trait}/>`)
				.join("") +
			Array.from({ length: 7 }, (_, i) => {
				const [x1, y1] = polaire(r * 0.4, -Math.PI / 2 + ((i + 1) * Math.PI) / 8),
					[x2, y2] = polaire(r, -Math.PI / 2 + ((i + 1) * Math.PI) / 8);
				return `<path d="M${x1} ${y1}L${x2} ${y2}" ${p.trait}/>`;
			}).join("");
		p.trait = `fill="none" stroke="${p.fil}" stroke-width="3.6"`;
		const motif = (haut) => {
			let s = "";
			for (let y = 0; y < 4; y++) {
				for (let x = -1; x <= 4; x++) {
					s += place(
						x * 270 + (y % 2 ? 135 : 0),
						y * 135,
						0,
						`<path d="M-135 0A135 135 0 0 1 135 0Z" fill="${y % 2 ? p.a : p.b}"/>${eventail(130)}`,
					);
				}
			}
			return haut
				? `<g mask="url(#haut)">${place(0, 88, 0, s)}</g>`
				: `<g mask="url(#bas)"><g transform="translate(0 ${H - 88}) scale(1 -1)">${s}</g></g>`;
		};
		const cadre = (m, l) => {
			const x = 96 + m,
				y = 330 + m,
				e = 46;
			return `<path d="M${x + 2 * e} ${y}H${W - x - 2 * e}V${y + e}H${W - x - e}V${y + 2 * e}H${W - x}V${H - y - 2 * e}H${W - x - e}V${H - y - e}H${W - x - 2 * e}V${H - y}H${x + 2 * e}V${H - y - e}H${x + e}V${H - y - 2 * e}H${x}V${y + 2 * e}H${x + e}V${y + e}H${x + 2 * e}Z" ${l}/>`;
		};
		const rayons = Array.from({ length: 25 }, (_, i) => {
			const a = -Math.PI / 2 + (i * Math.PI) / 24,
				[x, y] = polaire(i % 2 ? 150 : 190, a),
				[u, w] = polaire(62, a);
			return `<path d="M${u} ${w}L${x} ${y}" stroke="${OR}" stroke-width="${i % 2 ? 3 : 5}"/>`;
		}).join("");
		return `<defs>${lineaire("fond", p.fond, p.fond2)}${dorure("or")}${feuilleDor}${ombre("pose", 10, 28, 0.65)}
    <linearGradient id="dh" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".2" stop-color="#fff"/><stop offset=".3" stop-color="#000"/></linearGradient><linearGradient id="db" x1="0" y1="1" x2="0" y2="0"><stop stop-color="#fff"/><stop offset=".2" stop-color="#fff"/><stop offset=".3" stop-color="#000"/></linearGradient>
    <mask id="haut"><rect width="${W}" height="${H}" fill="url(#dh)"/></mask><mask id="bas"><rect width="${W}" height="${H}" fill="url(#db)"/></mask></defs>
    <rect width="${W}" height="${H}" fill="url(#fond)"/>${motif(1)}${motif(0)}
    ${cadre(-20, `fill="${p.fond2}" filter="url(#pose)"`)}${cadre(0, `fill="url(#fond)" stroke="url(#or)" stroke-width="8"`)}${cadre(20, `fill="none" stroke="url(#or)" stroke-width="2.4"`)}
    ${place(540, 560, 0, `${rayons}<path d="M-46 0A46 46 0 0 1 46 0Z" fill="url(#feuille-or)"/><path d="M-250 0H250" stroke="${OR}" stroke-width="5"/><path d="M-190 14H190" stroke="${OR}" stroke-width="2"/>`)}
    ${place(540, H - 430, 0, `<path d="M-230 0H-40M40 0H230" stroke="${OR}" stroke-width="4"/><path d="M0 -26L26 0L0 26L-26 0Z" fill="none" stroke="${OR}" stroke-width="4"/><path d="M0 -11L11 0L0 11L-11 0Z" fill="url(#feuille-or)"/>`)}`;
	}

	/** Nuages de papier, lune, étoiles suspendues et montgolfière. */
	function nuage(p) {
		const nuee = (y, graines, c, sens) => {
			let s = "";
			for (const [x, r, d] of graines) s += `<circle cx="${x}" cy="${y + d * sens}" r="${r}"/>`;
			return `<g fill="${c}" filter="url(#pose)"><g>${s}<rect x="-60" y="${sens > 0 ? y : y - 700}" width="1200" height="700"/></g></g>`;
		};
		const petit = (x, y, e, c) =>
			place(
				x,
				y,
				0,
				`<g fill="${c}" filter="url(#pose)"><path d="M-92 30A34 34 0 0 1 -84 -36A52 52 0 0 1 12 -58A44 44 0 0 1 78 -26A30 30 0 0 1 84 30Z"/></g>`,
				e,
			);
		const etoile = (x, l, r, c) =>
			`<path d="M${x} 0V${l - r}" stroke="${p.fil}" stroke-width="2.5"/>` +
			place(
				x,
				l,
				0,
				`<path filter="url(#leger)" fill="${c}" stroke="${c}" stroke-width="${r * 0.24}" stroke-linejoin="round" d="${Array.from({ length: 10 }, (_, i) => `${i ? "L" : "M"}${polaire(i % 2 ? r * 0.46 : r, (i * Math.PI) / 5).join(" ")}`).join("")}Z"/>`,
			);
		const ballon = (x, y, e) =>
			place(
				x,
				y,
				0,
				`<g filter="url(#pose)"><path d="M0 -190C118 -190 156 -96 150 -34C142 48 62 104 40 142H-40C-62 104 -142 48 -150 -34C-156 -96 -118 -190 0 -190Z" fill="${p.b1}"/>
        <path d="M0 -190C62 -190 84 -96 80 -34C76 48 32 104 20 142H-20C-32 104 -76 48 -80 -34C-84 -96 -62 -190 0 -190Z" fill="${p.b2}"/><path d="M0 -190C24 -190 32 -96 30 -34C28 48 12 104 8 142H-8C-12 104 -28 48 -30 -34C-32 -96 -24 -190 0 -190Z" fill="${p.b3}"/></g>
        <path d="M-38 142L-28 192M38 142L28 192" stroke="${p.fil}" stroke-width="4"/><path d="M-34 190H34L28 240Q0 250 -28 240Z" fill="${p.panier}" filter="url(#leger)"/>`,
				e,
			);
		return `<defs><linearGradient id="ciel" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${p.ciel}"/><stop offset=".55" stop-color="${p.ciel2}"/><stop offset="1" stop-color="${p.ciel3}"/></linearGradient>${ombre("pose", 8, 16, 0.2, p.ombre)}${ombre("leger", 5, 6, 0.22, p.ombre)}<radialGradient id="halo"><stop stop-color="${p.lune}" stop-opacity=".65"/><stop offset="1" stop-color="${p.lune}" stop-opacity="0"/></radialGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#ciel)"/>
    ${etoile(150, 330, 30, p.or)}${etoile(330, 210, 20, p.blanc)}${etoile(740, 250, 22, p.blanc)}${etoile(905, 480, 26, p.or)}${etoile(1000, 250, 18, p.blanc)}${etoile(60, 520, 16, p.blanc)}
    <circle cx="540" cy="330" r="260" fill="url(#halo)"/><g filter="url(#leger)"><path d="M596 222A128 128 0 1 0 640 420A104 104 0 0 1 596 222Z" fill="${p.lune}"/></g>
    ${nuee(
			118,
			[
				[60, 120, 0],
				[230, 96, 22],
				[420, 74, 0],
				[640, 70, 0],
				[830, 92, 20],
				[1010, 124, 0],
			],
			p.n3,
			-1,
		)}${nuee(
			36,
			[
				[0, 120, 0],
				[170, 84, 14],
				[330, 62, 0],
				[560, 58, 4],
				[760, 70, 0],
				[930, 86, 12],
				[1080, 120, 0],
			],
			p.n1,
			-1,
		)}
    ${petit(205, 468, 0.85, p.n1)}${petit(905, 566, 0.6, p.n2)}
    ${nuee(
			1560,
			[
				[60, 170, 0],
				[270, 120, 0],
				[480, 96, 26],
				[700, 110, 20],
				[900, 140, 0],
				[1060, 170, 0],
			],
			p.n4,
			1,
		)}${ballon(882, 1500, 0.92)}${nuee(
			1700,
			[
				[20, 170, 0],
				[230, 130, 0],
				[450, 104, 20],
				[660, 126, 6],
				[880, 150, 0],
				[1070, 160, 0],
			],
			p.n3,
			1,
		)}${nuee(
			1830,
			[
				[110, 150, 0],
				[330, 110, 10],
				[560, 128, 0],
				[790, 118, 0],
				[1000, 150, 0],
			],
			p.n1,
			1,
		)}
    ${petit(180, 1470, 0.8, p.n2)}`;
	}

	/** Aura : des nappes de lumière et une fine géométrie, pour les rendez-vous professionnels et les soirées. */
	function aura(p) {
		const nappe = ([x, y, rx, ry, c, o]) =>
			`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}" opacity="${o}"/>`;
		const cercles = (x, y, n, pas, o) =>
			Array.from(
				{ length: n },
				(_, i) =>
					`<circle cx="${x}" cy="${y}" r="${90 + i * pas}" fill="none" stroke="${p.trait}" stroke-width="2" opacity="${(o * (n - i)) / n}"/>`,
			).join("");
		return `<defs><filter id="flou" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="150"/></filter><linearGradient id="fil" x1="0" y1="0" x2="1" y2="0"><stop stop-color="${p.trait}" stop-opacity="0"/><stop offset=".5" stop-color="${p.trait}"/><stop offset="1" stop-color="${p.trait}" stop-opacity="0"/></linearGradient></defs>
    <rect width="${W}" height="${H}" fill="${p.fond}"/><g filter="url(#flou)">${p.nappes.map(nappe).join("")}</g>
    ${cercles(880, 250, 9, 62, 0.75)}${cercles(170, 1700, 9, 62, 0.6)}
    <path d="M150 ${H * 0.3}H930M150 ${H * 0.72}H930" stroke="url(#fil)" stroke-width="3"/>
    <circle cx="880" cy="250" r="52" fill="${p.astre}"/><circle cx="170" cy="1700" r="30" fill="${p.astre}" opacity=".9"/>`;
	}

	return {
		roses: [
			roses,
			{
				blush: {
					fond: "#fdf3ec",
					fond2: "#f7e3da",
					lueur: "#ffffff",
					force: 0.3,
					ombre: "#7c3a36",
					fleurs: [
						["#fff6f0", "#fbdcd4", "#f2b8b0", "#d98583", "#b05a5e"],
						["#fffaf3", "#fbeedd", "#f1d6b8", "#d8ab83", "#a97a55"],
						["#f7c3bd", "#e79a99", "#d0706f", "#a94a52", "#7f2f3b"],
					],
					feuilles: [
						["#a9c0a6", "#6d8c74"],
						["#8fae97", "#55755f"],
					],
					tige: "#6d8c74",
					nervure: "#dfeadb",
				},
				grenat: {
					fond: "#1c0a12",
					fond2: "#0e060b",
					lueur: "#3d1424",
					force: 0.62,
					ombre: "#050103",
					fleurs: [
						["#d23a55", "#a81836", "#7c0b26", "#520517", "#2d020c"],
						["#f3c9bd", "#dc9c92", "#b86a69", "#853f47", "#52202a"],
						["#8f1230", "#6c0a22", "#4b0516", "#33030f", "#1c0107"],
					],
					feuilles: [
						["#4c6b54", "#22392c"],
						["#3a5743", "#182b20"],
					],
					tige: "#33503d",
					nervure: "#87a58a",
				},
			},
		],
		ndop: [
			ndop,
			{
				indigo: {
					fond: "#1b2f7d",
					fond2: "#101c52",
					motif: "#f1ecdc",
					panneau: "#14235f",
					panneau2: "#0c1540",
					or: "#e3b85c",
				},
				terre: {
					fond: "#7a2715",
					fond2: "#4a130a",
					motif: "#f8e6c8",
					panneau: "#5a190d",
					panneau2: "#340b05",
					or: "#efc06a",
				},
			},
		],
		toghu: [
			toghu,
			{
				ebene: {
					clair: "#2b2424",
					fond: "#171213",
					sombre: "#080606",
					b1: "#ee5a1c",
					b2: "#fff4e2",
					b3: "#f8bd2c",
					b4: "#d2222b",
				},
			},
		],
		marbre: [
			marbre,
			{
				blanc: {
					fond: "#fdfcfa",
					fond2: "#ece8e2",
					nuage: "#b9b4ad",
					veine: "#8f8a84",
					papier: "#ffffff",
					papier2: "#faf7f1",
					or: "#b8862f",
					force: 0.24,
				},
				noir: {
					fond: "#17171a",
					fond2: "#0a0a0c",
					nuage: "#3c3c42",
					veine: "#8b8b92",
					papier: "#131316",
					papier2: "#0b0b0d",
					or: "#dcb35c",
					force: 0.7,
				},
			},
		],
		arche: [
			arche,
			{
				terracotta: {
					fond: "#f6e2d0",
					fond2: "#efd0b8",
					a1: "#c8613c",
					a2: "#e39a72",
					papier: "#fdf4ea",
					papier2: "#f9e7d6",
					soleil: "#f0a55f",
					soleil2: "#d9653f",
					ombre: "#6b2a14",
					force: 0.32,
					tige: "#9a6a44",
					f1: "#c98a5c",
					f2: "#b06f45",
					f3: "#8d4f33",
					f4: "#a5623f",
					g1: "#f3dcbf",
					g2: "#e2bd93",
					sol: "#b9552f",
					sol2: "#94401f",
				},
				olive: {
					fond: "#eef0e2",
					fond2: "#dde3cb",
					a1: "#5f7146",
					a2: "#9aab7a",
					papier: "#fbfbf2",
					papier2: "#eff2e0",
					soleil: "#f4d58a",
					soleil2: "#dca650",
					ombre: "#29331a",
					force: 0.32,
					tige: "#7d7a4d",
					f1: "#a3ad78",
					f2: "#8b9762",
					f3: "#56693f",
					f4: "#6c7f50",
					g1: "#f3ead0",
					g2: "#dfd0a6",
					sol: "#6e8051",
					sol2: "#4c5d35",
				},
			},
		],
		deco: [
			deco,
			{
				onyx: { fond: "#141417", fond2: "#08080a", a: "#0f0f12", b: "#1b1b20", fil: "#a87f3c" },
				emeraude: { fond: "#0c4a3a", fond2: "#052a21", a: "#0a3d30", b: "#105643", fil: "#bf9446" },
			},
		],
		nuage: [
			nuage,
			{
				ciel: {
					ciel: "#7fb9e6",
					ciel2: "#b9dcf3",
					ciel3: "#e6f3fb",
					ombre: "#22507a",
					n1: "#ffffff",
					n2: "#f4faff",
					n3: "#e3f1fb",
					n4: "#cde5f6",
					or: "#ffc94d",
					blanc: "#ffffff",
					lune: "#fff0c2",
					fil: "#5c86a8",
					b1: "#ff8f7a",
					b2: "#ffd9a0",
					b3: "#ff8f7a",
					panier: "#b0713f",
				},
				rose: {
					ciel: "#f3a6bb",
					ciel2: "#fbd0d6",
					ciel3: "#fff0ea",
					ombre: "#8b3a55",
					n1: "#ffffff",
					n2: "#fff6f5",
					n3: "#ffe7e8",
					n4: "#fdd3d9",
					or: "#ffc15a",
					blanc: "#ffffff",
					lune: "#fff3d6",
					fil: "#b8647c",
					b1: "#8b6fd6",
					b2: "#ffd6e0",
					b3: "#8b6fd6",
					panier: "#a8653f",
				},
			},
		],
		aura: [
			aura,
			{
				boreale: {
					fond: "#0a1230",
					trait: "#cfe9ff",
					astre: "#ffffff",
					nappes: [
						[880, 250, 420, 380, "#3b6cff", 0.95],
						[180, 560, 380, 420, "#7a35ff", 0.8],
						[900, 1050, 360, 460, "#00c2b8", 0.6],
						[150, 1700, 460, 380, "#ff4f9a", 0.7],
						[760, 1800, 420, 300, "#ff9e4a", 0.55],
						[540, 960, 420, 330, "#0a1230", 0.9],
					],
				},
				aube: {
					fond: "#fff1e6",
					trait: "#a8483f",
					astre: "#fff8ef",
					nappes: [
						[880, 250, 420, 380, "#ff9a76", 0.95],
						[180, 560, 380, 420, "#ffc3d6", 0.95],
						[900, 1050, 360, 460, "#ffd98f", 0.8],
						[150, 1700, 460, 380, "#c9a3ff", 0.75],
						[760, 1800, 420, 300, "#ff8fa8", 0.7],
						[540, 960, 400, 330, "#fff8f1", 0.95],
					],
				},
			},
		],
	};
};
