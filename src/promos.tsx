/** Codes promo : un client qui a pris un forfait partage le sien, et reçoit une part de ce que paient les autres. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { prevenirClient } from "./alertes.tsx";
import { noterCommande } from "./commandes.ts";
import { exigerCompte, TROP, tropDEnvois } from "./comptes.tsx";
import { PEUT_PARTAGER, fcfa, promoPossible } from "./forfaits.ts";
import type { Commande, Transaction } from "./forfaits.ts";
import { sansAccents } from "./modele.ts";
import { lireReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { texte } from "./saisie.ts";
import type { Formulaire } from "./saisie.ts";
import { PageMonCode, PagePromos } from "./vues/promos.tsx";
import type { LignePromo, Promo, Utilisation, Versement } from "./vues/promos.tsx";

const db = () => env.DB;

/** « awa 15 » et « AWA-15 » sont le même code. */
export const normaliser = (saisie: string) =>
	sansAccents(saisie)
		.replaceAll(/[^a-z0-9]/g, "")
		.toUpperCase();

const TOTAUX = `(SELECT COUNT(DISTINCT commande_id) FROM promo_gains WHERE promo_id = p.id) clients,
	(SELECT COALESCE(SUM(gain), 0) FROM promo_gains WHERE promo_id = p.id) gagne,
	(SELECT COALESCE(SUM(montant), 0) FROM promo_versements WHERE promo_id = p.id) verse`;

/** Crée le code d'un client, ou le change tant que personne ne s'en est servi. Rend ce qui ne va pas. */
async function enregistrer(utilisateur: number, saisie: string): Promise<string | null> {
	const code = normaliser(saisie);
	if (code.length < 4 || code.length > 16) {
		return "Entre 4 et 16 lettres ou chiffres.";
	}
	if (code.includes("CARTON")) {
		return "Ce code est réservé. Choisissez-en un à votre nom.";
	}
	try {
		const r = await db()
			.prepare(
				`INSERT INTO promos (utilisateur_id, code, cree_le) SELECT u.id, ?2, ?3 FROM utilisateurs u WHERE u.id = ?1 AND ${PEUT_PARTAGER}
				ON CONFLICT (utilisateur_id) DO UPDATE SET code = excluded.code
				WHERE NOT EXISTS (SELECT 1 FROM commandes WHERE promo_id = promos.id)
				AND NOT EXISTS (SELECT 1 FROM transactions WHERE promo_id = promos.id)`,
			)
			.bind(utilisateur, code, Date.now())
			.run();
		return r.meta.changes ? null : "Votre code a déjà servi : il ne peut plus changer.";
	} catch (error) {
		if (String(error).includes("promos.code")) {
			return "Ce code est déjà pris. Ajoutez un chiffre ou un mot.";
		}
		throw error;
	}
}

/**
 * Pose un code sur une commande qui n'a encore rien payé. Les taux viennent de la base, et le nouveau prix est recalculé
 * par bilan() à chaque lecture. Rend ce qui ne va pas.
 */
