/** Administration des créations exclusives. Protégée par admin.tsx, qui la monte. */
import { env, waitUntil } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { chercherFichiers, lireFichier } from "../bibliotheque.tsx";
import { fcfa } from "../forfaits.ts";
import { afficher, message } from "../rendu.tsx";
import type { Env } from "../rendu.tsx";
import { liste, texte } from "../saisie.ts";
import type { Erreurs, Formulaire } from "../saisie.ts";
import { controlerTous, enLigne } from "../saspay.ts";
import {
	ChoisirImage,
	ListeCreations,
	ReglagesCreations,
	StudioCreation,
} from "../vues/creations-admin.tsx";
import { annoncer } from "./avis.ts";
import type { AVIS_CLIENT } from "./avis.ts";
import {
	annonce,
	annulerCreation,
	avancer,
	deviser,
	echouerCreation,
	ecrire,
	lireCreation,
	marquerLu,
	noterEnvoi,
	noterFichiers,
	recevoir,
	rembourserCreation,
	trancher,
} from "./base.ts";
import type { Acteur, Dossier, LigneDevis, Proposition, Tache } from "./base.ts";
import { estDate } from "./brief.ts";
import { imagesStyles, requeteExemples, requeteStyles } from "./catalogue.ts";
import type { Exemple } from "./catalogue.ts";
import { bilanCreations, lireFiltres, listerCreations } from "./liste.ts";
import {
	COMPLEXITES,
	ecrireVente,
	ETAPES,
	FICHIERS,
	FORMATS_LIVRES,
	lireVente,
	MAX_TEXTE,
	OFFRES,
	questionsDe,
	TOUTES_OFFRES,
} from "./offres.ts";
import type { EtatFichiers, Etape, Vente } from "./offres.ts";
import { creationAJour } from "./paiement.ts";

type C = Context<Env>;
export const adminCreations = new Hono<Env>();
const BASE = "/admin/creations";
const page = (c: C) => Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1);
const formulaire = async (c: C) => (await c.req.parseBody()) as Formulaire;

adminCreations.get("/", async (c) => {
	const filtres = lireFiltres((cle) => c.req.query(cle)),
		[l, bilan] = await Promise.all([
			listerCreations(filtres, { page: page(c) }),
			bilanCreations(filtres.vue),
		]);
	return afficher(c, <ListeCreations {...l} filtres={filtres} bilan={bilan} />);
});

// ---------- Réglages ----------

async function montrerReglages(
	c: C,
	faute?: { erreurs: Erreurs; vente?: Vente; neuf?: Partial<Exemple> },
) {
	const [vente, [s, e]] = await Promise.all([
		faute?.vente ?? lireVente(),
		env.DB.batch([requeteStyles(), requeteExemples(true)]),
	]);
	return afficher(
		c,
		<ReglagesCreations
			vente={vente}
			images={imagesStyles(s.results)}
			exemples={e.results as Array<Exemple>}
			{...(faute ? { erreurs: faute.erreurs } : null)}
			{...(faute?.neuf ? { neuf: faute.neuf } : null)}
		/>,
		faute ? 422 : 200,
	);
}
adminCreations.get("/reglages", (c) => montrerReglages(c));
adminCreations.post("/reglages", async (c) => {
	const f = await formulaire(c),
		vente = Object.fromEntries(
			TOUTES_OFFRES.map((o) => [
				o,
				{ prix: Number(texte(f, `${o}_prix`) || Number.NaN), actif: !!texte(f, `${o}_actif`) },
			]),
		) as unknown as Vente,
		erreurs = await ecrireVente(vente);
	if (Object.keys(erreurs).length) {
		return montrerReglages(c, { erreurs, vente });
	}
	message(c, "Prix enregistrés. Vos clients les voient déjà.");
	return c.redirect(`${BASE}/reglages`, 303);
});
adminCreations.post("/reglages/exemples", async (c) => {
	const f = await formulaire(c),
		neuf = {
			genre: texte(f, "genre") === "video" ? ("video" as const) : ("musique" as const),
			titre: texte(f, "titre").slice(0, 80),
			lien: texte(f, "lien").slice(0, 300),
			detail: texte(f, "detail").slice(0, 120),
		},
		erreurs: Erreurs = {};
	if (!neuf.titre) {
		erreurs["titre"] = "Donnez un titre.";
	}
	if (!neuf.lien.startsWith("https://") || !URL.canParse(neuf.lien)) {
		erreurs["lien"] = "Collez un lien qui commence par https://";
	}
	if (Object.keys(erreurs).length) {
		return montrerReglages(c, { erreurs, neuf });
	}
	await env.DB.prepare(
		"INSERT INTO creation_exemples (genre, titre, detail, lien, ordre) SELECT ?, ?, ?, ?, COALESCE(MAX(ordre), 0) + 1 FROM creation_exemples",
	)
		.bind(neuf.genre, neuf.titre, neuf.detail, neuf.lien)
		.run();
	message(c, "Réalisation ajoutée. Elle est déjà sur la page de la prestation.");
	return c.redirect(`${BASE}/reglages#exemples`, 303);
});
adminCreations.post("/reglages/exemples/:id{[0-9]+}", async (c) => {
	const suite = texte(await formulaire(c), "suite"),
		id = Number(c.req.param("id"));
	const r =
		suite === "supprimer"
			? await env.DB.prepare("DELETE FROM creation_exemples WHERE id = ?").bind(id).run()
			: suite === "montrer" || suite === "cacher"
				? await env.DB.prepare("UPDATE creation_exemples SET actif = ? WHERE id = ?")
						.bind(suite === "montrer" ? 1 : 0, id)
						.run()
				: null;
	if (!r?.meta.changes) {
		return c.notFound();
	}
	message(
		c,
		{ supprimer: "Réalisation retirée.", montrer: "Elle est montrée.", cacher: "Elle est cachée." }[
			suite as "supprimer"
		],
	);
	return c.redirect(`${BASE}/reglages#exemples`, 303);
});

