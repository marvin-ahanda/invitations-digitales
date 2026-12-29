// Allège une image avant de l'envoyer : côté réduit, compression, miniature. Rien de plus lourd ne quitte le téléphone.
const ACCEPTES = new Set(["image/jpeg", "image/png", "image/webp"]);
const enImage = (t, type, qualite) => new Promise((ok) => t.toBlob(ok, type, qualite));

function reduire(im, cote) {
	const r = Math.min(1, cote / Math.max(im.width, im.height));
	const t = Object.assign(document.createElement("canvas"), {
		width: Math.max(1, Math.round(im.width * r)),
		height: Math.max(1, Math.round(im.height * r)),
	});
	const ctx = t.getContext("2d");
	ctx.imageSmoothingQuality = "high";
	ctx.drawImage(im, 0, 0, t.width, t.height);
	return t;
}
/** WebP, ou JPEG quand le navigateur ne sait pas l'écrire (Safari). */
export async function compresser(toile, qualite) {
	const webp = await enImage(toile, "image/webp", qualite);
	if (webp?.type === "image/webp") {
		return webp;
	}
	const fond = Object.assign(document.createElement("canvas"), {
			width: toile.width,
			height: toile.height,
		}),
		ctx = fond.getContext("2d");
	ctx.fillStyle = "#fff"; // un JPEG n'a pas de transparence
	ctx.fillRect(0, 0, fond.width, fond.height);
	ctx.drawImage(toile, 0, 0);
	return enImage(fond, "image/jpeg", qualite);
}

/**
 * La personne seule, sur fond transparent. Un navigateur qui n'écrit pas la transparence (Safari) envoie sa silhouette, blanche
 * sur du noir. f dit au serveur laquelle des deux il reçoit (src/premiere/cadrage.ts).
 */
export async function compresserPersonne({ personne, silhouette }) {
	let webp;
	for (const qualite of [0.82, 0.72, 0.6, 0.45]) {
		webp = await enImage(personne, "image/webp", qualite);
		if (webp?.type !== "image/webp") {
			return { image: await compresser(silhouette, 0.8), f: 2 };
		}
		if (webp.size <= 150_000) {
			break;
		}
	}
	return { image: webp, f: 1 };
}

/** De quoi remplir le formulaire : image, miniature et nom. L'orientation de l'appareil photo est appliquée. */
export async function preparer(fichier, { max = 5, cote = 1600, poids = 420_000 } = {}) {
	if (!ACCEPTES.has(fichier.type)) {
		throw new Error(`« ${fichier.name} » n'est pas une image JPEG, PNG ou WebP.`);
	}
	if (fichier.size > max * 1_000_000) {
		throw new Error(`« ${fichier.name} » dépasse ${max} Mo. Choisissez une image plus légère.`);
	}
	let im;
	try {
		im = await createImageBitmap(fichier, { imageOrientation: "from-image" });
	} catch {
		throw new Error(`« ${fichier.name} » ne s'ouvre pas. Ce fichier est peut-être abîmé.`);
	}
	let image;
	for (const [c, q] of [
		[cote, 0.84],
		[cote, 0.76],
		[cote * 0.85, 0.74],
		[cote * 0.7, 0.7],
		[cote * 0.5, 0.65],
	]) {
		image = await compresser(reduire(im, c), q);
		if (image && image.size <= poids) {
			break;
		}
	}
	let mini = await compresser(reduire(im, 640), 0.72);
	if (mini.size > 110_000) {
		mini = await compresser(reduire(im, 400), 0.6);
	}
	im.close();
	return { image, mini, nom: fichier.name };
}

/** Envoie des champs. Rend la réponse, ou lève une phrase à montrer. */
export async function envoyer(adresse, champs) {
	const f = new FormData();
	for (const [cle, valeur] of Object.entries(champs)) {
		f.append(cle, valeur);
	}
	let r;
	try {
		r = await fetch(adresse, { method: "POST", body: f });
	} catch {
		throw new Error("La connexion a été coupée. Vérifiez votre réseau, puis réessayez.");
	}
	if (r.redirected || r.headers.get("Content-Type")?.startsWith("text/html")) {
		throw new Error("L'envoi n'a pas abouti. Rechargez la page, puis réessayez.");
	}
	if (!r.ok) {
		throw new Error((await r.text()).slice(0, 200));
	}
	return r;
}
