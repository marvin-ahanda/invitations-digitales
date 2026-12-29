/** Prévenir à chaque réponse d'invité : la page « Notifications », l'envoi sur le téléphone et par e-mail. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { cles, JE_GERE } from "./acces.ts";
import { empreinteSession, exigerAcces, tropDEnvois } from "./comptes.tsx";
import { envoiActif, envoyerCourriel } from "./courriel.ts";
import type { Evenement, Invite } from "./modele.ts";
import { clePublique, lireAbonnement, pousser } from "./push.ts";
import type { Abonnement, Avis } from "./push.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { PageAlertes } from "./vues/alertes.tsx";
import type { LigneAlerte } from "./vues/alertes.tsx";

/** Au-delà, le calcul permis pour une réponse d'invité ne suffirait plus. */
const MAX_APPAREILS = 12;
/**
 * E-mails de réponses d'invités en 24 heures, tout le site compris. L'offre gratuite en permet 100 par jour : le reste
 * est gardé pour les mots de passe oubliés et les messages aux clients.
 */
const COURRIELS_REPONSES = 50;

/** « Awa Ndiaye viendra, 2 personnes » */
export const phraseReponse = (nom: string, reponse: string, presents: number) =>
	reponse === "oui"
		? `${nom} viendra${presents > 1 ? `, ${presents} personnes` : ""}`
		: `${nom} ne viendra pas`;

type Reponse = Pick<Invite, "reponse" | "presents" | "message">;
/** À appeler quand un invité a répondu. Une réponse identique à la précédente ne dérange personne. */
export async function alerter(
	e: Evenement & { utilisateur_id: number },
	avant: Pick<Invite, "id" | "nom"> & Reponse,
	r: Reponse,
	origine: string,
): Promise<void> {
	if (avant.reponse === r.reponse && avant.presents === r.presents && avant.message === r.message) {
		return;
	}
	const le = Date.now();
	const [, appareils, compte] = await env.DB.batch([
		env.DB.prepare(
			"INSERT INTO alertes (evenement_id, invite_id, reponse, presents, message, change, le) VALUES (?, ?, ?, ?, ?, ?, ?)",
		).bind(
			e.id,
			avant.id,
			r.reponse,
			r.presents,
			r.message,
			avant.reponse === "attente" ? 0 : 1,
			le,
		),
		env.DB.prepare(
			`SELECT endpoint, p256dh, auth FROM abonnements
			WHERE session IN (SELECT empreinte FROM sessions WHERE utilisateur_id = ?1 AND expire_le > ?3)
			OR appareil IN (SELECT empreinte FROM appareils JOIN auxiliaires x ON x.id = auxiliaire_id WHERE evenement_id = ?2 AND expire_le > ?3)
			ORDER BY cree_le DESC LIMIT ${MAX_APPAREILS}`,
		).bind(e.utilisateur_id, e.id, le),
		env.DB.prepare(
			`SELECT email FROM utilisateurs WHERE id = ? AND alertes_courriel = 1
			AND COALESCE((SELECT le FROM alertes ORDER BY id DESC LIMIT 1 OFFSET ${COURRIELS_REPONSES}), 0) < ?`,
		).bind(e.utilisateur_id, le - 86_400_000),
	]);
	const phrase = phraseReponse(avant.nom, r.reponse, r.presents),
		mot = r.message ? `« ${r.message} »` : "",
		email = (compte.results[0] as { email: string } | undefined)?.email;
	await Promise.all([
		pousser(
			appareils.results as unknown as Array<Abonnement>,
			{
				titre: phrase,
				texte: [e.titre, mot.slice(0, 200)].filter(Boolean).join("\n"),
				url: "/notifications",
				sujet: `r${avant.id}`,
			},
			origine,
		),
		email &&
			envoyerCourriel(
				email,
				`${phrase} : ${e.titre}`,
				[phrase + ".", mot, `Toutes les réponses : ${origine}/evenements/${e.code}`]
					.filter(Boolean)
					.join("\n\n"),
			),
	]);
}

/** Prévient le propriétaire du site : sur ses appareils, et par e-mail s'il l'a demandé. */
export async function prevenirProprietaire(avis: Avis, origine: string): Promise<void> {
	const [appareils, comptes] = await env.DB.batch([
		env.DB.prepare(
			`SELECT endpoint, p256dh, auth FROM abonnements WHERE session IN (SELECT empreinte FROM sessions
			WHERE utilisateur_id IN (SELECT id FROM utilisateurs WHERE admin = 1) AND expire_le > ?)
			ORDER BY cree_le DESC LIMIT ${MAX_APPAREILS}`,
		).bind(Date.now()),
		env.DB.prepare("SELECT email FROM utilisateurs WHERE admin = 1 AND alertes_courriel = 1"),
	]);
	await Promise.all([
		pousser(appareils.results as unknown as Array<Abonnement>, avis, origine),
		...(comptes.results as Array<{ email: string }>).map(({ email }) =>
			envoyerCourriel(email, avis.titre, `${avis.texte}\n\n${origine}${avis.url}`),
		),
	]);
}

