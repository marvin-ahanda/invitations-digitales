/** La commande d'un carton : son forfait, son paiement et le montage de sa photo. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { acteur, monEvenement } from "./acces.ts";
import type { Gere } from "./acces.ts";
import {
	changerNombre,
	changerProduction,
	echouer,
	lireDossier,
	offrir,
	ouvrirTransaction,
} from "./commandes.ts";
import type { Dossier } from "./commandes.ts";
import { bilan, contenuDe, fcfa, lireNombre, NATURES, numero } from "./forfaits.ts";
import type { Offre, Transaction } from "./forfaits.ts";
import { lienWhatsapp, messageCommande } from "./modele.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { controlerTous, enLigne, ouvrirSession } from "./saspay.ts";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { PageForfait } from "./vues/forfait.tsx";

type C = Context<Env>;
const base = (e: Gere) => `/evenements/${e.code}/forfait`;
const enAttente = (t: Transaction) =>
	t.prestataire === "saspay" && t.statut === "pending" && !!t.session;

export const forfait = new Hono<Env>();

/** Le retour de la page de paiement passe aussi par ici : c'est SasPay qu'on interroge, pas l'adresse. */
forfait.get("/", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	let d = await lireDossier(e.id);
	const attente = d.transactions.filter(enAttente).slice(0, 3);
	const suites = enLigne() && attente.length ? await controlerTous(attente) : [];
	if (suites.some((x) => x === "paid" || x === "failed")) {
		d = await lireDossier(e.id);
	}
	const retour = d.transactions.find((t) => t.reference === c.req.query("paiement"));
	return afficher(
		c,
		<PageForfait e={e} d={d} {...(retour ? { retour } : {})} enLigne={enLigne()} />,
	);
});

forfait.post("/nombre", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const n = lireNombre(texte((await c.req.parseBody()) as Formulaire, "nombre"));
	if (!n) {
		message(c, "Indiquez un nombre d'invités, à partir de 1.", true);
		return c.redirect(base(e), 303);
	}
	const d = await lireDossier(e.id);
	const garde = await changerNombre(d.commande, n, d.inscrits, acteur(e));
	if (garde !== n) {
		message(c, `Votre liste compte déjà ${d.inscrits} personnes : c'est le minimum.`, true);
	}
	return c.redirect(base(e), 303);
});

/** Le client a vu le montant et le confirme. Il est recalculé ici : le formulaire dit seulement ce qui a été vu. */
forfait.post("/payer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		d = await lireDossier(e.id),
		b = bilan(d.commande, d.grille, d.r.acompte),
		choix = b.choix.find((x) => x.nature === texte(f, "nature"));
	if (!choix || String(choix.montant) !== texte(f, "vu")) {
		message(c, "Votre commande a changé entre-temps. Vérifiez-la avant de payer.", true);
		return c.redirect(base(e), 303);
	}
	const offre = choix.nature === "solde" ? null : b.cible;
	if (offre && !choix.montant) {
		await offrir(d.commande, offre, acteur(e), "Changement déjà couvert");
		message(c, `Forfait ${offre.nom} activé, sans rien de plus à payer.`);
		return c.redirect(base(e), 303);
	}
	return enLigne() ? payerEnLigne(c, e, d, choix, offre) : payerAutrement(c, e, d, choix, offre);
});

const REPRISE = 30 * 60_000;
/** Un paiement déjà ouvert pour la même chose : on le reprend, plutôt que d'en laisser deux. */
const reprendre = (
	d: Dossier,
	choix: { nature: string; montant: number },
	offre: Offre | null,
	prestataire: string,
) =>
	d.transactions.find(
		(t) =>
			t.statut === "pending" &&
			t.prestataire === prestataire &&
			t.nature === choix.nature &&
			t.montant === choix.montant &&
			t.forfait === (offre && JSON.stringify(offre)),
	);

async function payerEnLigne(
	c: C,
	e: Gere,
	d: Dossier,
	{ nature, montant }: { nature: Transaction["nature"]; montant: number },
	offre: Offre | null,
) {
	const ouverte = reprendre(d, { nature, montant }, offre, "saspay");
	if (ouverte?.adresse && Date.now() - ouverte.cree_le < REPRISE) {
		return c.redirect(ouverte.adresse, 303);
	}
	const client = await env.DB.prepare("SELECT email, prenom FROM utilisateurs WHERE id = ?")
		.bind(e.utilisateur_id)
		.first<{ email: string; prenom: string }>();
	const t = await ouvrirTransaction(d.commande, nature, montant, offre, "saspay");
	try {
		return c.redirect(
			await ouvrirSession(
				t,
				client!,
				`${env.NOM_SITE}, commande ${numero(d.commande)} : ${NATURES[nature].toLowerCase()}, forfait ${offre?.nom ?? d.commande.forfait_nom}`,
				new URL(`${base(e)}?paiement=${t.reference}`, c.req.url).href,
			),
			303,
		);
	} catch (error) {
		console.error(error);
		await echouer(t, "SasPay", "page de paiement indisponible");
		message(
			c,
			"La page de paiement ne répond pas. Rien n'a été prélevé : réessayez dans un instant.",
			true,
		);
		return c.redirect(base(e), 303);
	}
}

/** Sans paiement en ligne : la demande est notée, puis WhatsApp s'ouvre. Le propriétaire du site confirme. */
async function payerAutrement(
	c: C,
	e: Gere,
	d: Dossier,
	choix: { nature: Transaction["nature"]; montant: number },
	offre: Offre | null,
) {
	if (!reprendre(d, choix, offre, "manuel")) {
		await ouvrirTransaction(d.commande, choix.nature, choix.montant, offre, "manuel");
	}
	return c.redirect(
		lienWhatsapp(
			env.WHATSAPP,
			messageCommande(
				e,
				numero(d.commande),
				`je règle le forfait ${offre?.nom ?? d.commande.forfait_nom} (${NATURES[choix.nature].toLowerCase()} : ${fcfa(choix.montant)}).${d.r.paiement ? " Voici la preuve de mon paiement." : " Comment puis-je payer ?"}`,
			),
		),
		303,
	);
}

/** Le client a reçu son montage : il le valide, ou demande une correction dans la limite de son forfait. */
forfait.post("/montage", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		{ commande } = await lireDossier(e.id),
		suite = `/evenements/${e.code}/fichiers`,
		demande = texte(f, "correction");
	if (commande.production !== "envoye") {
		message(c, "Le montage n'attend pas votre avis pour l'instant.", true);
		return c.redirect(suite, 303);
	}
	if (texte(f, "avis") === "valide") {
		await env.DB.batch(changerProduction(commande.id, "valide", acteur(e)));
		message(c, "Montage validé, merci !");
		return c.redirect(suite, 303);
	}
	if (!demande || demande.length > 1000) {
		message(c, "Décrivez la correction en 1 000 caractères au maximum.", true);
		return c.redirect(suite, 303);
	}
	const prise = await env.DB.prepare(
		"UPDATE commandes SET corrections = corrections + 1 WHERE id = ? AND production = 'envoye' AND corrections < ?",
	)
		.bind(commande.id, contenuDe(commande).corrections)
		.run();
	if (!prise.meta.changes) {
		message(c, "Toutes les corrections de votre forfait sont utilisées.", true);
		return c.redirect(suite, 303);
	}
	await env.DB.batch(
		changerProduction(commande.id, "en_cours", acteur(e), {
			detail: `Correction demandée : ${demande}`,
		}),
	);
	message(c, "Correction demandée. Nous reprenons le montage.");
	return c.redirect(suite, 303);
});
