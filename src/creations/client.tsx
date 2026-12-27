/** « Mes créations personnalisées » : chaque adresse vérifie que la commande est bien à la personne connectée. */
import { env, waitUntil } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { exigerCompte } from "../comptes.tsx";
import { fcfa } from "../forfaits.ts";
import { lireReglages } from "../reglages.ts";
import { afficher, message } from "../rendu.tsx";
import type { Env } from "../rendu.tsx";
import { texte } from "../saisie.ts";
import type { Formulaire } from "../saisie.ts";
import { enLigne } from "../saspay.ts";
import { PageMaCreation, PageMesCreations, PageRecu } from "../vues/mes-creations.tsx";
import type { LigneCreation } from "../vues/mes-creations.tsx";
import { alerterStudio } from "./avis.ts";
import {
	accepterDevis,
	annulerCreation,
	approuver,
	corriger,
	derniere,
	ecrire,
	lireCreation,
	marquerLu,
	noterFichiers,
	refuserDevis,
} from "./base.ts";
import type { Acteur, Dossier } from "./base.ts";
import { CORRECTIONS, majuscule, MAX_TEXTE, OFFRES } from "./offres.ts";
import type { TypeCorrection } from "./offres.ts";
import { creationAJour, payerCreation } from "./paiement.ts";

type C = Context<Env>;
export const mesCreations = new Hono<Env>();
mesCreations.use(exigerCompte);

const ADRESSE = "/:reference{CR-[A-Z2-9]{6}}";
const lire = (c: C) => lireCreation(c.req.param("reference")!, c.var.utilisateur!.id);
const moi = (c: C): Acteur => ({ cote: "client", nom: c.var.utilisateur!.prenom });
const long = (f: Formulaire, cle: string) => texte(f, cle).slice(0, MAX_TEXTE);
const TARD = "Cette page avait changé entre-temps. Voici où en est votre commande.";
/** Répond à un geste : la phrase s'affiche, et l'administration est prévenue. */
function suite(c: C, d: Dossier, dit: string | null, alerte?: [titre: string, texte: string]) {
	message(c, dit ?? TARD, !dit);
	if (dit && alerte) {
		waitUntil(alerterStudio(d.c, ...alerte, new URL(c.req.url).origin));
	}
	return c.redirect(`/mes-creations/${d.c.reference}`, 303);
}

mesCreations.get("/", async (c) => {
	const { results } = await env.DB.prepare(
		`SELECT c.*, (SELECT group_concat(etape) FROM creation_taches WHERE creation_id = c.id) etapes
		FROM creations c WHERE utilisateur_id = ? ORDER BY modifie_le DESC LIMIT 200`,
	)
		.bind(c.var.utilisateur!.id)
		.all<LigneCreation>();
	return afficher(c, <PageMesCreations lignes={results} />);
});

mesCreations.get(ADRESSE, async (c) => {
	const d = await creationAJour(c, c.req.param("reference"), c.var.utilisateur!.id);
	if (!d) {
		return c.notFound();
	}
	if (d.c.nouveau_client) {
		await marquerLu(d.c.id, "client");
	}
	const paiement = c.req.query("paiement");
	return afficher(
		c,
		<PageMaCreation
			d={d}
			envoyee={c.req.query("envoyee") !== undefined}
			retour={paiement ? d.paiements.find((p) => p.reference === paiement) : undefined}
			enLigne={enLigne()}
			moyens={d.c.du ? (await lireReglages()).paiement : ""}
		/>,
	);
});
mesCreations.get(`${ADRESSE}/recu/:numero`, async (c) => {
	const d = await lire(c),
		p = d?.paiements.find((x) => x.reference === c.req.param("numero") && x.confirme_le);
	return d && p ? afficher(c, <PageRecu d={d} p={p} />) : c.notFound();
});