/** Prévient un client : sur les appareils où il l'a permis, et par e-mail s'il ne l'a pas coupé. */
export async function prevenirClient(
	id: number | null,
	avis: Avis,
	sujet: string,
	origine: string,
	parCourriel = true,
): Promise<void> {
	const [appareils, compte] = await env.DB.batch([
		env.DB.prepare(
			`SELECT endpoint, p256dh, auth FROM abonnements WHERE session IN
			(SELECT empreinte FROM sessions WHERE utilisateur_id = ? AND expire_le > ?) ORDER BY cree_le DESC LIMIT ${MAX_APPAREILS}`,
		).bind(id, Date.now()),
		env.DB.prepare("SELECT email FROM utilisateurs WHERE id = ? AND alertes_courriel = 1").bind(id),
	]);
	const email = parCourriel && (compte.results[0] as { email: string } | undefined)?.email;
	await Promise.all([
		pousser(appareils.results as unknown as Array<Abonnement>, avis, origine),
		email &&
			envoyerCourriel(email, sujet, `${avis.titre}\n\n${avis.texte}\n\n${origine}${avis.url}`),
	]);
}

type C = Context<Env>;
export const alertes = new Hono<Env>();
alertes.use(exigerAcces);

alertes.get("/", async (c) => {
	const p = cles(c),
		nouvelle = "a.le > COALESCE(x.alertes_vues, evenements.alertes_vues)",
		ici =
			"LEFT JOIN auxiliaires x ON utilisateur_id <> ?2 AND x.evenement_id = evenements.id AND x.id IN (SELECT auxiliaire_id FROM appareils WHERE empreinte = ?3 AND expire_le > ?4)";
	const [liste, moi] = await env.DB.batch([
		env.DB.prepare(
			`SELECT a.*, i.nom, titre, code, ${nouvelle} nouvelle FROM evenements JOIN alertes a ON a.evenement_id = evenements.id
			JOIN invites i ON i.id = invite_id ${ici} WHERE ?1 = ?1 AND ${JE_GERE} ORDER BY a.le DESC LIMIT 60`,
		).bind(...p),
		env.DB.prepare("SELECT alertes_courriel FROM utilisateurs WHERE id = ?").bind(p[1]),
		// Les avoir sous les yeux, c'est les avoir lues.
		env.DB.prepare("UPDATE evenements SET alertes_vues = ? WHERE utilisateur_id = ?").bind(
			p[3],
			p[1],
		),
		env.DB.prepare(
			"UPDATE auxiliaires SET alertes_vues = ? WHERE id IN (SELECT auxiliaire_id FROM appareils WHERE empreinte = ? AND expire_le > ?)",
		).bind(p[3], p[2], p[3]),
	]);
	const u = moi.results[0] as { alertes_courriel: number } | undefined;
	return afficher(
		c,
		<PageAlertes
			lignes={liste.results as unknown as Array<LigneAlerte>}
			courriel={u && envoiActif() ? !!u.alertes_courriel : null}
		/>,
	);
});

/** Demandée au moment d'activer. */
alertes.get("/cle", async (c) => c.text(await clePublique()));

const champs = async (c: C) => {
	const f = (await c.req.parseBody()) as Formulaire;
	return {
		endpoint: texte(f, "endpoint"),
		p256dh: texte(f, "p256dh"),
		auth: texte(f, "auth"),
	};
};
/** Cet appareil recevra les notifications. Redit à chaque connexion : la session a changé. */
alertes.post("/activer", async (c) => {
	const a = lireAbonnement(await champs(c));
	if (!a || (await tropDEnvois(c))) {
		return c.text("Appareil refusé.", 422);
	}
	await env.DB.batch([
		env.DB.prepare(
			"DELETE FROM abonnements WHERE session IS NULL AND (appareil IS NULL OR appareil NOT IN (SELECT empreinte FROM appareils))",
		),
		env.DB.prepare("INSERT OR REPLACE INTO abonnements VALUES (?, ?, ?, ?, ?, ?)").bind(
			a.endpoint,
			a.p256dh,
			a.auth,
			c.var.utilisateur ? await empreinteSession(c) : null,
			c.var.appareil,
			Date.now(),
		),
	]);
	return c.body(null, 204);
});
alertes.post("/couper", async (c) => {
	await env.DB.prepare("DELETE FROM abonnements WHERE endpoint = ?")
		.bind((await champs(c)).endpoint)
		.run();
	return c.body(null, 204);
});
/** Une notification d'essai, sur cet appareil seulement. */
alertes.post("/essai", async (c) => {
	const { endpoint } = await champs(c);
	if (await tropDEnvois(c)) {
		return c.text("Patientez une minute.", 429);
	}
	const a = await env.DB.prepare(
		"SELECT endpoint, p256dh, auth FROM abonnements WHERE endpoint = ? AND (session = ? OR appareil = ?)",
	)
		.bind(endpoint, c.var.utilisateur ? await empreinteSession(c) : null, c.var.appareil)
		.first<Abonnement>();
	const recu =
		a &&
		(await pousser(
			[a],
			{
				titre: "Les notifications marchent",
				texte: "Vous serez prévenu à chaque réponse d'invité.",
				url: "/notifications",
				sujet: "essai",
			},
			new URL(c.req.url).origin,
		));
	return recu ? c.body(null, 204) : c.text("La notification n'est pas partie.", 502);
});
alertes.post("/courriel", async (c) => {
	const oui = texte((await c.req.parseBody()) as Formulaire, "oui") === "1";
	await env.DB.prepare("UPDATE utilisateurs SET alertes_courriel = ? WHERE id = ?")
		.bind(oui ? 1 : 0, c.var.utilisateur?.id ?? 0)
		.run();
	message(c, oui ? "Vous recevrez aussi un e-mail." : "Vous ne recevrez plus d'e-mail.");
	return c.redirect("/notifications", 303);
});
