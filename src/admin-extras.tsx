/** Administration : les commandes de musique et de vidéo, de leur prix à leur envoi sur WhatsApp. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import {
	annonceDe,
	annulerExtra,
	avancerExtra,
	fixerPrix,
	listerExtras,
	paiementAttendu,
	PRIX_REFUSE,
	recevoirExtra,
	rembourserExtra,
} from "./commandes-extras.ts";
import { echouer, lireDossier } from "./commandes.ts";
import type { Dossier } from "./commandes.ts";
import { achatsDe, minuscule, nommer } from "./extras.ts";
import type { Extra } from "./extras.ts";
import { fcfa } from "./forfaits.ts";
import type { Evenement } from "./modele.ts";
import { lireReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { controlerTous, enLigne } from "./saspay.ts";
import { FicheExtra, ListeExtras } from "./vues/extras-admin.tsx";

type C = Context<Env>;
/** Protégé par admin.tsx, qui le monte. */
export const adminExtras = new Hono<Env>();

adminExtras.get("/", async (c) => {
	const [l, { ventes }] = await Promise.all([
		listerExtras(c.req.query("filtre"), {
			page: Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1),
		}),
		lireReglages(),
	]);
	return afficher(c, <ListeExtras {...l} ventes={ventes} />);
});

/** La commande de musique ou de vidéo de l'adresse, avec toute la commande du carton. */
export async function lireExtra(id: number): Promise<{ d: Dossier; x: Extra } | null> {
	const commande = await env.DB.prepare("SELECT commande_id FROM extras WHERE id = ?")
			.bind(id)
			.first<number>("commande_id"),
		d = commande ? await lireDossier(commande, "id") : null,
		x = d?.extras.find((y) => y.id === id);
	return d && x ? { d, x } : null;
}
const lui = (c: C) => lireExtra(Number(c.req.param("id")));
const qui = (c: C) => c.var.utilisateur!.prenom;
const retour = (c: C, x: Extra, phrase: string, erreur = false) => {
	message(c, phrase, erreur);
	return c.redirect(`/admin/musique-video/${x.id}`, 303);
};

adminExtras.get("/:id{[0-9]+}", async (c) => {
	const m = await lui(c);
	if (!m) {
		return c.notFound();
	}
	const { d, x } = m;
	const [u, e] = await env.DB.batch([
		env.DB.prepare("SELECT id, prenom FROM utilisateurs WHERE id = ?").bind(
			d.commande.utilisateur_id,
		),
		env.DB.prepare("SELECT * FROM evenements WHERE id = ?").bind(d.commande.evenement_id),
	]);
	return afficher(
		c,
		<FicheExtra
			d={d}
			x={x}
			client={(u.results[0] ?? null) as { id: number; prenom: string } | null}
			evenement={(e.results[0] ?? null) as Evenement | null}
			attendu={paiementAttendu(d, x)}
			annonce={annonceDe(d, x)}
			enLigne={enLigne()}
			origine={new URL(c.req.url).origin}
		/>,
	);
});

adminExtras.post("/:id{[0-9]+}/prix", async (c) => {
	const m = await lui(c);
	if (!m) {
		return c.notFound();
	}
	const saisi = texte((await c.req.parseBody()) as Formulaire, "prix"),
		fait = saisi !== "" && (await fixerPrix(m.d, m.x, Number(saisi), qui(c)));
	return retour(
		c,
		m.x,
		fait
			? Number(saisi)
				? `Prix enregistré : ${fcfa(Number(saisi))}. Le client le voit déjà.`
				: "Offerte. Le client n'a rien à payer."
			: PRIX_REFUSE,
		!fait,
	);
});

adminExtras.post("/:id{[0-9]+}/paiement", async (c) => {
	const m = await lui(c);
	if (!m) {
		return c.notFound();
	}
	const { d, x } = m,
		suite = texte((await c.req.parseBody()) as Formulaire, "suite");
	if (suite === "verifier") {
		const t = d.transactions.find(
			(y) =>
				y.prestataire === "saspay" &&
				y.statut === "pending" &&
				y.session &&
				achatsDe(y).some((a) => a.id === x.id),
		);
		if (!t || !enLigne()) {
			return retour(c, x, "Aucun paiement SasPay à vérifier.", true);
		}
		const [etat] = await controlerTous([t]);
		return retour(
			c,
			x,
			etat === "paid"
				? "SasPay confirme le paiement."
				: etat === "failed"
					? "SasPay indique que ce paiement n'a pas abouti."
					: "SasPay attend encore ce paiement.",
			etat !== "paid",
		);
	}
	if (suite === "refuse") {
		const t = annonceDe(d, x);
		if (t) {
			await echouer(t, qui(c), "non reçu");
		}
		return retour(c, x, "Paiement noté comme non reçu. Le client peut payer de nouveau.");
	}
	const achats = paiementAttendu(d, x),
		montant = await recevoirExtra(d, x, qui(c));
	return montant && achats
		? retour(
				c,
				x,
				`${fcfa(montant)} notés pour ${minuscule(nommer(achats.map((a) => a.genre)))}. La création peut commencer.`,
			)
		: retour(c, x, "Aucun paiement n'est attendu pour cette commande.", true);
});

adminExtras.post("/:id{[0-9]+}/etape", async (c) => {
	const m = await lui(c),
		etape = texte((await c.req.parseBody()) as Formulaire, "etape");
	if (!m || (etape !== "a_faire" && etape !== "en_cours" && etape !== "envoyee")) {
		return c.notFound();
	}
	const fait = await avancerExtra(m.x, etape, qui(c));
	return retour(
		c,
		m.x,
		fait
			? {
					a_faire: "C'est noté : à créer.",
					en_cours: "C'est noté : la création est commencée. Le client le voit.",
					envoyee: "C'est noté : envoyée au client.",
				}[etape]
			: "L'étape n'a pas changé.",
		!fait,
	);
});

adminExtras.post("/:id{[0-9]+}/annuler", async (c) => {
	const m = await lui(c);
	if (!m) {
		return c.notFound();
	}
	const fait = await annulerExtra(m.d, m.x, qui(c));
	return retour(
		c,
		m.x,
		fait
			? "Commande annulée."
			: "Cette commande est payée : notez d'abord le remboursement, elle s'annulera.",
		!fait,
	);
});

adminExtras.post("/:id{[0-9]+}/remboursement", async (c) => {
	const m = await lui(c);
	if (!m) {
		return c.notFound();
	}
	const refus = await rembourserExtra(
		m.d,
		m.x,
		Number(texte((await c.req.parseBody()) as Formulaire, "montant")),
		qui(c),
	);
	return retour(c, m.x, refus ?? "Remboursement noté.", !!refus);
});
