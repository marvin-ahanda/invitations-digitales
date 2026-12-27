/** Les films du site. L'hébergement des fichiers ignore « Range », sans quoi un iPhone ne lit aucune vidéo. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";

export const films = new Hono();

/** « bytes=début-fin », « bytes=début- » ou « bytes=-derniers ». null : hors du fichier. */
export function morceau(range: string, taille: number): [number, number] | null | undefined {
	const [, a, b] = /^bytes=(\d*)-(\d*)$/.exec(range.trim()) ?? [];
	if (a === undefined || (!a && !b)) {
		return undefined;
	}
	const debut = a ? Number(a) : Math.max(0, taille - Number(b)),
		fin = a && b ? Math.min(Number(b), taille - 1) : taille - 1;
	return debut <= fin && debut < taille ? [debut, fin] : null;
}

films.get("/:nom{[a-z0-9-]+[.]mp4}", async (c) => {
	const fichier = await env.ASSETS.fetch(new URL(c.req.path, c.req.url));
	if (!fichier.ok || !fichier.body) {
		return c.notFound();
	}
	const etag = fichier.headers.get("ETag") ?? "",
		taille = Number(fichier.headers.get("Content-Length")),
		headers: Record<string, string> = {
			"Content-Type": "video/mp4",
			"Cache-Control": "public, max-age=604800",
			"Accept-Ranges": "bytes",
			...(etag && { ETag: etag }),
		};
	if (etag && c.req.header("If-None-Match") === etag) {
		await fichier.body.cancel();
		return new Response(null, { status: 304, headers });
	}
	const range = c.req.header("Range"),
		si = c.req.header("If-Range");
	if (!range || (si && si !== etag)) {
		return new Response(fichier.body, {
			headers: { ...headers, ...(taille && { "Content-Length": String(taille) }) },
		});
	}
	const octets = taille ? null : await fichier.arrayBuffer(),
		total = octets?.byteLength ?? taille,
		m = morceau(range, total);
	if (m === undefined) {
		return new Response(octets ?? fichier.body, { headers });
	}
	if (m === null) {
		await fichier.body.cancel().catch(() => {});
		return new Response(null, {
			status: 416,
			headers: { ...headers, "Content-Range": `bytes */${total}` },
		});
	}
	const [debut, fin] = m;
	return new Response(
		// Du début à la fin, le fichier passe sans être lu ici : c'est la demande la plus fréquente.
		!octets && debut === 0 && fin === total - 1
			? fichier.body
			: (octets ?? (await fichier.arrayBuffer())).slice(debut, fin + 1),
		{
			status: 206,
			headers: {
				...headers,
				"Content-Range": `bytes ${debut}-${fin}/${total}`,
				"Content-Length": String(fin - debut + 1),
			},
		},
	);
});
