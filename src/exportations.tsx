/** Fichiers à télécharger depuis l'administration : commandes, paiements, listes d'invités et QR codes. */
import { env } from "cloudflare:workers";
import { Hono } from "hono";
import type { Context } from "hono";
import { lireFiltres, listerCreations } from "./creations/liste.ts";
import { ETAPES, OFFRES } from "./creations/offres.ts";
import type { Etape } from "./creations/offres.ts";
import { nomEvenement } from "./creations/base.ts";
import { NATURES, numero, PAIEMENTS, peut, PRODUCTION } from "./forfaits.ts";
import type { Nature, Paiement, Production } from "./forfaits.ts";
import { cellule, csvInvites } from "./invites.ts";
import type { Evenement, Invite } from "./modele.ts";
import { afficher } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { PageQr } from "./vues/assistants.tsx";
import { qrCode } from "./vues/reponse.tsx";

type C = Context<Env>;
/** Protégé par admin.tsx, qui le monte. */
export const exportations = new Hono<Env>();

const fichier = (c: C, nom: string, csv: string) =>
	c.body(csv, 200, {
		"Content-Type": "text/csv; charset=utf-8",
		"Content-Disposition": `attachment; filename="${nom}.csv"`,
		"Cache-Control": "private, no-store",
	});
/** Un tableau pour Excel : la marque du début lui dit que les accents sont en UTF-8. */
const tableau = (entetes: Array<string>, lignes: Array<Array<string | number>>) =>
	`\uFEFF${[entetes, ...lignes].map((l) => l.map((x) => cellule(String(x))).join(";")).join("\r\n")}\r\n`;
const leJour = (t: number | null) =>
	t ? new Date(t + 3_600_000).toISOString().slice(0, 16).replace("T", " ") : "";
/** Une période en jours de Douala. Sans date, tout. */
function periode(c: C): [number, number] {
	const lire = (nom: string) => {
		const t = Date.parse(`${c.req.query(nom) ?? ""}T00:00+01:00`);
		return Number.isNaN(t) ? null : t;
	};
	const du = lire("du"),
		au = lire("au");
	return [du ?? 0, au === null ? 9_000_000_000_000 : au + 86_400_000];
}

exportations.get("/commandes.csv", async (c) => {
	const { results } = await env.DB.prepare(
		`SELECT c.id, c.cree_le, COALESCE(e.titre, c.titre) titre, e.type, e.date, prenom, forfait_nom, nombre_invites, prix, paye, rembourse, paiement, production
		FROM commandes c LEFT JOIN evenements e ON e.id = evenement_id LEFT JOIN utilisateurs u ON u.id = c.utilisateur_id
		WHERE c.cree_le >= ? AND c.cree_le < ? ORDER BY c.id LIMIT 5000`,
	)
		.bind(...periode(c))
		.all<{
			id: number;
			cree_le: number;
			titre: string;
			type: string | null;
			date: string | null;
			prenom: string | null;
			forfait_nom: string;
			nombre_invites: number;
			prix: number;
			paye: number;
			rembourse: number;
			paiement: Paiement;
			production: Production;
		}>();
	return fichier(
		c,
		"commandes",
		tableau(
			[
				"Commande",
				"Créée le",
				"Titre",
				"Type",
				"Date de l'événement",
				"Client",
				"Forfait",
				"Invités",
				"Prix",
				"Payé",
				"Remboursé",
				"Paiement",
				"Production",
			],
			results.map((x) => [
				numero(x),
				leJour(x.cree_le),
				x.titre,
				x.type ?? "",
				x.date ?? "",
				x.prenom ?? "",
				x.forfait_nom,
				x.nombre_invites,
				x.prix,
				x.paye,
				x.rembourse,
				PAIEMENTS[x.paiement],
				PRODUCTION[x.production],
			]),
		),
	);
});
/** Avec les mêmes filtres que la liste. */
exportations.get("/creations.csv", async (c) => {
	const { lignes } = await listerCreations(
		lireFiltres((cle) => c.req.query(cle)),
		{ parPage: 5000 },
	);
	return fichier(
		c,
		"creations",
		tableau(
			[
				"Commande",
				"Demandée le",
				"Prestation",
				"Événement",
				"Noms",
				"Client",
				"Prix",
				"Payé",
				"Remboursé",
				"Paiement",
				"Statut",
				"Livraison estimée",
			],
			lignes.map((x) => [
				x.reference,
				leJour(x.cree_le),
				OFFRES[x.offre].nom,
				nomEvenement(x),
				x.noms,
				x.client,
				x.prix ?? "",
				x.paye,
				x.rembourse,
				PAIEMENTS[x.paiement],
				(x.etapes.split(",") as Array<Etape>).map((e) => ETAPES[e]).join(" / "),
				x.livraison_le ?? "",
			]),
		),
	);
});
exportations.get("/paiements.csv", async (c) => {
	const { results } = await env.DB.prepare(
		`SELECT t.id, commande_id, titre, nature, montant, t.rembourse, statut, prestataire, t.cree_le, confirme_le
		FROM transactions t JOIN commandes c ON c.id = commande_id WHERE t.cree_le >= ? AND t.cree_le < ? ORDER BY t.id LIMIT 5000`,
	)
		.bind(...periode(c))
		.all<{
			id: number;
			commande_id: number;
			titre: string;
			nature: Nature;
			montant: number;
			rembourse: number;
			statut: string;
			prestataire: string;
			cree_le: number;
			confirme_le: number | null;
		}>();
	return fichier(
		c,
		"paiements",
		tableau(
			[
				"Paiement",
				"Commande",
				"Titre",
				"Nature",
				"Montant",
				"Remboursé",
				"Statut",
				"Moyen",
				"Créé le",
				"Confirmé le",
			],
			results.map((x) => [
				x.id,
				numero({ id: x.commande_id }),
				x.titre,
				NATURES[x.nature],
				x.montant,
				x.rembourse,
				x.statut,
				x.prestataire,
				leJour(x.cree_le),
				leJour(x.confirme_le),
			]),
		),
	);
});

