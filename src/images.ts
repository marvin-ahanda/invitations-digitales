/** Reconnaît une image à son contenu. Le nom et le type annoncés par le navigateur ne prouvent rien. */
export type TypeImage = "image/jpeg" | "image/png" | "image/webp";
export interface Image {
	type: TypeImage;
	largeur: number;
	hauteur: number;
}

/** Côté le plus long accepté : au-delà, une image légère peut encore saturer le téléphone qui l'ouvre. */
export const COTE_MAX = 6000;

const texteDe = (o: Uint8Array, debut: number, n: number) =>
	String.fromCharCode(...o.subarray(debut, debut + n));

/** Les dimensions d'un JPEG sont dans son premier bloc « SOF ». */
function tailleJpeg(o: Uint8Array, v: DataView): [number, number] | null {
	for (let i = 2; i + 9 < o.length;) {
		if (o[i] !== 0xff) {
			return null;
		}
		const marque = o[i + 1];
		if (marque === 0xff) {
			i++;
		} else if (marque >= 0xc0 && marque <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marque)) {
			return [v.getUint16(i + 7), v.getUint16(i + 5)];
		} else {
			i += 2 + v.getUint16(i + 2);
		}
	}
	return null;
}
function tailleWebp(o: Uint8Array, v: DataView): [number, number] | null {
	const sorte = texteDe(o, 12, 4);
	if (sorte === "VP8X") {
		return [
			1 + (v.getUint32(24, true) & 0xff_ff_ff),
			1 + ((v.getUint16(27, true) | (o[29] << 16)) & 0xff_ff_ff),
		];
	}
	if (sorte === "VP8L" && o[20] === 0x2f) {
		const n = v.getUint32(21, true);
		return [1 + (n & 0x3f_ff), 1 + ((n >>> 14) & 0x3f_ff)];
	}
	if (sorte === "VP8 " && texteDe(o, 23, 3) === "\u009D\u0001*") {
		return [v.getUint16(26, true) & 0x3f_ff, v.getUint16(28, true) & 0x3f_ff];
	}
	return null;
}

/** Le type et les dimensions d'une image, lus dans ses octets. Rien si ce n'est pas une image acceptée. */
export function examiner(o: Uint8Array): Image | null {
	if (o.length < 32) {
		return null;
	}
	const v = new DataView(o.buffer, o.byteOffset, o.byteLength);
	let type: TypeImage, taille: [number, number] | null;
	if (texteDe(o, 0, 8) === "\u0089PNG\r\n\u001A\n" && texteDe(o, 12, 4) === "IHDR") {
		type = "image/png";
		taille = [v.getUint32(16), v.getUint32(20)];
	} else if (o[0] === 0xff && o[1] === 0xd8 && o[2] === 0xff) {
		type = "image/jpeg";
		taille = tailleJpeg(o, v);
	} else if (texteDe(o, 0, 4) === "RIFF" && texteDe(o, 8, 4) === "WEBP") {
		type = "image/webp";
		taille = tailleWebp(o, v);
	} else {
		return null;
	}
	return taille && taille.every((n) => n >= 1 && n <= COTE_MAX)
		? { type, largeur: taille[0], hauteur: taille[1] }
		: null;
}
