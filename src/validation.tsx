/** « Votre invitation est prête » : le client regarde la version préparée pour lui, l'accepte ou la fait corriger. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { acteur, monEvenement, noter } from "./acces.ts";
import type { Gere } from "./acces.ts";
import { raison, servir, taille } from "./fichiers.ts";
import { imagesDuPortrait } from "./portrait.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { fondre, habiller, lireAtelier, presenteeDe, publier, repondre } from "./versions.ts";
import type { Atelier } from "./versions.ts";
import { Carton } from "./vues/carton.tsx";
import { PageValidation } from "./vues/validation.tsx";

type C = Context<Env>;
export const validation = new Hono<Env>();
const base = (e: Gere) => `/evenements/${e.code}/validation`;
const avec = (suite: (c: C, e: Gere, a: Atelier) => Promise<Response>) => async (c: C) => {
	const e = await monEvenement(c),
		a = e && (await lireAtelier(e.id, "id"));
	return e && a ? suite(c, e, a) : c.notFound();
};

validation.get(
	"/",
	avec(async (c, e, a) => {
		const v = presenteeDe(a);
		if (!v) {
			message(c, "Aucune nouvelle version n'attend votre avis pour l'instant.");
			return c.redirect(`/evenements/${e.code}`, 303);
		}
		return afficher(
			c,
			<PageValidation
				e={e}
				a={a}
				v={v}
				contenu={fondre(v, a.publique)}
				images={`${base(e)}/image`}
				solde={Math.max(0, a.e.prix - a.e.paye - a.e.rembourse)}
			/>,
		);
	}),
);
validation.get(
	"/apercu",
	avec(async (c, e, a) => {
		const v = presenteeDe(a);
		if (!v) {
			return c.notFound();
		}
		const contenu = fondre(v, a.publique),
			images = `${base(e)}/image`;
		return afficher(
			c,
			<Carton
				e={{ ...habiller(a.e, contenu, images), publie: 0 }}
				invite={null}
				origine={new URL(c.req.url).origin}
				retour={base(e)}
				ouvert
				muet
				direct={false}
				album={
					contenu.galerie_active
						? contenu.galerie.filter((x) => x !== null).map((id) => `${images}/${id}`)
						: []
				}
			/>,
		);
	}),
);
/** Seulement les images de la version présentée. Un brouillon ne se devine pas, même avec l'identifiant d'une image. */
validation.get(
	"/image/:id",
	avec(async (c, _e, a) => {
		const v = presenteeDe(a),
			x = v && fondre(v, a.publique),
			id = c.req.param("id") ?? "";
		if (!x || ![x.couverture_id, x.calque_id, ...imagesDuPortrait(x), ...x.galerie].includes(id)) {
			return c.notFound();
		}
		return servir(
			c,
			await env.DB.prepare(
				`SELECT ${taille(c)} image FROM fichiers WHERE id = ? AND evenement_id = ?`,
			)
				.bind(id, a.e.id)
				.first<string>("image"),
			"private, max-age=3600",
		);
	}),
);
validation.post(
	"/",
	avec(async (c, e, a) => {
		const f = (await c.req.parseBody()) as Formulaire,
			choix = texte(f, "choix");
		try {
			if (choix === "publier") {
				await publier(a, acteur(e));
				message(
					c,
					e.publie
						? "C'est en ligne : vos invités voient votre nouveau carton."
						: "Votre nouveau carton est prêt. Touchez « Publier » pour que vos invités puissent l'ouvrir.",
				);
				await noter(e, "version");
				return c.redirect(`/evenements/${e.code}`, 303);
			}
			if (choix !== "accepter" && choix !== "corriger" && choix !== "signaler") {
				return await c.notFound();
			}
			await repondre(a, acteur(e), choix, texte(f, "mot"));
			await noter(e, "version");
			if (choix === "accepter") {
				message(c, "Merci ! Il ne reste qu'à publier votre nouveau carton.");
				return c.redirect(base(e), 303);
			}
			message(c, "Message reçu. Nous corrigeons votre carton et vous le représentons.");
			return c.redirect(`/evenements/${e.code}`, 303);
		} catch (error) {
			message(c, raison(error), true);
			return c.redirect(base(e), 303);
		}
	}),
);