export async function appliquer(
	c: Commande,
	saisie: string,
	auteur: string,
): Promise<string | null> {
	const code = normaliser(saisie);
	if (!code) {
		return "Écrivez un code promo, ou laissez ce champ vide.";
	}
	if (!promoPossible(c)) {
		return "Un code promo se saisit avant le premier paiement.";
	}
	const [p, r] = await Promise.all([
		db()
			.prepare(
				`SELECT p.id, u.id = ?2 OR (u.telephone <> '' AND u.telephone = (SELECT telephone FROM utilisateurs WHERE id = ?2)) sien
				FROM promos p JOIN utilisateurs u ON u.id = p.utilisateur_id
				WHERE code = ?1 AND actif AND desactive_le IS NULL AND ${PEUT_PARTAGER}`,
			)
			.bind(code, c.utilisateur_id)
			.first<{ id: number; sien: number }>(),
		lireReglages(),
	]);
	if (!p) {
		return "Ce code promo n'existe pas, ou n'est plus valable. Vérifiez-le avec la personne qui vous l'a donné.";
	}
	if (p.sien) {
		return "Ce code est le vôtre : il sert à vos proches, pas à vos propres cartons.";
	}
	const [fait] = await db().batch([
		db()
			.prepare(
				`UPDATE commandes SET promo_id = ?, promo_code = ?, promo_reduction = ?, promo_commission = ?, modifie_le = ?
				WHERE id = ? AND paye = 0 AND prix = 0`,
			)
			.bind(p.id, code, r.promo_reduction, r.promo_commission, Date.now(), c.id),
		noterCommande(c.id, auteur, "Code promo", `${code}, −${r.promo_reduction} %`),
	]);
	return fait.meta.changes ? null : "Votre commande a changé entre-temps.";
}
export const retirer = (c: Commande, auteur: string) =>
	db().batch([
		db()
			.prepare(
				`UPDATE commandes SET promo_id = NULL, promo_code = '', promo_reduction = 0, promo_commission = 0, modifie_le = ?
				WHERE id = ? AND paye = 0 AND prix = 0`,
			)
			.bind(Date.now(), c.id),
		noterCommande(c.id, auteur, "Code promo retiré", c.promo_code),
	]);

/** Un paiement fait avec un code vient d'être reçu : son propriétaire l'apprend. */
export async function annoncerGain(t: Transaction, origine: string): Promise<void> {
	const g = await db()
		.prepare(
			`SELECT utilisateur_id, code, gain FROM promo_gains g JOIN promos p ON p.id = promo_id
			WHERE transaction_id = ? AND gain > 0`,
		)
		.bind(t.id)
		.first<{ utilisateur_id: number; code: string; gain: number }>();
	if (g) {
		await prevenirClient(
			g.utilisateur_id,
			{
				titre: `Votre code ${g.code} a servi`,
				texte: `Vous gagnez ${fcfa(g.gain)}.`,
				url: "/code-promo",
				sujet: `promo${t.id}`,
			},
			`Vous gagnez ${fcfa(g.gain)} avec votre code promo`,
			origine,
		);
	}
}

// ---------- L'espace du client ----------

type C = Context<Env>;
export const promos = new Hono<Env>();
promos.use(exigerCompte);

async function monCode(c: C, faute?: { saisi: string; erreur: string }) {
	const { id } = c.var.utilisateur!,
		LE_MIEN = "promo_id = (SELECT id FROM promos WHERE utilisateur_id = ?)";
	const [droit, p, u, v] = await db().batch([
			db().prepare(`SELECT ${PEUT_PARTAGER} oui FROM utilisateurs u WHERE id = ?`).bind(id),
			db().prepare(`SELECT p.*, ${TOTAUX} FROM promos p WHERE utilisateur_id = ?`).bind(id),
			db()
				.prepare(
					`SELECT le, gain, forfait_nom forfait FROM promo_gains JOIN commandes c ON c.id = commande_id WHERE promo_gains.${LE_MIEN}
					ORDER BY transaction_id DESC LIMIT 50`,
				)
				.bind(id),
			db()
				.prepare(
					`SELECT le, montant FROM promo_versements WHERE ${LE_MIEN} ORDER BY id DESC LIMIT 50`,
				)
				.bind(id),
		]),
		r = await lireReglages();
	return afficher(
		c,
		<PageMonCode
			droit={!!(droit.results[0] as { oui: number }).oui}
			promo={(p.results[0] as Promo | undefined) ?? null}
			utilisations={u.results as Array<Utilisation>}
			versements={v.results as Array<Versement>}
			r={r}
			origine={new URL(c.req.url).origin}
			{...(faute ? { faute } : {})}
		/>,
		faute ? 422 : 200,
	);
}
promos.get("/", (c) => monCode(c));
promos.post("/", async (c) => {
	const saisi = texte((await c.req.parseBody()) as Formulaire, "code"),
		erreur = (await tropDEnvois(c)) ? TROP : await enregistrer(c.var.utilisateur!.id, saisi);
	if (erreur) {
		return monCode(c, { saisi, erreur });
	}
	message(c, `Votre code ${normaliser(saisi)} est prêt. Partagez-le !`);
	return c.redirect("/code-promo", 303);
});

