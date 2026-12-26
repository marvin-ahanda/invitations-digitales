/** Administration : commandes, paiements hors ligne, montage des photos et grille tarifaire. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import {
	changerNombre,
	changerProduction,
	echouer,
	encaisser,
	encaisserPrevu,
	lireDossier,
	noterCommande,
	offrir,
	proposerDevis,
	rembourserPartie,
} from "./commandes.ts";
import type { Dossier } from "./commandes.ts";
import {
	bilan,
	ecrireForfait,
	ETAPES_MANUELLES,
	fcfa,
	forfaits,
	GRATUIT,
	lireNombre,
	PRODUCTION,
	requeteForfaits,
	TOUS_DROITS,
} from "./forfaits.ts";
import type { Forfait, Transaction } from "./forfaits.ts";
import { GENRES, TOUS_GENRES } from "./extras.ts";
import type { Ventes } from "./extras.ts";
import { sansAccents } from "./modele.ts";
import { ecrireReglages, lireReglages } from "./reglages.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { controlerTous, enLigne } from "./saspay.ts";
import { liste as listeDe, texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { FicheCommande, FILTRES_COMMANDES, ListeCommandes, PageGrille } from "./vues/commandes.tsx";
import type { LigneCommande } from "./vues/commandes.tsx";

type C = Context<Env>;
/** Protégé par admin.tsx, qui le monte. */
export const adminCommandes = new Hono<Env>();

const PAR_PAGE = 50;
const CONDITIONS: Record<string, string> = {
	a_confirmer:
		"EXISTS (SELECT 1 FROM transactions WHERE commande_id = c.id AND statut = 'pending')",
	solde: "c.prix > c.paye + c.rembourse",
	montage: "c.production NOT IN ('received', 'published', 'completed')",
	devis:
		"c.devis IS NULL AND c.nombre_invites > c.capacite AND c.nombre_invites > (SELECT MAX(max_invites) FROM forfaits WHERE actif)",
};
/** Une seule recherche pour l'écran et pour les assistants. */
export async function chercherCommandes(r: { q?: string; filtre?: string; page?: number }) {
	const saisi = (r.q ?? "").trim(),
		// Le message WhatsApp d'un client peut être collé en entier : son numéro de commande suffit.
		n = /CT-0*(\d+)/i.exec(saisi)?.[1],
		q = saisi.slice(0, 60),
		filtre = Object.hasOwn(FILTRES_COMMANDES, r.filtre ?? "") ? (r.filtre ?? "") : "",
		page = Math.max(1, Math.trunc(r.page ?? 1) || 1);
	const { results } = await env.DB.prepare(
		`SELECT l.*, (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = l.evenement_id) inscrits,
			(SELECT COUNT(*) FROM transactions WHERE commande_id = l.id AND statut = 'pending') attente
		FROM (SELECT c.*, COALESCE(e.titre, c.titre) nom, e.code, prenom, COUNT(*) OVER () trouves
			FROM commandes c LEFT JOIN evenements e ON e.id = evenement_id LEFT JOIN utilisateurs u ON u.id = c.utilisateur_id
			WHERE ${n ? "c.id = ?1" : "instr(COALESCE(e.cherche, lower(c.titre)) || ' ' || COALESCE(e.code, '') || ' ' || COALESCE(u.cherche, ''), ?1)"}
			AND ${CONDITIONS[filtre] ?? "1"} ORDER BY instr(c.contenu, '"priorite"') AND ${filtre === "montage" ? "1" : "0"} DESC, c.id DESC
			LIMIT ${PAR_PAGE} OFFSET ?2) l`,
	)
		.bind(n ? Number(n) : sansAccents(q), (page - 1) * PAR_PAGE)
		.all<LigneCommande & { trouves: number }>();
	const trouves = results[0]?.trouves ?? 0;
	return {
		lignes: results,
		trouves,
		page,
		pages: Math.max(1, Math.ceil(trouves / PAR_PAGE)),
		q,
		filtre,
	};
}
adminCommandes.get("/commandes", async (c) =>
	afficher(
		c,
		<ListeCommandes
			{...await chercherCommandes({
				q: c.req.query("q"),
				filtre: c.req.query("filtre"),
				page: Number(c.req.query("page")),
			})}
		/>,
	),
);

const qui = (c: C) => c.var.utilisateur!.prenom;
async function dossier(c: C): Promise<Dossier | null> {
	const d = await lireDossier(Number(c.req.param("id")), "id");
	return d.commande ? d : null;
}
const retour = (c: C, d: Dossier, texteMessage: string, erreur = false) => {
	message(c, texteMessage, erreur);
	return c.redirect(`/admin/commandes/${d.commande.id}`, 303);
};

