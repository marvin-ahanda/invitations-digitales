// Dessine un carton en image, avec les mêmes proportions que carte.css.
const L = 1080,
	H = 1920;

const charger = (url) =>
	new Promise((ok, non) => {
		const im = new Image();
		im.onload = () => ok(im);
		im.onerror = () => non(new Error("Image introuvable"));
		im.src = url;
	});
const decor = (modele) => charger(`/decors/${modele}.webp`);

function couper(ctx, texte, largeur) {
	const lignes = [];
	for (const mot of texte.split(/\s+/).filter(Boolean)) {
		const essai = lignes.length ? `${lignes.at(-1)} ${mot}` : mot;
		if (lignes.length && ctx.measureText(essai).width <= largeur) {
			lignes[lignes.length - 1] = essai;
		} else {
			lignes.push(mot);
		}
	}
	return lignes;
}

const adresse = async (url) => {
	if (url.startsWith("data:")) {
		return url;
	}
	const r = await fetch(url);
	if (!r.ok) {
		throw new Error(`Introuvable : ${url}`);
	}
	const lecteur = new FileReader();
	lecteur.readAsDataURL(await r.blob());
	return new Promise((ok, non) => {
		lecteur.onload = () => ok(lecteur.result);
		lecteur.onerror = non;
	});
};
/** Peint un dessin SVG de 1080 × 1920. Seul, il ne peut rien charger : ses images et ses polices y sont d'abord copiées. */
export async function peindre(dessin) {
	const svg = dessin.cloneNode(true),
		polices = new Set(
			[...svg.querySelectorAll("[font-family]")].map((x) => x.getAttribute("font-family")),
		);
	const regles = [];
	for (const x of [...document.styleSheets].flatMap((f) => [...f.cssRules])) {
		const police = x.cssText.startsWith("@font-face") && x.style.getPropertyValue("font-family");
		if (police && polices.has(police.replaceAll(/["']/g, ""))) {
			const url = /url\(["']?([^"')]+)/.exec(x.cssText)[1];
			regles.push(
				adresse(new URL(url, x.parentStyleSheet.href).href).then((d) => x.cssText.replace(url, d)),
			);
		}
	}
	await Promise.all(
		[...svg.querySelectorAll("image")].map(async (x) => {
			x.setAttribute("href", await adresse(x.getAttribute("href")));
		}),
	);
	const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
	style.textContent = (await Promise.all(regles)).join("");
	svg.prepend(style);
	svg.setAttribute("width", L);
	svg.setAttribute("height", H);
	const im = new Image();
	im.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(svg))}`;
	await im.decode();
	const toile = Object.assign(document.createElement("canvas"), { width: L, height: H }),
		ctx = toile.getContext("2d");
	// Safari oublie les polices et les images du premier passage : le second les montre.
	for (const attente of [0, 150]) {
		await new Promise((ok) => {
			setTimeout(ok, attente);
		});
		ctx.clearRect(0, 0, L, H);
		ctx.drawImage(im, 0, 0, L, H);
	}
	return toile;
}

/** Le nom du site, sur ce qui n'est pas entièrement payé. */
function marquer(ctx, texte) {
	if (!texte) {
		return;
	}
	const k = ctx.canvas.width / L;
	ctx.save();
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	ctx.font = `600 ${31 * k}px system-ui, sans-serif`;
	const l = ctx.measureText(texte).width + 56 * k,
		h = 57 * k,
		y0 = ctx.canvas.height - 26 * k - h;
	ctx.fillStyle = "rgb(16 32 27 / 0.72)";
	ctx.beginPath();
	ctx.roundRect((ctx.canvas.width - l) / 2, y0, l, h, h / 2);
	ctx.fill();
	ctx.fillStyle = "#fff";
	ctx.fillText(texte, ctx.canvas.width / 2, y0 + h / 2 + 2 * k);
	ctx.restore();
}

export async function dessiner(carte) {
	const d = JSON.parse(carte.dataset.image),
		affiche = carte.querySelector("svg");
	if (d.couverture) {
		const im = await charger(d.couverture),
			r = Math.min(1, 1440 / im.naturalWidth),
			toile = Object.assign(document.createElement("canvas"), {
				width: Math.round(im.naturalWidth * r),
				height: Math.round(im.naturalHeight * r),
			}),
			ctx = toile.getContext("2d");
		ctx.drawImage(im, 0, 0, toile.width, toile.height);
		marquer(ctx, d.filigrane);
		return { toile, entiere: true };
	}
	if (affiche) {
		return { toile: await peindre(affiche), carre: d.carre };
	}
	const [im] = await Promise.all([
		decor(d.modele),
		...[`${d.graisse ?? 400} 40px ${d.police}`, `400 40px ${d.corps}`, `500 40px ${d.corps}`].map(
			(p) => document.fonts.load(p),
		),
	]);
	const toile = Object.assign(document.createElement("canvas"), { width: L, height: H });
	const ctx = toile.getContext("2d");
	ctx.drawImage(im, 0, 0, L, H);
	ctx.textAlign = "center";
	ctx.textBaseline = "middle";
	const largeur = (L * d.largeur) / 100,
		haut = (H * d.haut) / 100,
		bas = (H * d.bas) / 100;
	// texte, graisse, police, taille, couleur, interligne, espace après
	const textes = [
		[d.surtitre, 400, d.corps, 38, d.encre, 1.32, 26],
		[d.titre, d.graisse ?? 400, d.police, (d.taille * L) / 100, d.accent, d.interligne, 30],
		[d.occasion, 500, d.corps, 50, d.encre, 1.2, 17],
		[d.phrase, 400, d.corps, 38, d.encre, 1.32, 35],
		[d.quand, 500, d.corps, 43, d.encre, 1.32, 9],
		[d.lieu, 400, d.corps, 38, d.encre, 1.32, d.invite ? 35 : 0],
		[d.invite && `Pour ${d.invite}`, 500, d.corps, 38, d.accent, 1.32, 0],
	].filter((t) => t[0]);
	let blocs, total;
	for (let k = 1; k > 0.4; k *= 0.95) {
		// réduit l'ensemble jusqu'à ce que tout tienne
		total = 0;
		blocs = textes.map(([texte, graisse, police, taille, couleur, inter, apres]) => {
			const style = `${graisse} ${taille * k}px ${police}`;
			ctx.font = style;
			const lignes = couper(ctx, texte, largeur),
				pas = taille * k * inter;
			total += lignes.length * pas + apres * k;
			return {
				lignes,
				style,
				couleur,
				pas,
				apres: apres * k,
				trop: lignes.some((l) => ctx.measureText(l).width > largeur),
			};
		});
		if (total <= bas - haut && !blocs.some((b) => b.trop)) {
			break;
		}
	}
	let y = haut + (bas - haut - total) / 2;
	for (const b of blocs) {
		ctx.font = b.style;
		ctx.fillStyle = b.couleur;
		for (const l of b.lignes) {
			ctx.fillText(l, L / 2, y + b.pas / 2);
			y += b.pas;
		}
		y += b.apres;
	}
	marquer(ctx, d.filigrane);
	return { toile, carre: Math.min(Math.max((haut + bas - L) / 2, 0), H - L) };
}

export const enJpeg = (toile, qualite) =>
	new Promise((ok, non) =>
		toile.toBlob((b) => (b ? ok(b) : non(new Error("Image impossible"))), "image/jpeg", qualite),
	);

/** Le carré que montre WhatsApp : centré sur le texte, ou là où l'affiche est la plus belle. */
export async function carre(carte) {
	const { toile, carre: haut, entiere } = await dessiner(carte);
	const c = Object.assign(document.createElement("canvas"), { width: 800, height: 800 }),
		ctx = c.getContext("2d");
	if (entiere) {
		// Où est le texte d'une image importée ? On ne sait pas : elle se montre entière, sur elle-même agrandie et floue.
		const r = 800 / Math.min(toile.width, toile.height),
			k = 800 / Math.max(toile.width, toile.height),
			[l, h] = [toile.width * r, toile.height * r],
			[x, y] = [toile.width * k, toile.height * k];
		ctx.filter = "blur(26px) brightness(0.8)";
		ctx.drawImage(toile, (800 - l) / 2, (800 - h) / 2, l, h);
		ctx.filter = "none";
		ctx.drawImage(toile, (800 - x) / 2, (800 - y) / 2, x, y);
	} else {
		ctx.drawImage(toile, 0, haut, L, L, 0, 0, 800, 800);
	}
	return enJpeg(c, 0.82);
}

/** Enregistre l'image du carton affiché. */
export async function telecharger(bouton) {
	const texte = bouton.textContent;
	bouton.disabled = true;
	try {
		const { toile } = await dessiner(document.querySelector("[data-image]"));
		const url = URL.createObjectURL(await enJpeg(toile, 0.92));
		Object.assign(document.createElement("a"), { href: url, download: "invitation.jpg" }).click();
		setTimeout(() => URL.revokeObjectURL(url), 30_000);
	} catch {
		bouton.textContent = "L'image n'a pas pu être créée";
		setTimeout(() => {
			bouton.textContent = texte;
		}, 3000);
	}
	bouton.disabled = false;
}