/** « style-royal » ou « exemple-3 » : ce que l'image illustre, avec son nom. */
async function illustre(pour: string): Promise<{ nom: string; cle: string; id: number } | null> {
	const [sorte, cle = ""] = pour.split("-"),
		style = questionsDe("video")["style"].choix ?? {};
	if (sorte === "style") {
		return Object.hasOwn(style, cle) && cle !== "autre"
			? { nom: style[cle].nom, cle, id: 0 }
			: null;
	}
	const nom =
		sorte === "exemple" && /^\d+$/.test(cle)
			? await env.DB.prepare("SELECT titre FROM creation_exemples WHERE id = ?")
					.bind(Number(cle))
					.first<string>("titre")
			: null;
	return nom ? { nom, cle: "", id: Number(cle) } : null;
}
adminCreations.get("/reglages/image", async (c) => {
	const pour = c.req.query("pour") ?? "",
		quoi = await illustre(pour);
	if (!quoi) {
		return c.redirect("/admin/creations/reglages");
	}
	const { fichiers, page: p, pages } = await chercherFichiers({ page: page(c), parPage: 40 });
	return afficher(
		c,
		<ChoisirImage pour={pour} quoi={quoi.nom} fichiers={fichiers} page={p} pages={pages} />,
	);
});
adminCreations.post("/reglages/image", async (c) => {
	const f = await formulaire(c),
		quoi = await illustre(texte(f, "pour")),
		image = texte(f, "image");
	if (!quoi || (image && !(await lireFichier(image)))) {
		return c.notFound();
	}
	await (
		quoi.id
			? env.DB.prepare("UPDATE creation_exemples SET image_id = ? WHERE id = ?").bind(
					image || null,
					quoi.id,
				)
			: image
				? env.DB.prepare("INSERT OR REPLACE INTO creation_styles VALUES (?, ?)").bind(
						quoi.cle,
						image,
					)
				: env.DB.prepare("DELETE FROM creation_styles WHERE cle = ?").bind(quoi.cle)
	).run();
	message(c, image ? "Image enregistrée." : "L'image du site est remise.");
	return c.redirect(`${BASE}/reglages#${quoi.id ? "exemples" : "styles"}`, 303);
});

// ---------- Une commande ----------

const ADRESSE = "/:reference{CR-[A-Z2-9]{6}}";
const lire = (c: C) => lireCreation(c.req.param("reference")!);
const moi = (c: C): Acteur => ({ cote: "studio", nom: c.var.utilisateur!.prenom });
const tacheDe = (c: C, d: Dossier | null): Tache | undefined =>
	d?.taches.find((t) => t.genre === c.req.param("genre"));
