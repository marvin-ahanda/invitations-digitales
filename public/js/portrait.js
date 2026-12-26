// Prépare la photo de la première page. La silhouette de la personne dit où sont sa tête et la place libre : le grand titre
// passe derrière elle. Les couleurs de ses bords permettent de la prolonger au-dessus et de choisir l'encre du texte.
// Le même travail sert aux photos des clients et à celles des exemples (outils/premieres.mjs).

/** Largeur de la photo gardée, et celle de sa silhouette : un masque n'a pas besoin d'être aussi fin. */
const LARGEUR = 1080,
	SILHOUETTE = 540,
	/** Couleurs relevées le long du bord haut : elles suffisent à prolonger un ciel, un mur ou un feuillage flou. */
	TEINTES = 5;

const toile = (l, h) => Object.assign(document.createElement("canvas"), { width: l, height: h });
const lisse = (x) => {
	const t = Math.min(1, Math.max(0, x));
	return t * t * (3 - 2 * t);
};
const hex = (c) =>
	`#${c
		.map((n) =>
			Math.round(Math.min(255, Math.max(0, n)))
				.toString(16)
				.padStart(2, "0"),
		)
		.join("")}`;

/** Où est la personne, dans un masque de l × h octets (255 sur elle) : ses bords, sa tête et la place libre à côté. */
export function reperer(m, l, h) {
	const dedans = (x, y) => m[y * l + x] > 127;
	let [x0, y0, x1, y1] = [l, h, 0, 0],
		pleins = 0;
	const rangs = Array.from({ length: h }, (_, y) => {
		let [a, b, n] = [l, -1, 0];
		for (let x = 0; x < l; x++) {
			if (dedans(x, y)) {
				a = Math.min(a, x);
				b = x;
				n++;
			}
		}
		pleins += n;
		// Un point isolé n'est pas une personne.
		if (n > l * 0.02) {
			[x0, y0, x1, y1] = [Math.min(x0, a), Math.min(y0, y), Math.max(x1, b), y];
		}
		return [a, b, n];
	});
	// Trop peu, ou toute l'image : le détourage n'a trouvé personne.
	if (pleins < l * h * 0.03 || pleins > l * h * 0.97 || y1 - y0 < h * 0.15) {
		return null;
	}
	// La tête : ce qui se tient d'un seul bloc sous son sommet.
	const haut = rangs.slice(y0, y0 + Math.max(4, Math.round((y1 - y0) * 0.16))),
		large = Math.max(...haut.map((r) => r[2])),
		milieu =
			haut.reduce((s, r) => s + ((r[0] + r[1]) / 2) * r[2], 0) / haut.reduce((s, r) => s + r[2], 0);
	// La place libre : le plus grand rectangle collé à un bord, à hauteur de tête et d'épaules.
	const fin = Math.min(h, y0 + Math.round((y1 - y0) * 0.62));
	let libre = [0, 0, 0, 0],
		note = 0;
	for (const cote of [0, 1]) {
		for (let a = y0; a < fin; a += 4) {
			let place = l;
			for (let b = a; b < fin; b++) {
				const [g, d, n] = rangs[b];
				place = Math.min(place, n ? (cote ? l - 1 - d : g) : l);
				const force = Math.min(place, (b - a) * 0.72);
				if (force > note) {
					note = force;
					libre = [cote ? l - place : 0, a, place, b - a];
				}
			}
		}
	}
	return { p: [x0, y0, x1, y1], t: [milieu, large], v: libre };
}

/** Les couleurs du bord haut de la photo, sans la personne, de gauche à droite. */
function bordHaut(pixels, masque, l, h) {
	const rangs = Math.max(2, Math.round(h * 0.05)),
		cases = Array.from({ length: TEINTES }, () => [0, 0, 0, 0]);
	for (let y = 0; y < rangs; y++) {
		for (let x = 0; x < l; x++) {
			if (!masque || masque[y * l + x] < 12) {
				const c = cases[Math.floor((x * TEINTES) / l)],
					i = (y * l + x) * 4;
				c[0] += pixels[i];
				c[1] += pixels[i + 1];
				c[2] += pixels[i + 2];
				c[3]++;
			}
		}
	}
	const vues = cases.filter((c) => c[3] > 0).map((c) => [c[0] / c[3], c[1] / c[3], c[2] / c[3]]),
		moyenne = [0, 1, 2].map((k) => vues.reduce((s, c) => s + c[k], 0) / vues.length || 128);
	return cases.map((c) => hex(c[3] ? [c[0] / c[3], c[1] / c[3], c[2] / c[3]] : moyenne));
}
/** La couleur moyenne du bas de la photo, là où vient le texte. */
function bordBas(pixels, l, h) {
	const debut = Math.round(h * 0.88) * l * 4,
		c = [0, 0, 0];
	for (let i = debut; i < l * h * 4; i += 4) {
		c[0] += pixels[i];
		c[1] += pixels[i + 1];
		c[2] += pixels[i + 2];
	}
	return hex(c.map((n) => (n * 4) / (l * h * 4 - debut)));
}
/** Teinte en degrés, saturation et clarté d'une couleur. */
function tsl(rouge, vert, bleu) {
	const [r, v, b] = [rouge / 255, vert / 255, bleu / 255],
		max = Math.max(r, v, b),
		min = Math.min(r, v, b),
		l = (max + min) / 2,
		e = max - min;
	if (!e) {
		return [0, 0, l];
	}
	const t = max === r ? (v - b) / e : max === v ? (b - r) / e + 2 : (r - v) / e + 4;
	return [(t * 60 + 360) % 360, e / (1 - Math.abs(2 * l - 1)), l];
}
const couleur = (t, s, l) =>
	hex(
		[0, 8, 4].map((n) => {
			const k = (n + t / 30) % 12;
			return 255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
		}),
	);
