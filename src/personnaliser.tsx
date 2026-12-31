/** « Personnaliser » : le style d'un carton. Le client l'enregistre sur son carton, le Studio dans son brouillon. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { monEvenement, noter } from "./acces.ts";
import type { Gere } from "./acces.ts";
import { peut } from "./forfaits.ts";
import { lirePlaces } from "./galerie.tsx";
import { MES_IMAGES } from "./modele.ts";
import type { Evenement, Invite } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { liste, texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { ecrireStyle, ecrits, lireStyle, nettoyer, ORIGINE, RUBRIQUES } from "./style.ts";
import { Carton } from "./vues/carton.tsx";
import { PageStyle } from "./vues/personnaliser.tsx";

type C = Context<Env>;

/** Le formulaire, ramené à ce qui existe. « origine » remet le style du modèle. */
export function lireSaisieStyle(f: Formulaire, style: string): string {
	const avant = lireStyle({ style });
	if (texte(f, "origine")) {
		return ecrireStyle({ ...ORIGINE, ...ecrits(avant) });
	}
	const cles = Object.keys(RUBRIQUES),
		visibles = new Set(liste(f, "visible[]")),
		montrees = new Set(liste(f, "ordre[]"));
	return ecrireStyle(
		nettoyer({
			...ecrits(avant),
			polices: avant.polices,
			...Object.fromEntries(
				[
					"palette",
					"ecriture",
					"apparition",
					"ambiance",
					"disposition",
					"cadre",
					"presentation",
				].map((k) => [k, texte(f, k)]),
			),
			couleurs: Object.fromEntries(
				["fond", "encre", "accent"].map((k) => [k, texte(f, `couleur_${k}`)]),
			),
			grand: !!texte(f, "grand"),
			ordre: liste(f, "ordre[]"),
			// Sans les lignes des rubriques, le formulaire est incomplet : rien ne se cache par accident.
			caches:
				f["ordre[]"] === undefined ? [] : cles.filter((k) => montrees.has(k) && !visibles.has(k)),
			titres: Object.fromEntries(cles.map((k) => [k, texte(f, `titre_${k}`)])),
			textes: Object.fromEntries(cles.map((k) => [k, texte(f, `texte_${k}`)])),
		}),
	);
}

/** Un invité imaginaire : l'aperçu montre aussi la place de son nom et sa réponse. */
const INVITE = {
	nom: "Nom de l'invité",
	jeton: "",
	places: 2,
	presents: 0,
	reponse: "attente",
	message: "",
	libre: 0,
} as Invite;
/** La page entière, telle qu'un invité la verra. */
export const apercevoir = (c: C, e: Evenement, album: Array<string>) =>
	afficher(
		c,
		<Carton
			e={{ ...e, publie: 1, images: MES_IMAGES }}
			invite={INVITE}
			origine={new URL(c.req.url).origin}
			retour=""
			ouvert
			muet
			essai
			direct
			album={e.galerie_active && peut(e, "galerie") ? album : []}
		/>,
	);

export const personnaliser = new Hono<Env>();
const base = (e: Gere) => `/evenements/${e.code}`;
const avec = (suite: (c: C, e: Gere) => Promise<Response>) => async (c: C) => {
	const e = await monEvenement(c);
	return e ? suite(c, e) : c.notFound();
};

personnaliser.get(
	"/",
	avec(async (c, e) => {
		const photos = (await lirePlaces(e.id)).filter(Boolean).length;
		return afficher(c, <PageStyle e={e} base={base(e)} photos={photos} />);
	}),
);
personnaliser.post(
	"/apercu",
	avec(async (c, e) => {
		const f = (await c.req.parseBody()) as Formulaire,
			places = await lirePlaces(e.id);
		return apercevoir(
			c,
			{ ...e, style: lireSaisieStyle(f, e.style) },
			places.flatMap((id) => (id ? [`/i/${e.code}/galerie/${id}`] : [])),
		);
	}),
);
personnaliser.post(
	"/",
	avec(async (c, e) => {
		const style = lireSaisieStyle((await c.req.parseBody()) as Formulaire, e.style),
			le = Date.now();
		// L'image que montre WhatsApp dépend de ce style : une nouvelle date la fait redessiner.
		await env.DB.prepare("UPDATE evenements SET style = ?, modifie_le = ? WHERE id = ?")
			.bind(style, le, e.id)
			.run();
		await noter(e, "style", { le });
		message(
			c,
			style
				? e.publie
					? "Votre style est enregistré. Vos invités le voient déjà."
					: "Votre style est enregistré."
				: "Votre carton a repris son style de départ.",
		);
		return c.redirect(base(e), 303);
	}),
);
