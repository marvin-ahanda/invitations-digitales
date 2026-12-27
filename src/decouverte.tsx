/**
 * Un visiteur sans compte voit l'invitation qu'il vient de composer, dix secondes après l'avoir ouverte. Ensuite, comme
 * dès qu'il veut la partager, on lui demande de se connecter. Son navigateur garde le carton ; ici, on ne garde que l'heure.
 */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import { empreinte, poserCookie, secret } from "./comptes.tsx";
import { lireSaisie } from "./galerie.tsx";
import { MES_IMAGES } from "./modele.ts";
import { afficher } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { lireEvenement } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { Carton } from "./vues/carton.tsx";
import { FINIR } from "./vues/compte.tsx";
import { Attendre } from "./vues/decouverte.tsx";

const DUREE = 10_000,
	COOKIE = "visite",
	GARDE = 30 * 86_400_000;
/** Ce qui reste à voir. Rien n'a commencé tant que l'invitation est fermée. */
const reste = (ouverte: number | null) =>
	ouverte === null ? DUREE : Math.max(0, DUREE - (Date.now() - ouverte));

const visite = async (c: Context<Env>) => {
	const s = getCookie(c, COOKIE) ?? "";
	return /^[0-9a-f]{64}$/.test(s) ? empreinte(s) : null;
};

export const decouverte = new Hono<Env>();
decouverte.use(async (c, next) => {
	await next();
	c.res.headers.set("Cache-Control", "private, no-store");
});

/** Le navigateur y envoie le carton qu'il garde (public/js/decouvrir.js), et montre la réponse à la place. */
decouverte.get("/", (c) =>
	c.var.utilisateur ? c.redirect(FINIR) : afficher(c, <Attendre script="decouvrir" />),
);

decouverte.post("/", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire,
		{ e, erreurs } = lireEvenement(f);
	if (Object.keys(erreurs).length) {
		return c.text("Il manque des réponses dans le formulaire.", 422);
	}
	const album = lireSaisie(f);
	Object.assign(e, { droits: '["photo","galerie"]', images: MES_IMAGES });
	if (album) {
		e.galerie_titre = album.titre;
	}
	let cle = await visite(c);
	if (!cle) {
		const s = secret();
		poserCookie(c, COOKIE, s, GARDE);
		cle = await empreinte(s);
	}
	// Corrigée, l'invitation se regarde de nouveau. La même, rechargée, reprend où elle en était.
	const contenu = await empreinte(JSON.stringify([e, album?.places])),
		[, r] = await env.DB.batch([
			env.DB.prepare("DELETE FROM decouvertes WHERE expire_le < ?").bind(Date.now()),
			env.DB.prepare(
				`INSERT INTO decouvertes VALUES (?1, ?2, NULL, ?3) ON CONFLICT DO UPDATE SET
				ouverte_le = iif(contenu = excluded.contenu, ouverte_le, NULL), contenu = excluded.contenu,
				expire_le = excluded.expire_le RETURNING ouverte_le`,
			).bind(cle, contenu, Date.now() + GARDE),
		]);
	return afficher(
		c,
		<Carton
			e={e}
			invite={null}
			origine={new URL(c.req.url).origin}
			retour=""
			ouvert
			direct={false}
			essai
			album={(album?.places ?? []).flatMap((id) => (id ? [`${MES_IMAGES}/${id}`] : []))}
			decouverte={{ fini: !reste((r.results[0] as { ouverte_le: number | null }).ouverte_le) }}
		/>,
	);
});

/** Il vient d'ouvrir son invitation. La réponse part quand le temps est écoulé : c'est elle qui fait venir la connexion. */
decouverte.post("/ouverte", async (c) => {
	const cle = await visite(c),
		ouverte =
			cle &&
			(await env.DB.prepare(
				"UPDATE decouvertes SET ouverte_le = COALESCE(ouverte_le, ?) WHERE empreinte = ? RETURNING ouverte_le",
			)
				.bind(Date.now(), cle)
				.first<number>("ouverte_le"));
	await scheduler.wait(ouverte ? reste(ouverte) : DUREE);
	return c.body(null, 204);
});