const ecart = (a, b) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));
/**
 * Deux habillages tirés de la photo, l'un foncé, l'autre clair : la couleur qui s'y voit le plus, d'abord celle des vêtements,
 * et une seconde qui lui répond. La peau ne compte pas. Rien pour une photo grise.
 */
function tirer(pixels, masque) {
	const cases = new Float64Array(24);
	let vus = 0;
	for (let i = 0; i < pixels.length / 4; i += 3) {
		const [t, s, l] = tsl(pixels[i * 4], pixels[i * 4 + 1], pixels[i * 4 + 2]),
			personne = masque && masque[i] > 127,
			peau = t >= 5 && t <= 45;
		vus++;
		if (s > 0.2 && l > 0.12 && l < 0.9 && !(personne && peau)) {
			cases[Math.floor(t / 15)] += s * (personne ? 1.6 : peau ? 0.5 : 1);
		}
	}
	// Deux teintes voisines sont la même couleur à l'œil.
	const notes = [...cases].map((n, k) => [
		n + (cases[(k + 23) % 24] + cases[(k + 1) % 24]) / 2,
		k * 15 + 7.5,
	]);
	notes.sort((a, b) => b[0] - a[0]);
	const [force, teinte] = notes[0],
		autre = notes.find(([n, t]) => ecart(t, teinte) > 40 && n > force * 0.2);
	if (force < vus * 0.03) {
		return null;
	}
	// Un jaune très sombre tire sur l'olive : il devient un brun doré.
	const t = teinte > 45 && teinte < 75 ? 32 : teinte;
	return {
		fonce: [
			couleur(t, 0.5, 0.15),
			couleur(t, 0.3, 0.95),
			autre ? couleur(autre[1], 0.62, 0.74) : "#ecc98b",
		],
		clair: [couleur(t, 0.55, 0.95), couleur(t, 0.5, 0.15), couleur(t, 0.62, 0.34)],
	};
}
/** Rogne d'un point le bord d'un masque : le fond d'origine ne dépasse pas autour de la personne. */
function rogner(m, l, h) {
	const r = new Uint8ClampedArray(m);
	for (let y = 1; y < h - 1; y++) {
		for (let x = 1; x < l - 1; x++) {
			const i = y * l + x;
			r[i] = Math.min(m[i], m[i - 1], m[i + 1], m[i - l], m[i + l]);
		}
	}
	return r;
}

/**
 * photo : une image. decoupe : la même, détourée, ou rien. Renvoie la photo à sa taille, sa silhouette (la personne en noir
 * sur du blanc), le cadrage que lit src/premiere, et les couleurs qui vont avec elle.
 */
export function monter(photo, decoupe) {
	const l = LARGEUR,
		h = Math.round((photo.height * l) / photo.width),
		sl = SILHOUETTE,
		sh = Math.round((h * sl) / l),
		r = l / sl;
	const grande = toile(l, h),
		petite = toile(sl, sh),
		c = petite.getContext("2d", { willReadFrequently: true });
	grande.getContext("2d").drawImage(photo, 0, 0, l, h);
	c.drawImage(photo, 0, 0, sl, sh);
	const pixels = c.getImageData(0, 0, sl, sh).data;
	let masque = null,
		reperes = null;
	if (decoupe) {
		c.clearRect(0, 0, sl, sh);
		c.drawImage(decoupe, 0, 0, sl, sh);
		const d = c.getImageData(0, 0, sl, sh).data;
		masque = new Uint8ClampedArray(sl * sh);
		for (let i = 0; i < masque.length; i++) {
			masque[i] = 255 * lisse((d[i * 4 + 3] / 255 - 0.22) / 0.68);
		}
		masque = rogner(masque, sl, sh);
		reperes = reperer(masque, sl, sh);
	}
	let silhouette = null;
	if (reperes) {
		silhouette = petite;
		const d = c.createImageData(sl, sh);
		for (let i = 0; i < masque.length; i++) {
			d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = 255 - masque[i];
			d.data[i * 4 + 3] = 255;
		}
		c.putImageData(d, 0, 0);
	}
	const px = (n) => Math.round(n * r);
	return {
		photo: grande,
		silhouette,
		teintes: tirer(pixels, reperes && masque),
		cadrage: {
			l,
			h,
			// Sans silhouette, on imagine la personne au milieu.
			p: reperes ? reperes.p.map(px) : [0.2 * l, 0.12 * h, 0.8 * l, h].map(Math.round),
			t: reperes ? reperes.t.map(px) : [l / 2, 0.3 * l],
			v: reperes ? reperes.v.map(px) : [0, 0, 0, 0],
			c: bordHaut(pixels, reperes && masque, sl, sh),
			b: bordBas(pixels, sl, sh),
			d: [0, 0, 1],
		},
	};
}
