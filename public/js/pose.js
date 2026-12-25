// Pose la photo d'un client sur son affiche. Tout se passe dans ce navigateur : seul le calque terminé est envoyé.
import { carre, peindre } from "./image.js";

const SVG = "http://www.w3.org/2000/svg",
	LARGEUR = 1080,
	MAX_PHOTOS = 4,
	POIDS = 900_000;
const zone = document.getElementById("pose"),
	{ code, modele, place, contour, gris } = JSON.parse(zone.dataset.pose),
	carte = zone.querySelector(".carte"),
	depot = zone.querySelector("[type=file]"),
	reglages = zone.querySelector("[data-reglages]"),
	choix = zone.querySelector("[data-choix]"),
	etat = zone.querySelector("[role=status]"),
	bouton = zone.querySelector("[data-poser]");

const el = (nom, attributs = {}, ...enfants) => {
	const x = document.createElementNS(SVG, nom);
	for (const [cle, valeur] of Object.entries(attributs)) {
		x.setAttribute(cle, valeur);
	}
	x.append(...enfants);
	return x;
};
const toile = (l, h) => Object.assign(document.createElement("canvas"), { width: l, height: h });

/** Réduit la photo et la recadre sur ce qui s'y voit. Dit si son fond est retiré, et si la personne est coupée en bas. */
async function lire(fichier) {
	const im = await createImageBitmap(fichier),
		r = Math.min(1, 1600 / Math.max(im.width, im.height)),
		l = Math.round(im.width * r),
		h = Math.round(im.height * r),
		entiere = toile(l, h),
		ctx = entiere.getContext("2d", { willReadFrequently: true });
	ctx.drawImage(im, 0, 0, l, h);
	const points = ctx.getImageData(0, 0, l, h).data;
	let gauche = l,
		droite = -1,
		haut = h,
		bas = -1,
		vides = 0,
		enBas = 0;
	for (let y = 0, i = 3; y < h; y++) {
		for (let x = 0; x < l; x++, i += 4) {
			if (points[i] < 24) {
				vides++;
				continue;
			}
			gauche = Math.min(gauche, x);
			droite = Math.max(droite, x);
			haut = Math.min(haut, y);
			bas = y;
			enBas += y === h - 1;
		}
	}
	if (droite < 0) {
		throw new Error("Cette image est vide.");
	}
	const ll = droite - gauche + 1,
		hh = bas - haut + 1,
		coupee = toile(ll, hh);
	coupee.getContext("2d").drawImage(entiere, -gauche, -haut);
	return {
		href: coupee.toDataURL("image/webp", 0.92),
		l: ll,
		h: hh,
		detouree: vides > l * h * 0.02,
		coupee: enBas > ll * 0.08,
	};
}

const calques = [];
let actif = null,
	groupe = null,
	numero = 0;

/** Un calque et ses effets : fondu du bas, noir et blanc, contour. Les mesures sont celles du carton. */
function creer(photo) {
	const [x, y, l, h] = place,
		n = numero++,
		base = Math.min(l / photo.l, h / photo.h) * (calques.length ? 0.6 : 1);
	const debut = el("stop", { "stop-color": "#fff" }),
		image = el("image", {
			href: photo.href,
			x: -photo.l / 2,
			y: -photo.h / 2,
			width: photo.l,
			height: photo.h,
		}),
		place2 = el("g", {}, image),
		filtre = el("filter", {
			id: `allure-${n}`,
			x: "-6%",
			y: "-6%",
			width: "112%",
			height: "112%",
			"color-interpolation-filters": "sRGB",
		});
	const noeud = el(
		"g",
		{ "data-calque": n },
		el(
			"linearGradient",
			{ id: `degrade-${n}`, x2: 0, y2: 1 },
			debut,
			el("stop", { offset: 1, "stop-color": "#fff", "stop-opacity": 0 }),
		),
		el(
			"mask",
			{ id: `fondu-${n}`, maskContentUnits: "objectBoundingBox" },
			el("rect", { width: 1, height: 1, fill: `url(#degrade-${n})` }),
		),
		filtre,
		place2,
	);
	return {
		n,
		noeud,
		image,
		place2,
		debut,
		filtre,
		base,
		x: x + l / 2,
		// Une personne coupée par le bord de la photo se cale sur son visage. Entière, elle pose ses pieds.
		y: photo.coupee ? y + (photo.h * base) / 2 : y + h - (photo.h * base) / 2,
		taille: 100,
		angle: 0,
		fondu: photo.coupee ? 16 : 0,
		miroir: false,
		gris,
		contour,
	};
}

