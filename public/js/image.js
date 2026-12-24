// Dessine un carton en image, avec les mêmes proportions que carte.css.
const L = 1080,
	H = 1920;

const decor = (modele) =>
	new Promise((ok, non) => {
		const im = new Image();
		im.onload = () => ok(im);
		im.onerror = () => non(new Error("Décor introuvable"));
		im.src = `/decors/${modele}.webp`;
	});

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

export async function dessiner(carte) {
	const d = JSON.parse(carte.dataset.image);
	const [im] = await Promise.all([
		decor(d.modele),
		...[`400 40px ${d.police}`, `400 40px ${d.corps}`, `500 40px ${d.corps}`].map((p) =>
			document.fonts.load(p),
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
		[d.titre, 400, d.police, (d.taille * L) / 100, d.accent, d.interligne, 30],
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
	return { toile, centre: (haut + bas) / 2 };
}

export const enJpeg = (toile, qualite) =>
	new Promise((ok, non) =>
		toile.toBlob((b) => (b ? ok(b) : non(new Error("Image impossible"))), "image/jpeg", qualite),
	);

/** Carré centré sur le texte : c'est ce que montre WhatsApp. */
export async function carre(carte) {
	const { toile, centre } = await dessiner(carte);
	const c = Object.assign(document.createElement("canvas"), { width: 800, height: 800 });
	c.getContext("2d").drawImage(
		toile,
		0,
		Math.min(Math.max(centre - L / 2, 0), H - L),
		L,
		L,
		0,
		0,
		800,
		800,
	);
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