// ---------- Administration ----------

/** Protégé par admin.tsx, qui le monte. */
export const adminPromos = new Hono<Env>();
const PAR_PAGE = 50;
adminPromos.get("/", async (c) => {
	const page = Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1),
		[l, t] = await db().batch([
			db()
				.prepare(
					`SELECT p.*, ${TOTAUX}, prenom, telephone, COUNT(*) OVER () trouves FROM promos p JOIN utilisateurs u ON u.id = utilisateur_id
					ORDER BY gagne - verse DESC, p.id DESC LIMIT ${PAR_PAGE} OFFSET ?`,
				)
				.bind((page - 1) * PAR_PAGE),
			db().prepare(
				`SELECT (SELECT COALESCE(SUM(gain), 0) FROM promo_gains) gagne, (SELECT COALESCE(SUM(montant), 0) FROM promo_versements) verse,
				(SELECT COALESCE(SUM(regle), 0) FROM promo_gains) regle`,
			),
		]),
		lignes = l.results as Array<LignePromo & { trouves: number }>,
		trouves = lignes[0]?.trouves ?? 0;
	return afficher(
		c,
		<PagePromos
			lignes={lignes}
			trouves={trouves}
			page={page}
			pages={Math.max(1, Math.ceil(trouves / PAR_PAGE))}
			total={t.results[0] as { gagne: number; verse: number; regle: number }}
			r={await lireReglages()}
		/>,
	);
});
/** L'argent est parti hors du site : on le note, jamais plus que ce qui est dû. */
adminPromos.post("/:id{[0-9]+}/versement", async (c) => {
	const id = Number(c.req.param("id")),
		montant = Number(texte((await c.req.parseBody()) as Formulaire, "montant")),
		r =
			Number.isInteger(montant) && montant > 0
				? await db()
						.prepare(
							`INSERT INTO promo_versements (promo_id, montant, auteur, le) SELECT id, ?2, ?3, ?4 FROM promos WHERE id = ?1 AND ?2 <=
							(SELECT COALESCE(SUM(gain), 0) FROM promo_gains WHERE promo_id = ?1) - (SELECT COALESCE(SUM(montant), 0) FROM promo_versements WHERE promo_id = ?1)
							RETURNING (SELECT utilisateur_id FROM promos WHERE id = promo_id) client, id`,
						)
						.bind(id, montant, c.var.utilisateur!.prenom, Date.now())
						.first<{ client: number; id: number }>()
				: null;
	message(
		c,
		r ? `Versement de ${fcfa(montant)} noté.` : "Ce montant dépasse ce qui est dû à ce client.",
		!r,
	);
	if (r) {
		c.executionCtx.waitUntil(
			prevenirClient(
				r.client,
				{
					titre: "Vos gains sont versés",
					texte: `${fcfa(montant)} vous ont été envoyés pour votre code promo.`,
					url: "/code-promo",
					sujet: `versement${r.id}`,
				},
				`${fcfa(montant)} versés pour votre code promo`,
				new URL(c.req.url).origin,
			),
		);
	}
	return c.redirect("/admin/promos", 303);
});
adminPromos.post("/:id{[0-9]+}/actif", async (c) => {
	const oui = texte((await c.req.parseBody()) as Formulaire, "actif") === "oui",
		code = await db()
			.prepare("UPDATE promos SET actif = ? WHERE id = ? RETURNING code")
			.bind(oui ? 1 : 0, Number(c.req.param("id")))
			.first<string>("code");
	if (!code) {
		return c.notFound();
	}
	message(c, oui ? `Code ${code} réactivé.` : `Code ${code} suspendu : il n'est plus accepté.`);
	return c.redirect("/admin/promos", 303);
});