function montrer(c) {
	const k = (c.base * c.taille) / 100;
	c.place2.setAttribute(
		"transform",
		`translate(${c.x} ${c.y}) rotate(${c.angle}) scale(${c.miroir ? -k : k} ${k})`,
	);
	c.debut.setAttribute("offset", 1 - c.fondu / 100);
	c.image.toggleAttribute("mask", false);
	if (c.fondu) {
		c.image.setAttribute("mask", `url(#fondu-${c.n})`);
	}
	if (c.gris || c.contour) {
		c.noeud.setAttribute("filter", `url(#allure-${c.n})`);
	} else {
		c.noeud.removeAttribute("filter");
	}
	// Le contour est l'ombre de la personne, un peu élargie, remplie de blanc.
	c.filtre.replaceChildren(
		el("feColorMatrix", { type: "saturate", values: c.gris ? 0 : 1, result: "photo" }),
		...(c.contour
			? [
					el("feGaussianBlur", { in: "SourceAlpha", stdDeviation: 7 }),
					el(
						"feComponentTransfer",
						{ result: "bord" },
						el("feFuncA", { type: "linear", slope: 24, intercept: -1.2 }),
					),
					el("feFlood", { "flood-color": "#fff" }),
					el("feComposite", { operator: "in", in2: "bord", result: "trait" }),
					el("feMerge", {}, el("feMergeNode", { in: "trait" }), el("feMergeNode", { in: "photo" })),
				]
			: []),
	);
}

/** Les réglages montrent toujours la photo choisie. */
function choisir(c) {
	actif = c;
	reglages.hidden = !c;
	bouton.disabled = !c;
	zone.classList.toggle("commencee", !!c);
	zone.querySelector("[data-titre]").textContent = c
		? "Ajouter une autre photo"
		: "Choisir la photo du client";
	choix.hidden = calques.length < 2;
	choix.replaceChildren(
		...calques.map((x, n) => {
			const b = Object.assign(document.createElement("button"), {
				type: "button",
				textContent: `Photo ${n + 1}`,
			});
			b.setAttribute("aria-pressed", String(x === c));
			b.addEventListener("click", () => choisir(x));
			return b;
		}),
	);
	if (c) {
		for (const champ of reglages.querySelectorAll("input")) {
			if (champ.type === "checkbox") {
				champ.checked = c[champ.name];
			} else {
				champ.value = c[champ.name];
			}
		}
	}
}
reglages.addEventListener("input", (ev) => {
	actif[ev.target.name] =
		ev.target.type === "checkbox" ? ev.target.checked : ev.target.valueAsNumber;
	montrer(actif);
});
reglages.querySelector("[data-retirer]").addEventListener("click", () => {
	calques.splice(calques.indexOf(actif), 1);
	actif.noeud.remove();
	choisir(calques.at(-1) ?? null);
});

depot.addEventListener("change", async () => {
	etat.textContent = "";
	for (const fichier of depot.files) {
		if (calques.length === MAX_PHOTOS) {
			etat.textContent = "Quatre photos au maximum.";
			break;
		}
		try {
			const photo = await lire(fichier),
				c = creer(photo);
			if (!groupe) {
				// La première photo prend la place de la silhouette, ou de la photo d'avant.
				groupe = el("g", { class: "personne" });
				carte.querySelector("svg .personne").replaceWith(groupe);
			}
			calques.push(c);
			groupe.append(c.noeud);
			montrer(c);
			choisir(c);
			if (!photo.detouree) {
				etat.textContent =
					"Cette photo a encore son fond : il cachera le décor du carton. Retirez-le, puis choisissez de nouveau la photo.";
			}
		} catch {
			etat.textContent = `« ${fichier.name} » ne s'ouvre pas ici. Enregistrez-la en PNG ou en JPEG.`;
		}
	}
	depot.value = "";
});

