/** Notifications sur le téléphone (Web Push, RFC 8291 et 8292) : gratuites, et chiffrées pour le seul appareil qui les reçoit. */
import { env } from "cloudflare:workers";

export interface Abonnement {
	endpoint: string;
	p256dh: string;
	auth: string;
}
export interface Avis {
	titre: string;
	texte: string;
	url: string;
	/** Deux avis au même sujet : le second remplace le premier. */
	sujet: string;
}

/** Les services de notification des navigateurs. On n'écrit à aucune autre adresse. */
const SERVICES =
	/^https:\/\/(?:fcm\.googleapis\.com|[\w.-]+\.push\.services\.mozilla\.com|[\w.-]+\.push\.apple\.com|[\w.-]+\.notify\.windows\.com)\//;

const octets = (s: string) => new TextEncoder().encode(s);
const b64 = (o: ArrayBuffer | Uint8Array) =>
	new Uint8Array(o).toBase64({ alphabet: "base64url", omitPadding: true });
const lire64 = (s: string) => Uint8Array.fromBase64(s, { alphabet: "base64url" });
const coller = (...x: Array<Uint8Array>) => {
	const o = new Uint8Array(x.reduce((n, y) => n + y.length, 0));
	let n = 0;
	for (const y of x) {
		o.set(y, n);
		n += y.length;
	}
	return o;
};

export function lireAbonnement(a: Abonnement): Abonnement | null {
	try {
		const bon =
			a.endpoint.length < 1000 &&
			SERVICES.test(a.endpoint) &&
			lire64(a.p256dh).length === 65 &&
			lire64(a.auth).length === 16;
		return bon ? a : null;
	} catch {
		return null;
	}
}

const COURBE = { name: "ECDSA", namedCurve: "P-256" };
/** La clé qui signe les envois : créée au premier besoin, puis gardée dans la base. */
async function maCle(): Promise<JsonWebKey> {
	const lire = () =>
		env.DB.prepare("SELECT valeur FROM reglages WHERE cle = 'push_cle'").first<string>("valeur");
	let cle = await lire();
	if (!cle) {
		const paire = (await crypto.subtle.generateKey(COURBE, true, [
			"sign",
			"verify",
		])) as CryptoKeyPair;
		await env.DB.prepare("INSERT OR IGNORE INTO reglages VALUES ('push_cle', ?)")
			.bind(JSON.stringify(await crypto.subtle.exportKey("jwk", paire.privateKey)))
			.run();
		cle = await lire(); // deux créations au même instant : la première gagne
	}
	return JSON.parse(cle!) as JsonWebKey;
}
const publique = ({ x, y }: JsonWebKey) => b64(coller(new Uint8Array([4]), lire64(x!), lire64(y!)));
export const clePublique = async () => publique(await maCle());

async function hkdf(
	sel: Uint8Array,
	secret: ArrayBuffer | Uint8Array,
	info: Uint8Array,
	n: number,
) {
	const cle = await crypto.subtle.importKey("raw", secret, "HKDF", false, ["deriveBits"]);
	return new Uint8Array(
		await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sel, info }, cle, n * 8),
	);
}
export async function chiffrer(a: Abonnement, texte: string): Promise<Uint8Array> {
	const eux = lire64(a.p256dh),
		ecdh = { name: "ECDH", namedCurve: "P-256" };
	const moi = (await crypto.subtle.generateKey(ecdh, true, ["deriveBits"])) as CryptoKeyPair,
		moiPublic = new Uint8Array(
			(await crypto.subtle.exportKey("raw", moi.publicKey)) as ArrayBuffer,
		),
		euxPublic = await crypto.subtle.importKey("raw", eux, ecdh, false, []);
	const commun = await crypto.subtle.deriveBits(
		{ name: "ECDH", public: euxPublic } as unknown as SubtleCryptoDeriveKeyAlgorithm,
		moi.privateKey,
		256,
	);
	const ikm = await hkdf(
			lire64(a.auth),
			commun,
			coller(octets("WebPush: info\0"), eux, moiPublic),
			32,
		),
		sel = crypto.getRandomValues(new Uint8Array(16));
	const [cle, nonce] = await Promise.all([
		hkdf(sel, ikm, octets("Content-Encoding: aes128gcm\0"), 16),
		hkdf(sel, ikm, octets("Content-Encoding: nonce\0"), 12),
	]);
	const aes = await crypto.subtle.importKey("raw", cle, "AES-GCM", false, ["encrypt"]);
	const corps = await crypto.subtle.encrypt(
		{ name: "AES-GCM", iv: nonce },
		aes,
		coller(octets(texte), new Uint8Array([2])),
	);
	return coller(sel, new Uint8Array([0, 0, 16, 0, 65]), moiPublic, new Uint8Array(corps));
}

/** Envoie cet avis à ces appareils, et oublie ceux qui n'en veulent plus. Rend combien l'ont reçu. */
export async function pousser(
	abonnements: Array<Abonnement>,
	avis: Avis,
	site: string,
): Promise<number> {
	if (!abonnements.length) {
		return 0;
	}
	const jwk = await maCle(),
		cle = await crypto.subtle.importKey("jwk", jwk, COURBE, false, ["sign"]),
		jetons = new Map<string, Promise<string>>();
	const signer = async (aud: string) => {
		const exp = Math.floor(Date.now() / 1000) + 12 * 3600,
			debut = [
				{ typ: "JWT", alg: "ES256" },
				{ aud, exp, sub: site },
			]
				.map((x) => b64(octets(JSON.stringify(x))))
				.join(".");
		return `${debut}.${b64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, cle, octets(debut)))}`;
	};
	const envois = await Promise.all(
		abonnements.map(async (a) => {
			try {
				const { origin } = new URL(a.endpoint);
				if (!jetons.has(origin)) {
					jetons.set(origin, signer(origin));
				}
				const r = await fetch(a.endpoint, {
					method: "POST",
					headers: {
						Authorization: `vapid t=${await jetons.get(origin)}, k=${publique(jwk)}`,
						"Content-Encoding": "aes128gcm",
						"Content-Type": "application/octet-stream",
						TTL: "86400",
						Urgency: "high",
						Topic: avis.sujet,
					},
					body: await chiffrer(a, JSON.stringify(avis)),
					signal: AbortSignal.timeout(8000),
				});
				await r.body?.cancel();
				if (r.status === 404 || r.status === 410 || r.status === 403) {
					await env.DB.prepare("DELETE FROM abonnements WHERE endpoint = ?").bind(a.endpoint).run();
				} else if (!r.ok) {
					console.error("Notification refusée :", origin, r.status);
				}
				return r.ok;
			} catch (error) {
				console.error("Notification non envoyée :", (error as Error).message);
				return false;
			}
		}),
	);
	return envois.filter(Boolean).length;
}
