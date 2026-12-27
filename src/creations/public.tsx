/** Les créations exclusives, ouvertes à tous : présentation, exemples et demande. Seul l'envoi demande un compte. */
import { env, waitUntil } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { servir, taille } from "../fichiers.ts";
import { jeton, TYPES as TYPES_CARTON } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { afficher } from "../rendu.tsx";
import type { Env } from "../rendu.tsx";
import { texte } from "../saisie.ts";
import type { Formulaire } from "../saisie.ts";
import { PageDemande } from "../vues/creation-demande.tsx";
import { PageCreation, PageCreations } from "../vues/creations.tsx";
import { alerterStudio, annoncer } from "./avis.ts";
import { demander, lireCreation, MAX_OUVERTES } from "./base.ts";
import { lireDemande } from "./brief.ts";
import { imagesStyles, lireImage, requeteExemples, requeteStyles } from "./catalogue.ts";
import type { Exemple } from "./catalogue.ts";
import { estOffre, lireVente, OFFRES, ouverte, requeteVente, TYPES, vente } from "./offres.ts";
import type { Offre } from "./offres.ts";

type C = Context<Env>;
export const creations = new Hono<Env>();

/** Le carton d'où vient la demande, si la personne connectée l'a créé. */
const lireCarton = async (c: C, code: string | undefined): Promise<Evenement | null> =>
	c.var.utilisateur && /^[a-z0-9]{10}$/.test(code ?? "")
		? env.DB.prepare(
				"SELECT * FROM evenements WHERE code = ? AND utilisateur_id = ? AND supprime_par IS NULL",
			)
				.bind(code, c.var.utilisateur.id)
				.first<Evenement>()
		: null;
const suite = (c: C) => {
	const code = c.req.query("carton") ?? "";
	return /^[a-z0-9]{10}$/.test(code) ? `?carton=${code}` : "";
};

creations.get("/", async (c) =>
	afficher(c, <PageCreations vente={await lireVente()} suite={suite(c)} />),
);
creations.get("/image/:id{[a-z0-9]{16}}", async (c) =>
	servir(c, await lireImage(c.req.param("id"), taille(c)), "public, max-age=86400"),
);
creations.get("/:genre{musique|video}", async (c) => {
	const genre = c.req.param("genre") as "musique" | "video";
	const [v, e, s] = await env.DB.batch([requeteVente(), requeteExemples(), requeteStyles()]);
	return afficher(
		c,
		<PageCreation
			genre={genre}
			vente={vente((v.results[0] as { valeur: string } | undefined)?.valeur)}
			exemples={(e.results as Array<Exemple>).filter((x) => x.genre === genre)}
			images={imagesStyles(s.results)}
			origine={new URL(c.req.url).origin}
			suite={suite(c)}
		/>,
	);
});

/** Ce que le compte et le carton disent déjà. */
function prerempli(c: C, e: Evenement | null, offre: Offre): Formulaire {
	const u = c.var.utilisateur,
		connu = e && Object.hasOwn(TYPES[offre], e.type);
	return {
		...(u ? { client: u.prenom, telephone: u.telephone, email: u.email } : null),
		...(e
			? {
					type: connu ? e.type : "autre",
					nom_type: connu ? "" : e.nom_type || TYPES_CARTON[e.type].nom,
					noms: e.titre,
					date: e.date,
					description: e.lieu ? `Lieu : ${e.lieu}` : "",
				}
			: null),
	};
}

creations.get("/:offre/commander", async (c) => {
	const offre = c.req.param("offre");
	if (!estOffre(offre)) {
		return c.notFound();
	}
	const [[v, s], e] = await Promise.all([
			env.DB.batch([requeteVente(), requeteStyles()]),
			lireCarton(c, c.req.query("carton")),
		]),
		lue = vente((v.results[0] as { valeur: string } | undefined)?.valeur);
	return ouverte(lue, offre)
		? afficher(
				c,
				<PageDemande
					offre={offre}
					vente={lue}
					v={prerempli(c, e, offre)}
					images={imagesStyles(s.results)}
					carton={e}
					envoi={jeton(16)}
					connecte={!!c.var.utilisateur}
				/>,
			)
		: c.redirect("/creations");
});

creations.post("/:offre/commander", async (c) => {
	const offre = c.req.param("offre");
	if (!estOffre(offre)) {
		return c.notFound();
	}
	const f = (await c.req.parseBody({ all: false })) as Formulaire,
		{ x, erreurs } = lireDemande(f, offre),
		moi = c.var.utilisateur;
	const [[v, s], e] = await Promise.all([
			env.DB.batch([requeteVente(), requeteStyles()]),
			lireCarton(c, texte(f, "carton")),
		]),
		lue = vente((v.results[0] as { valeur: string } | undefined)?.valeur);
	if (!ouverte(lue, offre)) {
		return c.redirect("/creations", 303);
	}
	const refuser = () =>
		afficher(
			c,
			<PageDemande
				offre={offre}
				vente={lue}
				v={f}
				erreurs={erreurs}
				images={imagesStyles(s.results)}
				carton={e}
				envoi={x.envoi}
				connecte={!!moi}
			/>,
			422,
		);
	if (!moi) {
		erreurs["_"] =
			"Connectez-vous dans un autre onglet, puis revenez ici et envoyez. Vos réponses restent en place.";
		return refuser();
	}
	if (Object.keys(erreurs).length) {
		return refuser();
	}
	const reference = await demander(
		// Le prix vient d'ici, jamais du formulaire.
		{ ...x, prix_depart: lue[offre].prix, evenement_id: e?.id ?? null },
		moi.id,
	);
	if (!reference) {
		erreurs["_"] =
			`Vous avez déjà ${MAX_OUVERTES} demandes en cours. Attendez une réponse, ou annulez-en une.`;
		return refuser();
	}
	const d = await lireCreation(reference, moi.id);
	if (d && d.journal.length === 1 && Date.now() - d.c.cree_le < 60_000) {
		const { origin } = new URL(c.req.url);
		waitUntil(
			Promise.all([
				annoncer(d.c, "recue", origin),
				alerterStudio(d.c, `Nouvelle demande : ${OFFRES[offre].nom}`, `${d.c.noms}.`, origin),
			]),
		);
	}
	return c.redirect(`/mes-creations/${reference}?envoyee`, 303);
});