// Un doigt déplace, deux doigts agrandissent et inclinent, autour du point tenu.
const doigts = new Map();
const mesurer = () => {
	const r = carte.getBoundingClientRect(),
		k = LARGEUR / r.width,
		[a, b = a] = [...doigts.values()].map(([x, y]) => [(x - r.left) * k, (y - r.top) * k]);
	return {
		x: (a[0] + b[0]) / 2,
		y: (a[1] + b[1]) / 2,
		ecart: Math.hypot(b[0] - a[0], b[1] - a[1]),
		angle: Math.atan2(b[1] - a[1], b[0] - a[0]),
	};
};
const borner = (v, champ) => {
	const { min, max } = reglages.querySelector(`[name=${champ}]`);
	return Math.min(Number(max), Math.max(Number(min), v));
};
function tourner(avant, apres, facteur, degres) {
	const taille = borner(actif.taille * facteur, "taille"),
		angle = borner(actif.angle + degres, "angle"),
		k = taille / actif.taille,
		a = ((angle - actif.angle) * Math.PI) / 180,
		dx = (actif.x - avant.x) * k,
		dy = (actif.y - avant.y) * k;
	Object.assign(actif, {
		taille,
		angle,
		x: apres.x + dx * Math.cos(a) - dy * Math.sin(a),
		y: apres.y + dx * Math.sin(a) + dy * Math.cos(a),
	});
	montrer(actif);
	reglages.querySelector("[name=taille]").value = taille;
	reglages.querySelector("[name=angle]").value = angle;
}
carte.addEventListener("pointerdown", (ev) => {
	if (!actif) {
		return;
	}
	ev.preventDefault();
	carte.focus({ preventScroll: true });
	carte.setPointerCapture(ev.pointerId);
	if (!doigts.size && calques.length > 1) {
		const touche = document
				.elementsFromPoint(ev.clientX, ev.clientY)
				.find((x) => x.closest("[data-calque]"))
				?.closest("[data-calque]"),
			c = calques.find((x) => x.noeud === touche);
		if (c && c !== actif) {
			choisir(c);
		}
	}
	doigts.set(ev.pointerId, [ev.clientX, ev.clientY]);
});
carte.addEventListener("pointermove", (ev) => {
	if (!doigts.has(ev.pointerId) || doigts.size > 2) {
		return;
	}
	const avant = mesurer();
	doigts.set(ev.pointerId, [ev.clientX, ev.clientY]);
	const apres = mesurer(),
		deux = doigts.size === 2 && avant.ecart > 0;
	let degres = deux ? ((apres.angle - avant.angle) * 180) / Math.PI : 0;
	if (Math.abs(degres) > 180) {
		degres -= Math.sign(degres) * 360;
	}
	tourner(avant, apres, deux ? apres.ecart / avant.ecart : 1, degres);
});
for (const fin of ["pointerup", "pointercancel"]) {
	carte.addEventListener(fin, (ev) => doigts.delete(ev.pointerId));
}
carte.addEventListener(
	"wheel",
	(ev) => {
		if (actif) {
			ev.preventDefault();
			doigts.set("molette", [ev.clientX, ev.clientY]);
			const ici = mesurer();
			doigts.delete("molette");
			tourner(ici, ici, Math.exp(-ev.deltaY / 900), 0);
		}
	},
	{ passive: false },
);
// Au clavier, les flèches déplacent la photo de quelques points, pour finir au plus juste.
carte.tabIndex = 0;
const FLECHES = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
carte.addEventListener("keydown", (ev) => {
	const sens = FLECHES[ev.key];
	if (sens && actif) {
		ev.preventDefault();
		const pas = ev.shiftKey ? 24 : 4;
		actif.x += sens[0] * pas;
		actif.y += sens[1] * pas;
		montrer(actif);
	}
});

const enImage = (t, type, qualite) => new Promise((ok) => t.toBlob(ok, type, qualite));
/** Le calque seul, réduit jusqu'à passer. Safari n'écrit pas le WebP : il rend un PNG, plus lourd. */
async function calque() {
	const seul = carte.querySelector("svg").cloneNode(false);
	seul.append(groupe.cloneNode(true));
	const entier = await peindre(seul);
	for (const [qualite, r] of [
		[0.9, 1],
		[0.8, 1],
		[0.8, 0.75],
		[0.75, 0.55],
		[0.7, 0.4],
	]) {
		const t = toile(entier.width * r, entier.height * r);
		t.getContext("2d").drawImage(entier, 0, 0, t.width, t.height);
		const image = await enImage(t, "image/webp", qualite);
		if (image && image.size < POIDS) {
			return image;
		}
	}
	throw new Error("Cette photo est trop lourde. Choisissez-en une plus petite.");
}
const envoyer = async (adresse, image) => {
	const r = await fetch(adresse, {
		method: "POST",
		headers: { "Content-Type": image.type },
		body: image,
	});
	if (!r.ok) {
		throw new Error((await r.text()).slice(0, 120));
	}
	return r;
};

bouton.addEventListener("click", async () => {
	const texte = bouton.textContent;
	bouton.disabled = true;
	bouton.textContent = "Enregistrement…";
	etat.textContent = "";
	try {
		const base = `/admin/evenements/${code}`,
			r = await envoyer(`${base}/photo?modele=${modele}`, await calque()),
			{ version, commande } = await r.json();
		// L'image du lien WhatsApp montre la photo elle aussi. Si elle manque, la page du client la refera.
		await carre(carte)
			.then((image) => envoyer(`${base}/apercu-lien?version=${version}`, image))
			.catch(() => {});
		location.assign(`/admin/commandes/${commande}`);
	} catch (error) {
		etat.textContent = `La photo n'est pas enregistrée. ${error.message}`;
		bouton.textContent = texte;
		bouton.disabled = false;
	}
});
