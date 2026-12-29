/** Accès offerts : des influenceurs et partenaires créent leurs cartons sans payer, et partagent leur code promo. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import { lireDossier, offrir } from "./commandes.ts";
import { envoiActif, envoyerCourriel } from "./courriel.ts";
import { lireGrille } from "./forfaits.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { PageOfferts } from "./vues/offerts.tsx";
import type { LigneOfferte } from "./vues/offerts.tsx";

const db = () => env.DB;
/** Chaque adresse peut demander un e-mail et plusieurs écritures : au-delà, Cloudflare arrêterait la page en route. */
const MAX = 15;

/** À l'inscription, dont ?1 est l'adresse : la formule du nouveau compte. */
export const FORMULE_DU_COMPTE =
	"iif(EXISTS (SELECT 1 FROM offerts WHERE email = ?1), 'pro', 'decouverte')";

/** Le compte s'il existe, ou la future inscription. Ses cartons encore sans forfait reçoivent le leur aussitôt. */
export async function accorder(email: string, auteur: string): Promise<void> {
	const [, , attente] = await db().batch([
		db()
			.prepare("INSERT INTO offerts VALUES (?, ?, ?) ON CONFLICT DO NOTHING")
			.bind(email, auteur, Date.now()),
		db().prepare("UPDATE utilisateurs SET formule = 'pro' WHERE email = ?").bind(email),
		db()
			.prepare(
				`SELECT c.id FROM commandes c JOIN utilisateurs u ON u.id = c.utilisateur_id
				WHERE email = ? AND capacite = 0 AND paye = 0 AND evenement_id IS NOT NULL ORDER BY c.id DESC LIMIT 10`,
			)
			.bind(email),
	]);
	const cartons = attente.results as Array<{ id: number }>;
	if (cartons.length) {
		const complet = (await lireGrille()).at(-1)!;
		for (const { id } of cartons) {
			await offrir((await lireDossier(id, "id")).commande, complet, auteur);
		}
	}
}
/** Ce qui a déjà été offert reste ; seuls les prochains cartons redeviennent payants. */
export const reprendre = (email: string) =>
	db().batch([
		db().prepare("DELETE FROM offerts WHERE email = ?").bind(email),
		db().prepare("UPDATE utilisateurs SET formule = 'decouverte' WHERE email = ?").bind(email),
	]);

/** Le message à envoyer, par e-mail ou sur WhatsApp. */
export const invitation = (email: string, inscrit: boolean, origine: string) =>
	`Bonjour,\n\n${env.NOM_SITE} vous offre un accès gratuit : créez autant de cartons d'invitation que vous voulez, sans payer de forfait, et partagez votre propre code promo.\n\n${
		inscrit
			? `Connectez-vous avec ${email}, puis créez votre code promo :\n${origine}/code-promo`
			: `Créez votre compte avec l'adresse ${email} (et pas une autre), puis votre code promo :\n${origine}/compte/inscription?suite=/code-promo`
	}`;

export const adminOfferts = new Hono<Env>();
adminOfferts.get("/", async (c) => {
	const { results } = await db()
		.prepare(
			`SELECT o.email, o.le, u.id, prenom, telephone, code, (SELECT COUNT(*) FROM evenements WHERE utilisateur_id = u.id) cartons,
			(SELECT COUNT(DISTINCT commande_id) FROM promo_gains WHERE promo_id = p.id) clients
			FROM offerts o LEFT JOIN utilisateurs u ON u.email = o.email LEFT JOIN promos p ON p.utilisateur_id = u.id
			ORDER BY o.le DESC, o.email LIMIT 300`,
		)
		.all<LigneOfferte>();
	return afficher(
		c,
		<PageOfferts
			lignes={results}
			max={MAX}
			courriel={envoiActif()}
			message={(l) => invitation(l.email, !!l.id, new URL(c.req.url).origin)}
		/>,
	);
});
adminOfferts.post("/", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire,
		adresses = [
			...new Set(
				texte(f, "emails")
					.toLowerCase()
					.split(/[\s,;<>]+/)
					.filter((x) => x.includes("@")),
			),
		],
		mauvaises = adresses.filter((x) => x.length > 200 || !/^[^\s@"]+@[^\s@"]+\.[^\s@".]+$/.test(x));
	const refus = !adresses.length
		? "Écrivez au moins une adresse e-mail."
		: mauvaises.length
			? `Adresse à corriger : ${mauvaises[0]}. Rien n'a été enregistré.`
			: adresses.length > MAX
				? `${MAX} adresses à la fois au maximum. Rien n'a été enregistré.`
				: "";
	if (refus) {
		message(c, refus, true);
		return c.redirect("/admin/offerts", 303);
	}
	for (const x of adresses) {
		await accorder(x, c.var.utilisateur!.prenom);
	}
	const prevenir = envoiActif() && texte(f, "prevenir") === "oui";
	if (prevenir) {
		const { results } = await db()
				.prepare(
					`SELECT email FROM utilisateurs WHERE email IN (${adresses.map(() => "?").join(", ")})`,
				)
				.bind(...adresses)
				.all<{ email: string }>(),
			inscrits = new Set(results.map((x) => x.email)),
			{ origin } = new URL(c.req.url);
		c.executionCtx.waitUntil(
			Promise.all(
				adresses.map((x) =>
					envoyerCourriel(
						x,
						`Votre accès gratuit à ${env.NOM_SITE}`,
						invitation(x, inscrits.has(x), origin),
					),
				),
			),
		);
	}
	message(
		c,
		`Accès offert à ${adresses.length > 1 ? `${adresses.length} adresses` : adresses[0]}.${prevenir ? " L'e-mail part maintenant." : ""}`,
	);
	return c.redirect("/admin/offerts", 303);
});
adminOfferts.post("/retirer", async (c) => {
	const email = texte((await c.req.parseBody()) as Formulaire, "email");
	await reprendre(email);
	message(c, `Accès retiré à ${email}. Ses cartons déjà offerts restent en ligne.`);
	return c.redirect("/admin/offerts", 303);
});
