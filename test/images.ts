/** De petites images valables, pour les essais : seul leur début compte pour les reconnaître. */
const o = (s: string) => Uint8Array.from(s, (x) => x.codePointAt(0)!);
const joindre = (...p: Array<Uint8Array>) => Uint8Array.from(p.flatMap((x) => [...x]));
const n16 = (n: number, petit = false) => (petit ? [n & 255, n >> 8] : [n >> 8, n & 255]);

/** Un poids différent rend chaque image reconnaissable. */
const reste = (n: number) => new Uint8Array(40 + n).fill(7);
export const jpeg = (l = 800, h = 1000, n = 0) =>
	joindre(
		o("\u00FF\u00D8\u00FF\u00E0"),
		Uint8Array.from([0, 4, 0, 0, 0xff, 0xc0, 0, 17, 8, ...n16(h), ...n16(l)]),
		reste(n),
	);
export const png = (l = 800, h = 1000, n = 0) =>
	joindre(
		o("\u0089PNG\r\n\u001A\n"),
		Uint8Array.from([0, 0, 0, 13]),
		o("IHDR"),
		Uint8Array.from([0, 0, ...n16(l), 0, 0, ...n16(h)]),
		reste(n),
	);
export const webp = (l = 800, h = 1000, n = 0) =>
	joindre(
		o("RIFF"),
		Uint8Array.from([0, 0, 0, 0]),
		o("WEBPVP8 "),
		Uint8Array.from([0, 0, 0, 0, 0, 0, 0, 0x9d, 0x01, 0x2a, ...n16(l, true), ...n16(h, true)]),
		reste(n),
	);
export const fichier = (octets: Uint8Array, nom = "photo.jpg", type = "image/jpeg") =>
	new File([octets], nom, { type });
