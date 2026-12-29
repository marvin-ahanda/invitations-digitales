/** La commande d'un carton : son forfait et son paiement. */
import { Hono } from "hono";
import type { Context } from "hono";
import { acteur, monEvenement } from "./acces.ts";
import type { Gere } from "./acces.ts";
import type { Dossier } from "./commandes.ts";
import { changerNombre, lireDossier, offrir } from "./commandes.ts";
import { TROP, tropDEnvois } from "./comptes.tsx";
import { bilan, fcfa, lireNombre, NATURES, promoPossible } from "./forfaits.ts";
import { allerPayer, dossierAJour } from "./payer.ts";
import { appliquer, normaliser, retirer } from "./promos.tsx";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { enLigne } from "./saspay.ts";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { PageForfait } from "./vues/forfait.tsx";

type C = Context<Env>;
const base = (e: Gere) => `/evenements/${e.code}/forfait`;

export const forfait = new Hono<Env>();

forfait.get("/", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const d = await dossierAJour(c, e.id),
		retour = d.transactions.find((t) => t.reference === c.req.query("paiement"));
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

/** Pose ou retire un code promo. Le client voit ensuite le nouveau montant, sans rien payer encore. */
async function poserCode(c: C, e: Gere, d: Dossier, saisie: string) {
	const refus = (await tropDEnvois(c)) ? TROP : await appliquer(d.commande, saisie, acteur(e));
	message(
		c,
		refus ?? `Code ${normaliser(saisie)} accepté : votre nouveau montant est affiché.`,
		!!refus,
	);
	return c.redirect(`${base(e)}#paiement`, 303);
}
forfait.post("/promo", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		d = await lireDossier(e.id);
	if (!texte(f, "retirer")) {
		return poserCode(c, e, d, texte(f, "promo"));
	}
	if (d.commande.promo_id && promoPossible(d.commande)) {
		await retirer(d.commande, acteur(e));
		message(c, "Code promo retiré.");
	}
	return c.redirect(`${base(e)}#paiement`, 303);
});

/** Le client a vu le montant et le confirme. Il est recalculé ici : le formulaire dit seulement ce qui a été vu. */
forfait.post("/payer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		d = await lireDossier(e.id),
		code = normaliser(texte(f, "promo"));
	// Un code écrit sans toucher « Appliquer » : il voit d'abord son nouveau montant.
	if (code && code !== d.commande.promo_code) {
		return poserCode(c, e, d, code);
	}
	const b = bilan(d.commande, d.grille, d.r.acompte),
		choix = b.choix.find((x) => x.nature === texte(f, "nature"));
	if (!choix || String(choix.montant) !== (texte(f, `vu_${choix.nature}`) || texte(f, "vu"))) {
		message(c, "Votre commande a changé entre-temps. Vérifiez-la avant de payer.", true);
		return c.redirect(base(e), 303);
	}
	const offre = choix.nature === "solde" ? null : b.cible;
	if (offre && !choix.montant) {
		await offrir(d.commande, offre, acteur(e), "Changement déjà couvert");
		message(c, `Forfait ${offre.nom} activé, sans rien de plus à payer.`);
		return c.redirect(base(e), 303);
	}
	const nom = offre?.nom ?? d.commande.forfait_nom,
		nature = NATURES[choix.nature].toLowerCase();
	return allerPayer(c, e, d, {
		...choix,
		offre,
		objet: `${nature}, forfait ${nom}`,
		phrase: `le forfait ${nom} (${nature} : ${fcfa(choix.montant)})`,
		page: base(e),
	});
});