const evenementDe = (code: string) =>
	env.DB.prepare("SELECT * FROM evenements WHERE code = ?").bind(code).first<Evenement>();
exportations.get("/invites/:fichier{[a-z0-9]{10}[.]csv}", async (c) => {
	const e = await evenementDe(c.req.param("fichier").slice(0, 10));
	return e && peut(e, "import_export")
		? fichier(c, `invites-${e.code}`, await csvInvites(e, new URL(c.req.url).origin))
		: c.notFound();
});

const PAR_PAGE = 60;
exportations.get("/qr/:code", async (c) => {
	const e = await evenementDe(c.req.param("code"));
	if (!e || !peut(e, "qr_invites")) {
		return c.notFound();
	}
	const page = Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1),
		{ results } = await env.DB.prepare(
			`SELECT id, nom, places, numero_table, COUNT(*) OVER () trouves FROM invites WHERE evenement_id = ? AND (?2 = 0 OR id = ?2)
			ORDER BY nom COLLATE NOCASE LIMIT ${PAR_PAGE} OFFSET ?3`,
		)
			.bind(e.id, Number(c.req.query("invite")) || 0, (page - 1) * PAR_PAGE)
			.all<Invite & { trouves: number }>();
	return afficher(
		c,
		<PageQr
			e={e}
			invites={results}
			page={page}
			pages={Math.max(1, Math.ceil((results[0]?.trouves ?? 0) / PAR_PAGE))}
		/>,
	);
});
/** Un code par requête : les dessiner tous d'un coup dépasserait le calcul permis pour une page. */
exportations.get("/qr/:code/:image{[0-9]+[.]svg}", async (c) => {
	const e = await evenementDe(c.req.param("code"));
	const cle =
		e && peut(e, "qr_invites")
			? await env.DB.prepare("SELECT jeton FROM invites WHERE id = ? AND evenement_id = ?")
					.bind(Number.parseInt(c.req.param("image"), 10), e.id)
					.first<string>("jeton")
			: null;
	return cle
		? c.body(qrCode(`${new URL(c.req.url).origin}/entree/${e!.code}/${cle}`), 200, {
				"Content-Type": "image/svg+xml",
				"Cache-Control": "private, max-age=3600",
			})
		: c.notFound();
});
