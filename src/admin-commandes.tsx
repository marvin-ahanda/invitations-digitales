/** Administration : commandes, paiements hors ligne, montage des photos et grille tarifaire. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import {
	changerNombre,
	changerProduction,
	echouer,
	encaisser,
	lireDossier,
	noterCommande,
	offrir,
	ouvrirTransaction,
	rembourser,
} from "./commandes.ts";
import type { Dossier } from "./commandes.ts";
import {
	bilan,
	ETAPES_MANUELLES,
	fcfa,
	forfaits,
	lireNombre,
	PRODUCTION,
	requeteForfaits,
	TOUS_DROITS,
} from "./forfaits.ts";
import type { Forfait, Offre, Transaction } from "./forfaits.ts";
import { sansAccents } from "./modele.ts";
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
adminCommandes.get("/commandes", async (c) => {
	const saisi = (c.req.query("q") ?? "").trim(),
		// Le message WhatsApp d'un client peut être collé en entier : son numéro de commande suffit.
		n = /CT-0*(\d+)/i.exec(saisi)?.[1],
		q = saisi.slice(0, 60),
		filtre = Object.hasOwn(FILTRES_COMMANDES, c.req.query("filtre") ?? "")
			? (c.req.query("filtre") ?? "")
			: "",
		page = Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1);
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
	return afficher(
		c,
		<ListeCommandes
			lignes={results}
			trouves={trouves}
			page={page}
			pages={Math.max(1, Math.ceil(trouves / PAR_PAGE))}
			q={q}
			filtre={filtre}
		/>,
	);
});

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
		return retour(c, d, fait ? "Paiement noté. Le forfait est actif." : "Paiement déjà noté.");
	}
	await echouer(t, qui(c), "non reçu");
	return retour(c, d, "Paiement noté comme non reçu.");
});
adminCommandes.post("/commandes/:id{[0-9]+}/encaisser", async (c) => {
	const d = await dossier(c);
	if (!d?.commande.evenement_id) {
		return c.notFound();
	}
	const nature = texte((await c.req.parseBody()) as Formulaire, "nature"),
		b = bilan(d.commande, d.grille, d.r.acompte),
		choix = b.choix.find((x) => x.nature === nature);
	if (!choix?.montant) {
		return retour(c, d, "Ce paiement n'est plus attendu.", true);
	}
	const offre = nature === "solde" ? null : b.cible,
		attendue = d.transactions.find(
			(t) =>
				t.statut === "pending" &&
				t.prestataire === "manuel" &&
				t.nature === nature &&
				t.montant === choix.montant,
		);
	await encaisser(
		attendue ?? (await ouvrirTransaction(d.commande, choix.nature, choix.montant, offre, "manuel")),
		"",
		qui(c),
	);
	return retour(c, d, `${fcfa(choix.montant)} notés.`);
});
adminCommandes.post("/commandes/:id{[0-9]+}/remboursement", async (c) => {
	const d = await dossier(c),
		f = (await c.req.parseBody()) as Formulaire,
		t = d ? transactionDe(d, f) : undefined,
		montant = Number(texte(f, "montant"));
	if (!d || !t) {
		return c.notFound();
	}
	if (!Number.isInteger(montant) || montant < 1 || montant > t.montant - t.rembourse) {
		return retour(c, d, "Ce montant dépasse ce qui a été payé.", true);
	}
	const gratuit = forfaits(await requeteForfaits().all()).find((x) => x.code === "decouverte");
	const fait = await rembourser(d.commande, t, montant, gratuit, qui(c));
	return retour(c, d, fait ? "Remboursement noté." : "Ce paiement a changé entre-temps.", !fait);
});

adminCommandes.post("/commandes/:id{[0-9]+}/devis", async (c) => {
	const d = await dossier(c),
		f = (await c.req.parseBody()) as Formulaire,
		capacite = lireNombre(texte(f, "capacite")),
		prix = Number(texte(f, "prix"));
	if (!d?.commande.evenement_id) {
		return c.notFound();
	}
	if (!capacite || capacite <= d.commande.capacite || !Number.isInteger(prix) || prix < 1) {
		return retour(c, d, "Indiquez plus d'invités que le forfait actuel, et un prix.", true);
	}
	const grand = d.grille.at(-1)!;
	const devis: Offre = {
		id: null,
		code: "sur_mesure",
		nom: "Sur mesure",
		capacite,
		prix,
		contenu: grand.contenu,
	};
	await env.DB.batch([
		env.DB.prepare(
			"UPDATE commandes SET devis = ?, nombre_invites = MAX(nombre_invites, capacite + 1), modifie_le = ? WHERE id = ?",
		).bind(JSON.stringify(devis), Date.now(), d.commande.id),
		noterCommande(d.commande.id, qui(c), "Devis proposé", `${capacite} invités, ${fcfa(prix)}`),
	]);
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
adminCommandes.get("/tarifs", async (c) => afficher(c, <PageGrille grille={await lireTout()} />));
adminCommandes.post("/tarifs/:id{[0-9]+}", async (c) => {
	const grille = await lireTout(),
		ancien = grille.find((x) => x.id === Number(c.req.param("id")));
	if (!ancien) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		gratuit = ancien.code === "decouverte",
		entier = (nom: string, max: number) =>
			Math.min(max, Math.max(0, Math.trunc(Number(texte(f, nom))) || 0)),
		coches = new Set(listeDe(f, "droits[]")),
		neuf: Forfait = {
			...ancien,
			nom: texte(f, "nom"),
			min: Number(texte(f, "min")),
			capacite: Number(texte(f, "max")),
			prix: gratuit ? 0 : Number(texte(f, "prix")),
			actif: gratuit || !!texte(f, "actif"),
			contenu: {
				points: texte(f, "points")
					.split("\n")
					.map((x) => x.trim())
					.filter(Boolean),
				droits: TOUS_DROITS.filter((x) => coches.has(x)),
				photos: entier("photos", 4),
				corrections: entier("corrections", 20),
			},
		},
		erreurs: Erreurs = {};
	if (!neuf.nom || neuf.nom.length > 40) {
		erreurs["nom"] = "Entre 1 et 40 caractères.";
	}
	if (!gratuit && !(Number.isInteger(neuf.prix) && neuf.prix >= 1 && neuf.prix <= 100_000_000)) {
		erreurs["prix"] = "Indiquez un prix en francs, sans centimes.";
	}
	if (!Number.isInteger(neuf.min) || neuf.min < 1) {
		erreurs["min"] = "Indiquez un nombre à partir de 1.";
	}
	if (!Number.isInteger(neuf.capacite) || neuf.capacite < neuf.min || neuf.capacite > 100_000) {
		erreurs["max"] = "Indiquez un nombre au moins égal au minimum.";
	}
	if (!neuf.contenu.points.length || neuf.contenu.points.length > 20) {
		erreurs["points"] = "Entre 1 et 20 lignes.";
	}
	const autre = grille.find(
		(x) =>
			x.id !== neuf.id && x.actif && neuf.actif && neuf.min <= x.capacite && x.min <= neuf.capacite,
	);
	if (autre && !erreurs["min"] && !erreurs["max"]) {
		erreurs[autre.min < neuf.min ? "min" : "max"] =
			`Chevauche ${autre.nom}, de ${autre.min} à ${autre.capacite} invités.`;
	}
	if (gratuit && neuf.min !== 1) {
		erreurs["min"] = "Le forfait gratuit commence à 1 invité.";
	}
	if (Object.keys(erreurs).length) {
		return afficher(c, <PageGrille grille={grille} faute={{ f: neuf, erreurs }} />, 422);
	}
	await env.DB.prepare(
		"UPDATE forfaits SET nom = ?, min_invites = ?, max_invites = ?, prix = ?, contenu = ?, actif = ?, modifie_le = ? WHERE id = ?",
	)
		.bind(
			neuf.nom,
			neuf.min,
			neuf.capacite,
			neuf.prix,
			JSON.stringify(neuf.contenu),
			neuf.actif ? 1 : 0,
			Date.now(),
			neuf.id,
		)
		.run();
	message(c, `Forfait ${neuf.nom} enregistré.`);
	return c.redirect("/admin/tarifs", 303);
});