mesCreations.post(`${ADRESSE}/devis/:id`, async (c) => {
	const d = await lire(c);
	if (!d) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		id = Number(c.req.param("id")),
		action = texte(f, "action"),
		motif = long(f, "motif");
	if (action === "accepter") {
		const fait = await accepterDevis(d, id, Number(texte(f, "vu")), moi(c)),
			q = d.devis.find((x) => x.id === id);
		return suite(
			c,
			d,
			fait
				? q!.total > d.c.paye
					? "Devis accepté. Il ne reste qu'à payer pour lancer la création."
					: "Devis accepté, merci ! Nous nous y mettons."
				: null,
			["Devis accepté", `${fcfa(q?.total ?? 0)}.`],
		);
	}
	if (action === "refuser") {
		return suite(
			c,
			d,
			(await refuserDevis(d, id, motif, moi(c)))
				? "Devis refusé. Écrivez-nous si vous voulez une autre proposition."
				: null,
			["Devis refusé", motif],
		);
	}
	if (!motif) {
		message(c, "Écrivez votre question.", true);
		return c.redirect(`/mes-creations/${d.c.reference}#devis`, 303);
	}
	await ecrire(d, moi(c), motif);
	return suite(c, d, "Question envoyée. Votre devis reste valable en attendant.", [
		"Question sur un devis",
		motif,
	]);
});

mesCreations.post(`${ADRESSE}/payer`, async (c) => {
	const d = await creationAJour(c, c.req.param("reference"), c.var.utilisateur!.id);
	if (!d) {
		return c.notFound();
	}
	return d.c.du
		? payerCreation(c, d, (await lireReglages()).paiement)
		: suite(c, d, "Tout est déjà payé, merci !");
});

mesCreations.post(`${ADRESSE}/message`, async (c) => {
	const d = await lire(c);
	if (!d) {
		return c.notFound();
	}
	const dit = long((await c.req.parseBody()) as Formulaire, "message");
	if (!dit) {
		return suite(c, d, "Votre message était vide.");
	}
	await ecrire(d, moi(c), dit);
	return suite(c, d, "Message envoyé.", ["Message d'un client", dit]);
});

mesCreations.post(`${ADRESSE}/fichiers/:genre`, async (c) => {
	const d = await lire(c),
		t = d?.taches.find((x) => x.genre === c.req.param("genre"));
	if (!d || !t) {
		return c.notFound();
	}
	return suite(
		c,
		d,
		(await noterFichiers(d, t, "annonces", moi(c)))
			? "Merci ! Nous vérifions que tout est bien arrivé."
			: null,
		["Fichiers envoyés", "Le client dit les avoir envoyés sur WhatsApp."],
	);
});

mesCreations.post(`${ADRESSE}/versions/:id`, async (c) => {
	const d = await lire(c),
		v = d?.versions.find((x) => x.id === Number(c.req.param("id"))),
		t = d?.taches.find((x) => x.id === v?.tache_id);
	if (!d || !v || !t) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		quoi = OFFRES[t.genre].votre;
	// Une version remplacée ne reçoit plus d'avis.
	if (derniere(d, t)?.id !== v.id) {
		return suite(c, d, null);
	}
	if (texte(f, "action") === "accepter") {
		return suite(
			c,
			d,
			(await approuver(d, v, moi(c)))
				? v.finale
					? `${majuscule(quoi)} est terminée. Bonne fête !`
					: "Merci ! Nous préparons la version finale."
				: null,
			v.finale ? ["Création bien reçue", ""] : ["Aperçu validé", `V${v.numero}.`],
		);
	}
	const demande = long(f, "demande"),
		type = texte(f, "type");
	if (!demande || !Object.hasOwn(CORRECTIONS, type)) {
		message(c, "Dites-nous ce qui doit changer.", true);
		return c.redirect(`/mes-creations/${d.c.reference}#${t.genre}`, 303);
	}
	const comprise = await corriger(d, v, type as TypeCorrection, demande, moi(c));
	return suite(
		c,
		d,
		comprise === null
			? null
			: comprise
				? "Correction notée. Elle est comprise dans votre devis."
				: "Demande reçue. Nous l'étudions, et nous vous proposons un devis si besoin.",
		["Correction demandée", `V${v.numero} : ${demande}`],
	);
});

mesCreations.post(`${ADRESSE}/annuler`, async (c) => {
	const d = await lire(c);
	return d
		? suite(c, d, (await annulerCreation(d, moi(c))) ? "Votre demande est annulée." : null, [
				"Demande annulée",
				"",
			])
		: c.notFound();
});