adminCommandes.get("/commandes/:id{[0-9]+}", async (c) => {
	const d = await dossier(c);
	if (!d) {
		return c.notFound();
	}
	const [u, e] = await env.DB.batch([
		env.DB.prepare("SELECT id, prenom, email FROM utilisateurs WHERE id = ?").bind(
			d.commande.utilisateur_id,
		),
		env.DB.prepare("SELECT code, titre FROM evenements WHERE id = ?").bind(d.commande.evenement_id),
	]);
	return afficher(
		c,
		<FicheCommande
			d={d}
			client={(u.results[0] ?? null) as never}
			evenement={(e.results[0] ?? null) as never}
		/>,
	);
});

adminCommandes.post("/commandes/:id{[0-9]+}/nombre", async (c) => {
	const d = await dossier(c);
	if (!d?.commande.evenement_id) {
		return c.notFound();
	}
	const n = lireNombre(texte((await c.req.parseBody()) as Formulaire, "nombre"));
	if (!n) {
		return retour(c, d, "Indiquez un nombre d'invités valable.", true);
	}
	const garde = await changerNombre(d.commande, n, d.inscrits, qui(c)),
		b = bilan({ ...d.commande, nombre_invites: garde }, d.grille, d.r.acompte);
	return retour(
		c,
		d,
		b.cible
			? `${garde} invités : forfait ${b.cible.nom} à proposer au client.`
			: b.surDevis
				? `${garde} invités : un devis est à faire.`
				: `${garde} invités : le forfait actuel suffit.`,
	);
});

adminCommandes.post("/commandes/:id{[0-9]+}/production", async (c) => {
	const d = await dossier(c),
		f = (await c.req.parseBody()) as Formulaire,
		etat = texte(f, "production"),
		note = texte(f, "note").slice(0, 1000);
	if (!d?.commande.evenement_id) {
		return c.notFound();
	}
	const studio = /^\/admin\/studio\/[a-z0-9]{10}$/.exec(texte(f, "suite"))?.[0],
		finir = (phrase: string) => {
			message(c, phrase);
			return c.redirect(studio ?? `/admin/commandes/${d.commande.id}`, 303);
		};
	if (etat === d.commande.production) {
		if (note) {
			await noterCommande(d.commande.id, qui(c), "Note", PRODUCTION[etat], note).run();
		}
		return finir(note ? "Note enregistrée." : "L'étape n'a pas changé.");
	}
	// Les autres étapes suivent les versions : envoi au client, réponse, publication.
	const choisie = ETAPES_MANUELLES.find((x) => x === etat);
	if (!choisie) {
		return c.notFound();
	}
	await env.DB.batch(changerProduction(d.commande.id, choisie, qui(c), { note }));
	return finir(`${PRODUCTION[choisie]}.`);
});

const transactionDe = (d: Dossier, f: Formulaire) =>
	d.transactions.find((t) => String(t.id) === texte(f, "transaction"));
adminCommandes.post("/commandes/:id{[0-9]+}/paiement", async (c) => {
	const d = await dossier(c),
		f = (await c.req.parseBody()) as Formulaire,
		t: Transaction | undefined = d ? transactionDe(d, f) : undefined,
		suite = texte(f, "suite");
	if (!d || !t) {
		return c.notFound();
	}
	if (t.prestataire === "saspay") {
		if (!enLigne() || !t.session) {
			return retour(c, d, "Ce paiement ne peut pas être vérifié.", true);
		}
		const [etat] = await controlerTous([t]);
		const DITS: Record<string, string> = {
			paid: "SasPay confirme le paiement.",
			failed: "SasPay indique que ce paiement n'a pas abouti.",
			pending: "SasPay attend encore ce paiement.",
		};
		return retour(c, d, DITS[etat] ?? "SasPay ne répond pas. Réessayez plus tard.", !DITS[etat]);
	}
	if (suite === "recu") {
		const fait = await encaisser(t, "", qui(c));
		return retour(
			c,
			d,
			fait
				? `Paiement noté. ${t.extras ? "La création peut commencer." : "Le forfait est actif."}`
				: "Paiement déjà noté.",
		);
	}
	await echouer(t, qui(c), "non reçu");
	return retour(c, d, "Paiement noté comme non reçu.");
});
adminCommandes.post("/commandes/:id{[0-9]+}/encaisser", async (c) => {
	const d = await dossier(c);
	if (!d?.commande.evenement_id) {
		return c.notFound();
	}
	const montant = await encaisserPrevu(
		d,
		texte((await c.req.parseBody()) as Formulaire, "nature"),
		qui(c),
	);
	return montant
		? retour(c, d, `${fcfa(montant)} notés.`)
		: retour(c, d, "Ce paiement n'est plus attendu.", true);
});
adminCommandes.post("/commandes/:id{[0-9]+}/remboursement", async (c) => {
	const d = await dossier(c),
		f = (await c.req.parseBody()) as Formulaire,
		t = d ? transactionDe(d, f) : undefined,
		montant = Number(texte(f, "montant"));
	if (!d || !t) {
		return c.notFound();
	}
	const refus = await rembourserPartie(d, t, montant, qui(c));
	return retour(c, d, refus ?? "Remboursement noté.", !!refus);
});

