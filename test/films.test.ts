/** Les films du site, servis par morceaux : sans cela, un iPhone ne les lit pas. */
import { env } from "cloudflare:workers";
import { afterAll, beforeAll, describe, expect, it } from "vite-plus/test";
import { morceau } from "../src/films.ts";
import { Navigateur } from "./outils.ts";

const FILM = "/films/save-the-date.mp4";
const demander = (headers: Record<string, string> = {}, chemin = FILM) =>
	new Navigateur().aller(chemin, { headers });

// Les tests n'ont pas de dossier de fichiers : celui-ci ne contient que ce film de 5 000 octets.
const OCTETS = Uint8Array.from({ length: 5000 }, (_, n) => n % 251);
beforeAll(() => {
	Object.assign(env, {
		ASSETS: {
			fetch: async (url: URL) =>
				url.pathname === FILM
					? new Response(OCTETS, { headers: { ETag: '"a"', "Content-Length": "5000" } })
					: new Response(null, { status: 404 }),
		},
	});
});
afterAll(() => {
	Object.assign(env, { ASSETS: undefined });
});

describe("morceau", () => {
	it("lit les trois formes de Range, et refuse le reste", () => {
		expect(morceau("bytes=0-1", 100)).toEqual([0, 1]);
		expect(morceau("bytes=40-", 100)).toEqual([40, 99]);
		expect(morceau("bytes=-10", 100)).toEqual([90, 99]);
		expect(morceau("bytes=90-500", 100)).toEqual([90, 99]);
		expect(morceau("bytes=100-", 100)).toBeNull();
		expect(morceau("bytes=9-3", 100)).toBeNull();
		expect(morceau("bytes=0-1,5-6", 100)).toBeUndefined();
	});
});
describe("film", () => {
	it("part en entier, ou au morceau demandé", async () => {
		const tout = await demander();
		expect(tout.status).toBe(200);
		expect(tout.headers.get("Content-Type")).toBe("video/mp4");
		expect(tout.headers.get("Accept-Ranges")).toBe("bytes");
		const octets = new Uint8Array(await tout.arrayBuffer());
		expect(octets).toEqual(OCTETS);
		for (const [range, debut, fin] of [
			["bytes=0-1", 0, 1],
			["bytes=1000-1999", 1000, 1999],
			["bytes=0-", 0, octets.length - 1],
			["bytes=-500", octets.length - 500, octets.length - 1],
		] as const) {
			const r = await demander({ Range: range });
			expect(r.status, range).toBe(206);
			expect(r.headers.get("Content-Range")).toBe(`bytes ${debut}-${fin}/${octets.length}`);
			expect(new Uint8Array(await r.arrayBuffer())).toEqual(octets.slice(debut, fin + 1));
		}
		expect((await demander({ Range: `bytes=${octets.length}-` })).status).toBe(416);
	});
	it("n'est pas renvoyé à qui l'a déjà, et n'existe que sous son nom", async () => {
		expect((await demander({ "If-None-Match": '"a"' })).status).toBe(304);
		expect((await demander({ Range: "bytes=0-1", "If-Range": '"b"' })).status).toBe(200);
		expect((await demander({}, "/films/inconnu.mp4")).status).toBe(404);
	});
});