/** Dit ce qui s'est passé, et prévient le client quand cela le regarde. */
function suite(
	c: C,
	d: Dossier,
	{ dit, refus, quoi }: { dit: string; refus?: string | null; quoi?: keyof typeof AVIS_CLIENT },
	ancre = "",
) {
	message(c, refus ?? dit, !!refus);
	if (!refus && quoi) {
		waitUntil(annoncer(d.c, quoi, new URL(c.req.url).origin));
	}
	return c.redirect(`${BASE}/${d.c.reference}${ancre && `#${ancre}`}`, 303);
}
const CHANGE =
	"Rien n'a changé : cette commande avait bougé entre-temps, ou ce n'est pas possible.";

async function studio(c: C, d: Dossier, faute?: { saisi: Proposition; erreur: string }) {
	const compte = d.c.utilisateur_id
		? await env.DB.prepare("SELECT id, prenom FROM utilisateurs WHERE id = ?")
				.bind(d.c.utilisateur_id)
				.first<{ id: number; prenom: string }>()
		: null;
	return afficher(
		c,
		<StudioCreation
			d={d}
			compte={compte}
			enLigne={enLigne()}
			origine={new URL(c.req.url).origin}
			{...faute}
		/>,
		faute ? 422 : 200,
	);
}
adminCreations.get(ADRESSE, async (c) => {
	const d = await lire(c);
	if (!d) {
		return c.notFound();
	}
	if (d.c.nouveau_admin) {
		await marquerLu(d.c.id, "admin");
	}
	return studio(c, d);
});

/** Les lignes écrites, sans les vides. Un prix oublié ou mal écrit reste une erreur : jamais un zéro deviné. */
export function lireProposition(f: Formulaire, d: Dossier): Proposition {
	const lignes = d.taches.flatMap((t): Array<LigneDevis> => {
		const prix = liste(f, `${t.genre}_prix[]`);
		return liste(f, `${t.genre}_nom[]`).flatMap((nom, n) => {
			const p = prix[n] ?? "";
			return p || (nom && nom !== OFFRES[t.genre].nom)
				? [{ genre: t.genre, nom: nom.slice(0, 120), prix: p ? Number(p) : Number.NaN }]
				: [];
		});
	});
	const complexite = texte(f, "complexite"),
		livraison = texte(f, "livraison_le");
	return {
		lignes,
		corrections: Object.fromEntries(
			d.taches.map((t) => {
				const n = Math.trunc(Number(texte(f, `${t.genre}_corrections`)));
				return [t.genre, Math.min(20, Math.max(0, n || 0))];
			}),
		),
		complexite: Object.hasOwn(COMPLEXITES, complexite) ? complexite : "",
		commentaire: texte(f, "commentaire").slice(0, MAX_TEXTE),
		livraison_le: estDate(livraison) ? livraison : "",
	};
}
adminCreations.post(`${ADRESSE}/devis`, async (c) => {
	const d = await lire(c);
	if (!d) {
		return c.notFound();
	}
	const f = await formulaire(c),
		saisi = lireProposition(f, d),
		envoyer = texte(f, "suite") === "envoyer",
		erreur = await deviser(d, saisi, envoyer, moi(c));
	if (erreur) {
		return studio(c, d, { saisi, erreur });
	}
	return suite(
		c,
		d,
		envoyer
			? { dit: "Devis envoyé. Le client le voit déjà dans son espace.", quoi: "devis" }
			: { dit: "Brouillon gardé. Le client ne le voit pas." },
		"devis",
	);
});

adminCreations.post(`${ADRESSE}/etape/:genre`, async (c) => {
	const d = await lire(c),
		t = tacheDe(c, d),
		etape = texte(await formulaire(c), "etape") as Etape;
	if (!d || !t) {
		return c.notFound();
	}
	const fait = Object.hasOwn(ETAPES, etape) && (await avancer(d, t, etape, moi(c)));
	return suite(
		c,
		d,
		{
			dit: `C'est noté : ${ETAPES[etape]?.toLowerCase()}.`,
			refus: fait ? null : CHANGE,
			...(etape === "in_production"
				? { quoi: "creation" as const }
				: etape === "awaiting_assets"
					? { quoi: "fichiers" as const }
					: null),
		},
		t.genre,
	);
});

adminCreations.post(`${ADRESSE}/fichiers/:genre`, async (c) => {
	const d = await lire(c),
		t = tacheDe(c, d),
		f = await formulaire(c),
		etat = texte(f, "etat") as EtatFichiers;
	if (!d || !t) {
		return c.notFound();
	}
	const mot = texte(f, "mot").slice(0, MAX_TEXTE),
		fait =
			Object.hasOwn(FICHIERS, etat) &&
			etat !== "annonces" &&
			(await noterFichiers(d, t, etat, moi(c), mot));
	return suite(
		c,
		d,
		{
			dit: "C'est noté.",
			refus: fait ? null : CHANGE,
			...(etat === "incomplets" || etat === "attendus" ? { quoi: "fichiers" as const } : null),
		},
		t.genre,
	);
});

adminCreations.post(`${ADRESSE}/versions/:genre`, async (c) => {
	const d = await lire(c),
		t = tacheDe(c, d),
		f = await formulaire(c);
	if (!d || !t) {
		return c.notFound();
	}
	const finale = texte(f, "sorte") === "finale",
		permis = FORMATS_LIVRES[t.genre],
		refus = await noterEnvoi(
			d,
			t,
			{
				finale,
				formats: finale ? liste(f, "formats[]").filter((x) => permis.includes(x)) : [],
				commentaire: texte(f, "commentaire").slice(0, MAX_TEXTE),
			},
			moi(c),
		);
	return suite(
		c,
		d,
		{
			dit: finale
				? "Livraison notée. Le client peut confirmer qu'il l'a reçue."
				: "Aperçu noté. Le client peut le valider ou demander une correction.",
			refus,
			quoi: finale ? "finale" : "apercu",
		},
		t.genre,
	);
});

adminCreations.post(`${ADRESSE}/corrections/:id{[0-9]+}`, async (c) => {
	const d = await lire(c),
		k = d?.corrections.find((x) => x.id === Number(c.req.param("id"))),
		f = await formulaire(c),
		etat = texte(f, "etat");
	if (!d || !k || (etat !== "acceptee" && etat !== "refusee" && etat !== "devis")) {
		return c.notFound();
	}
	const fait = await trancher(d, k, etat, texte(f, "reponse").slice(0, MAX_TEXTE), moi(c));
	return suite(
		c,
		d,
		{
			dit: {
				acceptee: "Correction acceptée. Le client est prévenu.",
				refusee: "Réponse envoyée. La version attend de nouveau l'avis du client.",
				devis: "C'est noté. Envoyez maintenant le devis révisé.",
			}[etat],
			refus: fait ? null : CHANGE,
			quoi: "correction",
		},
		etat === "devis" ? "devis" : "",
	);
});

adminCreations.post(`${ADRESSE}/paiement`, async (c) => {
	const d = await lire(c),
		choix = texte(await formulaire(c), "suite");
	if (!d) {
		return c.notFound();
	}
	if (choix === "verifier") {
		const apres = await creationAJour(c, d.c.reference),
			reste = apres?.paiements.some((p) => p.prestataire === "saspay" && p.statut === "pending");
		return suite(
			c,
			d,
			{
				dit:
					apres && apres.c.paye > d.c.paye
						? "SasPay confirme le paiement."
						: reste
							? "SasPay attend encore ce paiement."
							: "SasPay indique que ce paiement n'a pas abouti.",
			},
			"argent",
		);
	}
	const p = annonce(d);
	if (choix === "refuse") {
		if (p) {
			await echouerCreation(p, moi(c).nom, "non reçu");
		}
		return suite(
			c,
			d,
			{ dit: "Noté comme non reçu. Le client peut recommencer.", refus: p ? null : CHANGE },
			"argent",
		);
	}
	// Une page SasPay restée ouverte pourrait avoir été payée : on vérifie d'abord, pour ne pas compter deux fois.
	const ouverts = d.paiements.filter(
			(x) => x.prestataire === "saspay" && x.statut === "pending" && x.session,
		),
		etats = enLigne() && ouverts.length ? await controlerTous(ouverts) : [],
		recu = etats.includes("paid") ? null : choix === "recu" ? await recevoir(d, moi(c)) : null;
	return suite(
		c,
		d,
		{
			dit: recu ? `${fcfa(recu.montant)} notés. La création peut commencer.` : "",
			refus: recu
				? null
				: etats.includes("paid")
					? "SasPay vient de confirmer ce paiement : il est déjà compté."
					: CHANGE,
			quoi: "paiement",
		},
		"argent",
	);
});
adminCreations.post(`${ADRESSE}/remboursement`, async (c) => {
	const d = await lire(c),
		f = await formulaire(c),
		p = d?.paiements.find((x) => x.id === Number(texte(f, "paiement")));
	if (!d || !p) {
		return c.notFound();
	}
	const montant = Number(texte(f, "montant")),
		refus = await rembourserCreation(d, p, montant, moi(c));
	return suite(
		c,
		d,
		{ dit: `Remboursement de ${fcfa(montant)} noté.`, refus, quoi: "remboursement" },
		"argent",
	);
});

adminCreations.post(`${ADRESSE}/message`, async (c) => {
	const d = await lire(c),
		f = await formulaire(c),
		dit = texte(f, "texte").slice(0, MAX_TEXTE),
		note = texte(f, "nature") !== "message";
	if (!d) {
		return c.notFound();
	}
	if (dit) {
		await ecrire(d, moi(c), dit, note ? "note" : "message");
	}
	return suite(
		c,
		d,
		{
			dit: note ? "Note gardée." : "Message envoyé dans l'espace du client.",
			refus: dit ? null : "Le message était vide.",
			...(note ? null : { quoi: "message" as const }),
		},
		"echanges",
	);
});

adminCreations.post(`${ADRESSE}/annuler`, async (c) => {
	const d = await lire(c);
	if (!d) {
		return c.notFound();
	}
	const fait = await annulerCreation(d, moi(c));
	return suite(c, d, {
		dit: "Commande annulée.",
		refus: fait
			? null
			: "Cette commande est payée : notez d'abord le remboursement, elle s'arrêtera.",
		quoi: "annulee",
	});
});