adminCommandes.post("/commandes/:id{[0-9]+}/devis", async (c) => {
	const d = await dossier(c),
		f = (await c.req.parseBody()) as Formulaire,
		capacite = lireNombre(texte(f, "capacite")),
		prix = Number(texte(f, "prix"));
	if (!d?.commande.evenement_id) {
		return c.notFound();
	}
	if (!(await proposerDevis(d, capacite ?? 0, prix, qui(c)))) {
		return retour(c, d, "Indiquez plus d'invités que le forfait actuel, et un prix.", true);
	}
	return retour(c, d, "Devis proposé. Le client le voit sur sa page « Forfait et paiement ».");
});
adminCommandes.post("/commandes/:id{[0-9]+}/offrir", async (c) => {
	const d = await dossier(c),
		choix = texte((await c.req.parseBody()) as Formulaire, "forfait"),
		f = d?.grille.find((x) => String(x.id) === choix && x.capacite > d.commande.capacite);
	if (!d?.commande.evenement_id || !f) {
		return c.notFound();
	}
	await offrir(d.commande, f, qui(c));
	return retour(c, d, `Forfait ${f.nom} offert.`);
});

// ---------- Grille ----------

const lireTout = async () => forfaits(await requeteForfaits().all());
const montrerTarifs = async (c: C, faute?: { f: Forfait; erreurs: Erreurs }) => {
	const [grille, { ventes }] = await Promise.all([lireTout(), lireReglages()]);
	return afficher(
		c,
		<PageGrille grille={grille} ventes={ventes} {...(faute ? { faute } : {})} />,
		faute ? 422 : 200,
	);
};
adminCommandes.get("/tarifs", (c) => montrerTarifs(c));
/** Musique et vidéo, vendues à part. Un prix vide se fixe à chaque commande. */
adminCommandes.post("/tarifs/ventes", async (c) => {
	const f = (await c.req.parseBody()) as Formulaire,
		ventes = Object.fromEntries(
			TOUS_GENRES.map((g) => {
				const lu = texte(f, `${g}_texte`);
				return [
					g,
					{
						prix: texte(f, `${g}_prix`) === "" ? null : Number(texte(f, `${g}_prix`)),
						actif: !!texte(f, `${g}_actif`),
						texte: lu === GENRES[g].texte ? "" : lu,
					},
				];
			}),
		) as Ventes,
		erreurs = await ecrireReglages({ ...(await lireReglages()), ventes });
	if (Object.keys(erreurs).length) {
		return afficher(
			c,
			<PageGrille grille={await lireTout()} ventes={ventes} erreurs={erreurs} />,
			422,
		);
	}
	message(c, "Prix enregistrés. Vos clients les voient déjà.");
	return c.redirect("/admin/tarifs", 303);
});
adminCommandes.post("/tarifs/:id{[0-9]+}", async (c) => {
	const grille = await lireTout(),
		ancien = grille.find((x) => x.id === Number(c.req.param("id")));
	if (!ancien) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		gratuit = ancien.code === GRATUIT,
		entier = (nom: string, max: number) =>
			Math.min(max, Math.max(0, Math.trunc(Number(texte(f, nom))) || 0)),
		coches = new Set(listeDe(f, "droits[]")),
		neuf: Forfait = {
			...ancien,
			nom: texte(f, "nom"),
			min: Number(texte(f, "min")),
			capacite: Number(texte(f, "max")),
			prix: gratuit ? 0 : Number(texte(f, "prix")),
			actif: !!texte(f, "actif"),
			contenu: {
				accroche: texte(f, "accroche"),
				points: texte(f, "points")
					.split("\n")
					.map((x) => x.trim())
					.filter(Boolean),
				droits: TOUS_DROITS.filter((x) => coches.has(x)),
				photos: entier("photos", 4),
				corrections: entier("corrections", 20),
			},
		},
		erreurs = await ecrireForfait(grille, neuf);
	if (Object.keys(erreurs).length) {
		return montrerTarifs(c, { f: neuf, erreurs });
	}
	message(c, `Forfait ${neuf.nom} enregistré.`);
	return c.redirect("/admin/tarifs", 303);
});
