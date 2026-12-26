/** Outils : clients, commandes, paiements, tarifs et rapports. */
import { env } from "cloudflare:workers";
import { z } from "zod";
import { chercherCommandes } from "../admin-commandes.tsx";
import { lireExtra } from "../admin-extras.tsx";
import { messagePret, messagesExtra, whatsappPret } from "../avis.ts";
import {
	changerNombre,
	changerProduction,
	encaisserPrevu,
	noterCommande,
	offrir,
	proposerDevis,
	rembourserPartie,
} from "../commandes.ts";
import type { Dossier } from "../commandes.ts";
import {
	annonceDe,
	annulerExtra,
	avancerExtra,
	fixerPrix,
	listerExtras,
	MAX_PRIX,
	paiementAttendu,
	PRIX_REFUSE,
	recevoirExtra,
	rembourserExtra,
} from "../commandes-extras.ts";
import { noterClient, ouvrirAcces } from "../comptes.tsx";
import { lireDoublons, trancherDoublon } from "../doublons.ts";
import type { LigneDoublon } from "../doublons.ts";
import { ETAPES, GENRES, nommer, nomTransaction, somme, TOUS_GENRES } from "../extras.ts";
import type { Extra, Genre, Ventes } from "../extras.ts";
import { Refus } from "../fichiers.ts";
import {
	bilan,
	contenuDe,
	ecrireForfait,
	ETAPES_MANUELLES,
	fcfa,
	forfaits,
	GRATUIT,
	illimite,
	NATURES,
	PAIEMENTS,
	PRODUCTION,
	requeteForfaits,
	tranche,
} from "../forfaits.ts";
import type { Forfait, Paiement, Production } from "../forfaits.ts";
import { lienWhatsapp, numeroWhatsapp, sansAccents, TYPES } from "../modele.ts";
import { ecrireReglages, lireReglages } from "../reglages.ts";
import {
	atelierDe,
	COMMANDE,
	CT,
	dossierDe,
	JOUR,
	oui,
	outil,
	PAGE,
	pagination,
	quand,
	RECHERCHE,
	studioDe,
} from "./commun.ts";
import type { Contexte } from "./commun.ts";

const PAR_PAGE = 50;
const CLIENT = z.number().int().min(1).describe("Numéro du client, donné par search_clients.");
interface LigneClient {
	id: number;
	prenom: string;
	email: string;
	telephone: string;
	formule: string;
	admin: number;
	desactive_le: number | null;
	cree_le: number;
}
async function clientDe(id: number): Promise<LigneClient> {
	const u = await env.DB.prepare(
		"SELECT id, prenom, email, telephone, formule, admin, desactive_le, cree_le FROM utilisateurs WHERE id = ?",
	)
		.bind(id)
		.first<LigneClient>();
	if (!u) {
		throw new Refus("Ce client n'existe pas.");
	}
	return u;
}
const historique = (lignes: Dossier["historique"]) =>
	lignes.map((h) => ({
		date: quand(h.le),
		author: h.auteur,
		action: h.action,
		detail: h.detail,
		internal_note: h.note,
	}));
const transactions = (d: Dossier) =>
	d.transactions.map((t) => ({
		transaction_id: t.id,
		kind: nomTransaction(t),
		amount_xaf: t.montant,
		status: t.statut,
		refunded_xaf: t.rembourse,
		provider: t.prestataire,
		created: quand(t.cree_le),
		confirmed: quand(t.confirme_le),
	}));
/** Une période, jours compris, à l'heure de Douala. */
const periode = (a: { from?: string | undefined; to?: string | undefined }): [number, number] => [
	a.from ? Date.parse(`${a.from}T00:00+01:00`) : 0,
	a.to ? Date.parse(`${a.to}T00:00+01:00`) + 86_400_000 : 9_000_000_000_000,
];
const DU = JOUR.optional().describe("Premier jour compris, AAAA-MM-JJ."),
	AU = JOUR.optional().describe("Dernier jour compris, AAAA-MM-JJ.");

const evenementVivant = async (saisie: string) => {
	const d = await dossierDe(saisie);
	if (!d.commande.evenement_id) {
		throw new Refus("Le carton de cette commande a été supprimé : elle ne se modifie plus.");
	}
	return d;
};
const grilleEntiere = async () => forfaits(await requeteForfaits().all());

async function doublonDe(id: number): Promise<LigneDoublon> {
	const d = (await lireDoublons([], 1, 1, id))[0];
	if (!d) {
		throw new Refus("Cet essai n'existe pas, ou l'un des deux cartons a été supprimé.");
	}
	return d;
}
const VERDICTS = { allow: "autorise", block: "refuse", seen: "vu" } as const;

// ---------- Musique et vidéo ----------
const EXTRA = z.number().int().min(1).describe("Donné par list_media_orders."),
	PRIX_VENTE = z
		.number()
		.int()
		.min(1)
		.max(MAX_PRIX)
		.nullable()
		.optional()
		.describe("null : « Prix sur demande », fixé à chaque commande.");
const extraDe = async (id: number) => {
	const m = await lireExtra(id);
	if (!m) {
		throw new Refus("Cette commande de musique ou de vidéo n'existe pas.");
	}
	return { ...m, nom: `${GENRES[m.x.genre].nom}, « ${m.d.commande.titre} »` };
};
const direExtra = (x: Extra) => ({
	media_order_id: x.id,
	kind: GENRES[x.genre].nom,
	style: x.style,
	price_xaf: x.prix,
	paid_xaf: x.paye,
	refunded_xaf: x.rembourse,
	payment: PAIEMENTS[x.paiement],
	production: ETAPES[x.production],
	created: quand(x.cree_le),
});
const direVente = (v: Ventes[Genre]) => ({
	price_xaf: v.prix,
	offered: v.actif,
	client_text: v.texte,
});
const direVentes = (v: Ventes): Record<string, string> =>
	Object.fromEntries(
		TOUS_GENRES.map((g) => [
			GENRES[g].nom,
			`${v[g].prix ? fcfa(v[g].prix) : "prix sur demande"}, ${v[g].actif ? "proposée" : "retirée"}`,
		]),
	);
const GESTES = { start: "en_cours", sent: "envoyee", reopen: "a_faire" } as const;

export const OUTILS_CLIENTS = [
	outil(
		"list_duplicate_attempts",
		"Cartons en double",
		"Les essais de créer un carton pour un événement qui en a déjà un, ce qui permettrait d'éviter un forfait payant. Statuts : refuse (création bloquée), suspect (créé, mais ressemblant), autorise, vu.",
		{
			status: z.enum(["to_review", "allowed", "all"]).optional(),
			page: PAGE,
		},
		"lecture",
		async (a) => {
			const page = a.page ?? 1,
				l = await lireDoublons(
					{ to_review: ["refuse", "suspect"], allowed: ["autorise"], all: [] }[
						a.status ?? "to_review"
					],
					page,
					PAR_PAGE,
				),
				trouves = l[0]?.trouves ?? 0;
			return {
				donnees: {
					attempts: l.map((d) => ({
						attempt_id: d.id,
						status: d.statut,
						reason: d.raison,
						tries: d.essais,
						last: quand(d.le),
						new_card: {
							client_id: d.utilisateur_id,
							client: d.prenom,
							title: d.titre,
							date: d.date,
							time: d.heure,
							place: d.lieu,
						},
						existing_card: {
							client_id: d.autre_compte,
							client: d.autre_prenom,
							invitation: d.autre_code,
							title: d.autre_titre,
							time: d.autre_heure,
							place: d.autre_lieu,
						},
						same_client: d.utilisateur_id === d.autre_compte,
					})),
					...pagination({ trouves, page, pages: Math.max(1, Math.ceil(trouves / PAR_PAGE)) }),
				},
			};
		},
	),
	outil(
		"resolve_duplicate",
		"Trancher un carton en double",
		"allow : ce client pourra créer le carton refusé, après votre accord sur le site. block : retire cette permission. seen : classe l'essai sans rien permettre.",
		{
			attempt_id: z.number().int().min(1).describe("Donné par list_duplicate_attempts."),
			decision: z.enum(["allow", "block", "seen"]),
		},
		"sensible",
		async (a) => {
			await doublonDe(a.attempt_id);
			await trancherDoublon(a.attempt_id, VERDICTS[a.decision]);
			return {
				ressource: `Doublon ${a.attempt_id}`,
				donnees: { attempt_id: a.attempt_id, status: VERDICTS[a.decision] },
			};
		},
		async (a) => {
			const d = await doublonDe(a.attempt_id);
			return a.decision === "allow"
				? `Permettre à ${d.prenom} (${d.email}) de créer « ${d.titre} » le ${d.date}, malgré le carton « ${d.autre_titre} » de ${d.autre_prenom}.`
				: null;
		},
	),
	// ---------- Clients ----------
	outil(
		"search_clients",
		"Chercher un client",
		"Cherche un client par prénom, e-mail ou téléphone. Sans recherche, donne les plus récents. Les coordonnées sont dans get_client.",
		{ query: RECHERCHE, page: PAGE },
		"lecture",
		async (a) => {
			const page = a.page ?? 1;
			const { results } = await env.DB.prepare(
				`SELECT id, prenom, desactive_le, cree_le, (SELECT COUNT(*) FROM evenements WHERE utilisateur_id = u.id) cartons, COUNT(*) OVER () trouves
				FROM utilisateurs u WHERE instr(cherche, ?) ORDER BY id DESC LIMIT ${PAR_PAGE} OFFSET ?`,
			)
				.bind(sansAccents((a.query ?? "").trim().slice(0, 60)), (page - 1) * PAR_PAGE)
				.all<LigneClient & { cartons: number; trouves: number }>();
			const trouves = results[0]?.trouves ?? 0;
			return {
				donnees: {
					clients: results.map((u) => ({
						client_id: u.id,
						first_name: u.prenom,
						invitations: u.cartons,
						active: !u.desactive_le,
						registered: quand(u.cree_le),
					})),
					...pagination({ trouves, page, pages: Math.max(1, Math.ceil(trouves / PAR_PAGE)) }),
				},
			};
		},
	),
	outil(
		"get_client",
		"Profil d'un client",
		"Coordonnées d'un client, état de son compte, ses commandes et ses cartons.",
		{ client_id: CLIENT },
		"lecture",
		async (a, x) => {
			const [u, { results }] = await Promise.all([
				clientDe(a.client_id),
				env.DB.prepare(
					`SELECT c.id, COALESCE(e.titre, c.titre) titre, e.code, e.type, e.date, e.publie, forfait_nom, nombre_invites, prix, paye, paiement, production
					FROM commandes c LEFT JOIN evenements e ON e.id = evenement_id WHERE c.utilisateur_id = ? ORDER BY c.id DESC LIMIT 100`,
				)
					.bind(a.client_id)
					.all<{
						id: number;
						titre: string;
						code: string | null;
						type: string | null;
						date: string | null;
						publie: number | null;
						forfait_nom: string;
						nombre_invites: number;
						prix: number;
						paye: number;
						paiement: Paiement;
						production: Production;
					}>(),
			]);
			return {
				ressource: `Client ${u.id}`,
				donnees: {
					client_id: u.id,
					first_name: u.prenom,
					email: u.email,
					phone: u.telephone,
					active: !u.desactive_le,
					is_admin: oui(u.admin),
					registered: quand(u.cree_le),
					orders: results.map((c) => ({
						order: CT(c.id),
						title: c.titre,
						event_type: c.type,
						event_date: c.date,
						published: oui(c.publie),
						plan: c.forfait_nom,
						guests_announced: c.nombre_invites,
						price_xaf: c.prix,
						paid_xaf: c.paye,
						payment: PAIEMENTS[c.paiement],
						production: PRODUCTION[c.production],
						studio: c.code && studioDe(x, c.code),
					})),
				},
			};
		},
	),
	outil(
		"get_client_history",
		"Historique d'un client",
		"Tout ce qui s'est passé sur les commandes d'un client : paiements, étapes, corrections, notes internes.",
		{ client_id: CLIENT },
		"lecture",
		async (a) => {
			const u = await clientDe(a.client_id);
			const { results } = await env.DB.prepare(
				"SELECT h.*, commande_id FROM historique h JOIN commandes c ON c.id = commande_id WHERE utilisateur_id = ? ORDER BY h.id DESC LIMIT 200",
			)
				.bind(u.id)
				.all<Dossier["historique"][number] & { commande_id: number }>();
			return {
				ressource: `Client ${u.id}`,
				donnees: {
					history: historique(results).map((h, n) => ({
						order: CT(results[n].commande_id),
						...h,
					})),
				},
			};
		},
	),
	outil(
		"update_client",
		"Modifier un client",
		"Change le prénom ou le numéro WhatsApp d'un client. L'e-mail et le mot de passe ne se changent pas ici : ils servent à se connecter.",
		{
			client_id: CLIENT,
			first_name: z.string().trim().min(1).max(60).optional(),
			phone: z
				.string()
				.max(30)
				.optional()
				.describe("Avec l'indicatif du pays. Vide pour l'effacer."),
		},
		"modification",
		async (a) => {
			const u = await clientDe(a.client_id);
			if (u.admin) {
				throw new Refus("Le compte administrateur ne se modifie pas depuis un assistant.");
			}
			if (!(await noterClient(u.id, { prenom: a.first_name, telephone: a.phone?.trim() }))) {
				throw new Refus("Ce numéro n'est pas valable.");
			}
			return { ressource: `Client ${u.id}`, donnees: { client_id: u.id, updated: true } };
		},
	),
	outil(
		"set_client_access",
		"Désactiver ou réactiver un compte",
		"Désactivé, un client est déconnecté et ne peut plus se connecter ; ses cartons restent en ligne. La désactivation demande l'accord de l'administrateur sur le site.",
		{ client_id: CLIENT, active: z.boolean() },
		"sensible",
		async (a) => {
			const nom = await ouvrirAcces(a.client_id, a.active);
			if (!nom) {
				throw new Refus("Ce compte n'existe pas, ou c'est celui de l'administrateur.");
			}
			return {
				ressource: `Client ${a.client_id}`,
				donnees: { client_id: a.client_id, active: a.active },
			};
		},
		async (a) => {
			const u = await clientDe(a.client_id);
			return a.active
				? null
				: `Désactiver le compte de ${u.prenom} (client ${u.id}) : cette personne ne pourra plus se connecter.`;
		},
	),

	// ---------- Commandes ----------
	outil(
		"search_orders",
		"Chercher des commandes",
		"Cherche une commande par numéro, titre, client, e-mail ou téléphone. filter : a_confirmer (paiements à confirmer), solde (soldes dus), montage (montages en cours), devis (devis à faire).",
		{
			query: RECHERCHE,
			filter: z.enum(["a_confirmer", "solde", "montage", "devis"]).optional(),
			page: PAGE,
		},
		"lecture",
		async (a) => {
			const l = await chercherCommandes({
				q: a.query ?? "",
				filtre: a.filter ?? "",
				page: a.page ?? 1,
			});
			return {
				donnees: {
					orders: l.lignes.map((c) => ({
						order: CT(c.id),
						title: c.nom,
						client: c.prenom,
						plan: c.forfait_nom,
						guests_announced: c.nombre_invites,
						guests_listed: c.inscrits,
						capacity: c.capacite,
						price_xaf: c.prix,
						paid_xaf: c.paye,
						payment: PAIEMENTS[c.paiement],
						production: PRODUCTION[c.production],
						payments_to_confirm: c.attente,
					})),
					...pagination(l),
				},
			};
		},
	),
	outil(
		"get_order",
		"Consulter une commande",
		"Forfait et ce qu'il comprend, nombre d'invités, paiements reçus et attendus, étape de production, corrections, derniers événements.",
		{ order: COMMANDE },
		"lecture",
		async (a) => {
			const d = await dossierDe(a.order),
				c = d.commande,
				b = bilan(c, d.grille, d.r.acompte),
				contenu = contenuDe(c);
			return {
				ressource: CT(c.id),
				donnees: {
					order: CT(c.id),
					title: c.titre,
					client_id: c.utilisateur_id,
					invitation_exists: c.evenement_id !== null,
					guests_announced: c.nombre_invites,
					guests_listed: d.inscrits,
					plan: {
						name: c.forfait_nom,
						capacity: c.capacite,
						price_xaf: c.prix,
						features: contenu.points,
						corrections_allowed: contenu.corrections,
						corrections_used: c.corrections,
					},
					payment: {
						status: c.paiement,
						label: PAIEMENTS[c.paiement],
						paid_xaf: c.paye,
						refunded_xaf: c.rembourse,
						balance_xaf: b.solde,
						expected: b.choix.map((y) => ({ kind: y.nature, amount_xaf: y.montant })),
						suggested_plan: b.cible && { name: b.cible.nom, price_xaf: b.cible.prix },
						quote_needed: b.surDevis,
						transactions: transactions(d),
					},
					production: { status: c.production, label: PRODUCTION[c.production] },
					media_orders: d.extras.map(direExtra),
					created: quand(c.cree_le),
					recent_history: historique(d.historique.slice(0, 10)),
				},
			};
		},
	),
	outil(
		"get_order_history",
		"Historique d'une commande",
		"Les cent derniers événements d'une commande, notes internes comprises.",
		{ order: COMMANDE },
		"lecture",
		async (a) => {
			const d = await dossierDe(a.order);
			return {
				ressource: CT(d.commande.id),
				donnees: { order: CT(d.commande.id), history: historique(d.historique) },
			};
		},
	),
	outil(
		"update_order",
		"Changer le nombre d'invités",
		"Change le nombre d'invités annoncé. Ne facture rien : si le forfait ne suffit plus, le client voit le complément à payer.",
		{ order: COMMANDE, guest_count: z.number().int().min(1).max(100_000) },
		"modification",
		async (a, x) => {
			const d = await evenementVivant(a.order),
				n = await changerNombre(d.commande, a.guest_count, d.inscrits, x.auteur),
				b = bilan({ ...d.commande, nombre_invites: n }, d.grille, d.r.acompte);
			return {
				ressource: CT(d.commande.id),
				donnees: {
					order: CT(d.commande.id),
					guests_announced: n,
					current_plan: d.commande.forfait_nom,
					plan_to_take: b.cible && { name: b.cible.nom, price_xaf: b.cible.prix },
					quote_needed: b.surDevis,
				},
			};
		},
	),
	outil(
		"set_order_status",
		"Changer l'étape de production",
		"Change l'étape à la main : received (reçue), awaiting_assets (photo en attente), assets_received (photo reçue), in_production (montage en cours), draft_ready (brouillon prêt), completed (terminé). Les autres étapes suivent l'envoi au client, sa réponse et la publication.",
		{
			order: COMMANDE,
			status: z.enum(ETAPES_MANUELLES as [Production, ...Array<Production>]),
			note: z.string().max(1000).optional().describe("Note interne, jamais montrée au client."),
		},
		"modification",
		async (a, x) => {
			const { commande } = await evenementVivant(a.order);
			if (commande.production !== a.status) {
				await env.DB.batch(
					changerProduction(commande.id, a.status, x.auteur, { note: a.note ?? "" }),
				);
			} else if (a.note) {
				await noterCommande(commande.id, x.auteur, "Note", PRODUCTION[a.status], a.note).run();
			}
			return {
				ressource: CT(commande.id),
				donnees: { order: CT(commande.id), status: a.status, label: PRODUCTION[a.status] },
			};
		},
	),
	outil(
		"add_internal_note",
		"Ajouter une note interne",
		"Ajoute une note à l'historique d'une commande. Le client ne la voit jamais.",
		{ order: COMMANDE, note: z.string().trim().min(1).max(1000) },
		"modification",
		async (a, x) => {
			const { commande: c } = await dossierDe(a.order);
			await noterCommande(c.id, x.auteur, "Note", PRODUCTION[c.production], a.note).run();
			return { ressource: CT(c.id), donnees: { order: CT(c.id), saved: true } };
		},
	),
	outil(
		"prepare_client_message",
		"Préparer un message pour le client",
		"Donne le message « votre carton est prêt » et le lien WhatsApp qui l'ouvre. N'envoie rien : l'administrateur touche le lien pour l'envoyer.",
		{ order: COMMANDE },
		"lecture",
		async (a, x) => {
			const { e } = await atelierDe(a.order);
			return {
				ressource: CT(e.commande),
				donnees: {
					order: CT(e.commande),
					message: messagePret(e, x.origine),
					whatsapp_link: whatsappPret(e, x.origine),
					sent: false,
				},
			};
		},
	),

	// ---------- Paiements ----------
	outil(
		"list_payments",
		"Consulter les paiements",
		"Les paiements d'une période, du plus récent au plus ancien. status : pending (à confirmer), paid, failed, refunded, partially_refunded.",
		{
			from: DU,
			to: AU,
			status: z.enum(["pending", "paid", "failed", "refunded", "partially_refunded"]).optional(),
			page: PAGE,
		},
		"lecture",
		async (a) => {
			const page = a.page ?? 1;
			const { results } = await env.DB.prepare(
				`SELECT t.id, commande_id, titre, nature, t.extras, montant, statut, t.rembourse, prestataire, t.cree_le, confirme_le, COUNT(*) OVER () trouves
				FROM transactions t JOIN commandes c ON c.id = commande_id WHERE t.cree_le >= ? AND t.cree_le < ? AND (?3 = '' OR statut = ?3)
				ORDER BY t.id DESC LIMIT ${PAR_PAGE} OFFSET ?4`,
			)
				.bind(...periode(a), a.status ?? "", (page - 1) * PAR_PAGE)
				.all<{
					id: number;
					commande_id: number;
					titre: string;
					nature: keyof typeof NATURES;
					extras: string | null;
					montant: number;
					statut: string;
					rembourse: number;
					prestataire: string;
					cree_le: number;
					confirme_le: number | null;
					trouves: number;
				}>();
			const trouves = results[0]?.trouves ?? 0;
			return {
				donnees: {
					payments: results.map((t) => ({
						transaction_id: t.id,
						order: CT(t.commande_id),
						title: t.titre,
						kind: nomTransaction(t),
						amount_xaf: t.montant,
						status: t.statut,
						refunded_xaf: t.rembourse,
						provider: t.prestataire,
						created: quand(t.cree_le),
						confirmed: quand(t.confirme_le),
					})),
					...pagination({ trouves, page, pages: Math.max(1, Math.ceil(trouves / PAR_PAGE)) }),
				},
			};
		},
	),
	outil(
		"record_payment",
		"Noter un paiement reçu",
		"Note un paiement reçu hors ligne et active le forfait. Demande l'accord de l'administrateur. kind : l'un de ceux que get_order donne dans expected.",
		{ order: COMMANDE, kind: z.enum(["acompte", "total", "solde", "complement"]) },
		"sensible",
		async (a, x) => {
			const d = await evenementVivant(a.order),
				montant = await encaisserPrevu(d, a.kind, x.auteur);
			if (!montant) {
				throw new Refus("Ce paiement n'est pas attendu sur cette commande.");
			}
			return {
				ressource: CT(d.commande.id),
				donnees: { order: CT(d.commande.id), recorded_xaf: montant },
			};
		},
		async (a) => {
			const d = await evenementVivant(a.order),
				b = bilan(d.commande, d.grille, d.r.acompte),
				choix = b.choix.find((y) => y.nature === a.kind);
			if (!choix?.montant) {
				throw new Refus("Ce paiement n'est pas attendu sur cette commande.");
			}
			return `Noter ${fcfa(choix.montant)} comme reçus (${NATURES[choix.nature].toLowerCase()}) sur la commande ${CT(d.commande.id)}, « ${d.commande.titre} »${b.cible ? `, et activer le forfait ${b.cible.nom}` : ""}.`;
		},
	),
	outil(
		"refund_payment",
		"Noter un remboursement",
		"Note un remboursement déjà fait par l'administrateur : le site n'envoie pas d'argent. Demande toujours son accord. Tout rembourser retire le forfait : le carton n'est plus visible par les invités.",
		{
			order: COMMANDE,
			transaction_id: z.number().int().min(1),
			amount_xaf: z.number().int().min(1),
		},
		"sensible",
		async (a, x) => {
			const d = await dossierDe(a.order),
				t = d.transactions.find((y) => y.id === a.transaction_id),
				refus = t
					? await rembourserPartie(d, t, a.amount_xaf, x.auteur)
					: "Ce paiement n'est pas sur cette commande.";
			if (refus) {
				throw new Refus(refus);
			}
			return {
				ressource: CT(d.commande.id),
				donnees: { order: CT(d.commande.id), refunded_xaf: a.amount_xaf },
			};
		},
		async (a) => {
			const d = await dossierDe(a.order),
				t = d.transactions.find((y) => y.id === a.transaction_id);
			if (t?.extras) {
				throw new Refus(
					"Ce paiement règle une musique ou une vidéo : prenez refund_media_payment.",
				);
			}
			if (!t || (t.statut !== "paid" && t.statut !== "partially_refunded")) {
				throw new Refus("Ce paiement n'est pas remboursable sur cette commande.");
			}
			if (a.amount_xaf > t.montant - t.rembourse) {
				throw new Refus("Ce montant dépasse ce qui a été payé.");
			}
			return `Noter un remboursement de ${fcfa(a.amount_xaf)} sur les ${fcfa(t.montant)} payés pour la commande ${CT(d.commande.id)}, « ${d.commande.titre} ».`;
		},
	),
	outil(
		"offer_plan",
		"Offrir un forfait",
		"Accorde un forfait plus grand sans paiement. Demande l'accord de l'administrateur. plan : le code donné par list_plans.",
		{ order: COMMANDE, plan: z.string().max(30) },
		"sensible",
		async (a, x) => {
			const { d, f } = await offrable(a);
			await offrir(d.commande, f, x.auteur);
			return {
				ressource: CT(d.commande.id),
				donnees: { order: CT(d.commande.id), plan: f.nom, capacity: f.capacite },
			};
		},
		async (a) => {
			const { d, f } = await offrable(a);
			return `Offrir le forfait ${f.nom} (${fcfa(f.prix)}) à la commande ${CT(d.commande.id)}, « ${d.commande.titre} ».`;
		},
	),
	outil(
		"propose_quote",
		"Proposer un devis",
		"Propose un forfait sur mesure au-delà de la grille. Le client le voit et peut le payer. Demande l'accord de l'administrateur.",
		{
			order: COMMANDE,
			capacity: z.number().int().min(1).max(100_000),
			price_xaf: z.number().int().min(1).max(100_000_000),
		},
		"sensible",
		async (a, x) => {
			const d = await evenementVivant(a.order);
			if (!(await proposerDevis(d, a.capacity, a.price_xaf, x.auteur))) {
				throw new Refus("Indiquez plus d'invités que le forfait actuel.");
			}
			return {
				ressource: CT(d.commande.id),
				donnees: { order: CT(d.commande.id), capacity: a.capacity, price_xaf: a.price_xaf },
			};
		},
		async (a) => {
			const d = await evenementVivant(a.order);
			return `Proposer un devis de ${fcfa(a.price_xaf)} pour ${a.capacity} invités sur la commande ${CT(d.commande.id)}, « ${d.commande.titre} ».`;
		},
	),

	// ---------- Musique et vidéo, vendues à part ----------
	outil(
		"list_media_orders",
		"Musiques et vidéos commandées",
		"Les musiques personnalisées et invitations en vidéo commandées à part d'un carton. En cours : d'abord ce qui attend l'administrateur (prix à fixer, paiement à confirmer), puis ce qui est payé et reste à créer.",
		{
			status: z.enum(["in_progress", "sent", "all"]).optional(),
			kind: z.enum(["music", "video"]).optional(),
			page: PAGE,
		},
		"lecture",
		async (a) => {
			const l = await listerExtras(
				{ in_progress: "", sent: "envoyees", all: "toutes" }[a.status ?? "in_progress"],
				{
					page: a.page ?? 1,
					parPage: PAR_PAGE,
					genre: a.kind ? ({ music: "musique", video: "video" } as const)[a.kind] : "",
				},
			);
			return {
				donnees: {
					media_orders: l.lignes.map((x) => ({
						...direExtra(x),
						order: CT(x.commande_id),
						title: x.nom,
						event_date: x.date,
						client_id: x.client,
						client: x.prenom,
						payment_to_confirm: x.annonce > 0,
					})),
					...pagination(l),
				},
			};
		},
	),
	outil(
		"get_media_order",
		"Consulter une musique ou une vidéo",
		"Ce que le client demande, son numéro WhatsApp, le paiement, et les messages prêts à lui envoyer. N'envoie rien : l'administrateur touche le lien, et joint lui-même le fichier.",
		{ media_order_id: EXTRA },
		"lecture",
		async (a, c) => {
			const { d, x } = await extraDe(a.media_order_id),
				e = await env.DB.prepare(
					"SELECT code, date, type, (SELECT prenom FROM utilisateurs WHERE id = ?2) prenom FROM (SELECT 1) LEFT JOIN evenements ON evenements.id = ?1",
				)
					.bind(d.commande.evenement_id, d.commande.utilisateur_id)
					.first<{
						code: string | null;
						date: string | null;
						type: string | null;
						prenom: string | null;
					}>(),
				m = messagesExtra(
					x,
					{ prenom: e?.prenom ?? "", titre: d.commande.titre, code: e?.code },
					c.origine,
				),
				lien = (texte: string) => lienWhatsapp(numeroWhatsapp(x.whatsapp, ""), texte);
			return {
				ressource: CT(d.commande.id),
				donnees: {
					...direExtra(x),
					order: CT(d.commande.id),
					title: d.commande.titre,
					client_id: d.commande.utilisateur_id,
					client: e?.prenom ?? null,
					event_date: e?.date ?? null,
					event_type: e?.type ? (TYPES[e.type]?.nom ?? e.type) : null,
					client_request: x.souhaits,
					whatsapp: x.whatsapp,
					payment_to_confirm: !!annonceDe(d, x),
					messages: {
						price: x.prix ? lien(m.prix) : null,
						ready: lien(m.prete),
						free: lien(m.libre),
					},
					page: `${c.origine}/admin/musique-video/${x.id}`,
				},
			};
		},
	),
	outil(
		"update_media_order",
		"Faire avancer une musique ou une vidéo",
		"price_xaf fixe le prix (0 : offerte). action : start (création commencée), sent (envoyée au client), reopen (à refaire), cancel (annulée, si rien n'est payé). Le prix et l'annulation demandent l'accord de l'administrateur.",
		{
			media_order_id: EXTRA,
			price_xaf: z.number().int().min(0).max(MAX_PRIX).optional(),
			action: z.enum(["start", "sent", "reopen", "cancel"]).optional(),
		},
		"sensible",
		async (a, c) => {
			const { d, x } = await extraDe(a.media_order_id);
			if (a.price_xaf !== undefined && !(await fixerPrix(d, x, a.price_xaf, c.auteur))) {
				throw new Refus(PRIX_REFUSE);
			}
			if (
				a.action &&
				!(a.action === "cancel"
					? await annulerExtra(d, x, c.auteur)
					: await avancerExtra(x, GESTES[a.action], c.auteur))
			) {
				throw new Refus(
					a.action === "cancel"
						? "Cette commande est payée ou déjà terminée : elle ne s'annule plus."
						: "Cette commande est déjà à cette étape, annulée ou remboursée.",
				);
			}
			const { x: neuf } = await extraDe(x.id);
			return { ressource: CT(d.commande.id), donnees: direExtra(neuf) };
		},
		async (a) => {
			if ((a.price_xaf === undefined) === (a.action === undefined)) {
				throw new Refus("Donnez un prix, ou une action : une seule chose à la fois.");
			}
			const { d, x, nom } = await extraDe(a.media_order_id);
			if (a.action === "cancel") {
				return `Annuler cette commande : ${nom}, ${CT(d.commande.id)}.`;
			}
			return a.price_xaf === undefined
				? null
				: a.price_xaf
					? `Fixer à ${fcfa(a.price_xaf)} le prix de : ${nom}, ${CT(d.commande.id)}${x.prix ? ` (avant : ${fcfa(x.prix)})` : ""}. Le client le verra aussitôt.`
					: `Offrir cette commande : ${nom}, ${CT(d.commande.id)}. Le client n'aura rien à payer.`;
		},
	),
	outil(
		"record_media_payment",
		"Noter le paiement d'une musique ou d'une vidéo",
		"Note que l'argent est arrivé, hors ligne. Demande l'accord de l'administrateur. Si le client a annoncé un seul paiement pour les deux, les deux sont notées.",
		{ media_order_id: EXTRA },
		"sensible",
		async (a, c) => {
			const { d, x } = await extraDe(a.media_order_id),
				montant = await recevoirExtra(d, x, c.auteur);
			if (!montant) {
				throw new Refus("Aucun paiement n'est attendu pour cette commande.");
			}
			return {
				ressource: CT(d.commande.id),
				donnees: { media_order_id: x.id, recorded_xaf: montant },
			};
		},
		async (a) => {
			const { d, x } = await extraDe(a.media_order_id),
				achats = paiementAttendu(d, x);
			if (!achats) {
				throw new Refus("Aucun paiement n'est attendu pour cette commande.");
			}
			return `Noter ${fcfa(somme(achats))} comme reçus pour : ${nommer(achats.map((y) => y.genre))}, « ${d.commande.titre} », ${CT(d.commande.id)}.`;
		},
	),
	outil(
		"refund_media_payment",
		"Noter le remboursement d'une musique ou d'une vidéo",
		"Note un remboursement déjà fait par l'administrateur : le site n'envoie pas d'argent. Demande toujours son accord. Rendue en entier avant d'être envoyée, la commande s'annule.",
		{ media_order_id: EXTRA, amount_xaf: z.number().int().min(1) },
		"sensible",
		async (a, c) => {
			const { d, x } = await extraDe(a.media_order_id),
				refus = await rembourserExtra(d, x, a.amount_xaf, c.auteur);
			if (refus) {
				throw new Refus(refus);
			}
			return {
				ressource: CT(d.commande.id),
				donnees: { media_order_id: x.id, refunded_xaf: a.amount_xaf },
			};
		},
		async (a) => {
			const { d, x, nom } = await extraDe(a.media_order_id);
			if (a.amount_xaf > x.paye) {
				throw new Refus("Ce montant dépasse ce qui a été payé.");
			}
			return `Noter un remboursement de ${fcfa(a.amount_xaf)} sur les ${fcfa(x.paye)} payés pour : ${nom}, ${CT(d.commande.id)}.`;
		},
	),

	// ---------- Rapports ----------
	outil(
		"get_sales_report",
		"Rapport des ventes et statistiques",
		"Revenus d'une période (reçus, moins remboursés), par mois et par forfait ; musiques et vidéos vendues à part ; nouvelles commandes et clients ; types d'événements et premières pages les plus demandés.",
		{ from: DU, to: AU },
		"lecture",
		async (a) => {
			const p = periode(a),
				db = env.DB;
			const [mois, parForfait, types, modeles, extras, totaux] = await db.batch<
				Record<string, string | number>
			>([
				db
					.prepare(
						`SELECT strftime('%Y-%m', confirme_le / 1000, 'unixepoch', '+1 hour') month, COUNT(*) payments, SUM(montant) received_xaf, SUM(rembourse) refunded_xaf, SUM(montant - rembourse) net_xaf
						FROM transactions WHERE confirme_le >= ? AND confirme_le < ? AND statut IN ('paid', 'refunded', 'partially_refunded') GROUP BY 1 ORDER BY 1`,
					)
					.bind(...p),
				db
					.prepare(
						`SELECT forfait_nom plan, COUNT(*) orders, SUM(paye) net_paid_xaf, SUM(MAX(0, prix - paye - rembourse)) balance_due_xaf
						FROM commandes WHERE cree_le >= ? AND cree_le < ? GROUP BY 1 ORDER BY 2 DESC`,
					)
					.bind(...p),
				db
					.prepare(
						"SELECT type, COUNT(*) orders FROM commandes c JOIN evenements e ON e.id = evenement_id WHERE c.cree_le >= ? AND c.cree_le < ? GROUP BY 1 ORDER BY 2 DESC",
					)
					.bind(...p),
				db
					.prepare(
						"SELECT modele template, COUNT(*) orders FROM commandes c JOIN evenements e ON e.id = evenement_id WHERE c.cree_le >= ? AND c.cree_le < ? GROUP BY 1 ORDER BY 2 DESC LIMIT 10",
					)
					.bind(...p),
				db
					.prepare(
						"SELECT genre kind, COUNT(*) orders, SUM(production = 'envoyee') sent, SUM(paye) net_paid_xaf FROM extras WHERE cree_le >= ? AND cree_le < ? GROUP BY 1 ORDER BY 2 DESC",
					)
					.bind(...p),
				db
					.prepare(
						`SELECT (SELECT COUNT(*) FROM commandes WHERE cree_le >= ?1 AND cree_le < ?2) new_orders,
						(SELECT COUNT(*) FROM utilisateurs WHERE cree_le >= ?1 AND cree_le < ?2) new_clients,
						(SELECT COUNT(*) FROM utilisateurs) clients_total, (SELECT COUNT(*) FROM evenements) invitations_total,
						(SELECT COUNT(*) FROM evenements WHERE publie) invitations_published, (SELECT COALESCE(SUM(places), 0) FROM invites) guests_total,
						(SELECT COALESCE(SUM(montant), 0) FROM transactions WHERE statut = 'pending') pending_xaf`,
					)
					.bind(...p),
			]);
			return {
				donnees: {
					period: { from: a.from ?? null, to: a.to ?? null },
					net_revenue_xaf: mois.results.reduce((n, m) => n + Number(m["net_xaf"]), 0),
					by_month: mois.results,
					orders_by_plan: parForfait.results,
					events_by_type: types.results.map((t) => ({
						type: TYPES[String(t["type"])]?.nom ?? t["type"],
						orders: t["orders"],
					})),
					top_templates: modeles.results,
					media_orders: extras.results.map((x) => ({
						...x,
						kind: GENRES[x["kind"] as Genre].nom,
					})),
					totals: totaux.results[0],
				},
			};
		},
	),
	outil(
		"export_csv",
		"Préparer un export CSV",
		"Donne le lien d'un fichier CSV des commandes ou des paiements d'une période. L'administrateur l'ouvre sur le site, connecté à son compte.",
		{ what: z.enum(["orders", "payments"]), from: DU, to: AU },
		"lecture",
		async (a, x) => ({
			donnees: { download_link: lienExport(x, a), needs_admin_session: true },
		}),
	),

	// ---------- Réglages ----------
	outil(
		"list_plans",
		"Consulter les tarifs",
		"La grille tarifaire entière : code, nom, nombre d'invités, prix, ce que chaque forfait comprend, actif ou non. unlimited_guests : invités illimités.",
		{},
		"lecture",
		async () => ({ donnees: { plans: (await grilleEntiere()).map(decrire) } }),
	),
	outil(
		"update_plan",
		"Modifier un tarif",
		"Change le nom, le prix, les limites, les lignes montrées ou l'état d'un forfait. Demande l'accord de l'administrateur. Les commandes déjà payées gardent leur prix.",
		{
			plan: z.string().max(30).describe("Le code donné par list_plans."),
			name: z.string().trim().min(1).max(40).optional(),
			price_xaf: z.number().int().min(0).optional(),
			min_guests: z.number().int().min(1).optional(),
			max_guests: z.number().int().min(1).optional(),
			features: z.array(z.string().trim().min(1).max(200)).min(1).max(20).optional(),
			active: z.boolean().optional(),
		},
		"sensible",
		async (a) => {
			const { grille, neuf } = await tarif(a),
				fautes = Object.values(await ecrireForfait(grille, neuf));
			if (fautes.length) {
				throw new Refus(fautes.join(" "));
			}
			return { ressource: `Forfait ${neuf.nom}`, donnees: { plan: decrire(neuf) } };
		},
		async (a) => {
			const { ancien, neuf } = await tarif(a);
			return `Modifier le forfait ${ancien.nom}. ${ecarts(dire(ancien), dire(neuf))} Les commandes déjà payées gardent leur prix.`;
		},
	),
	outil(
		"get_settings",
		"Consulter les réglages",
		"Acompte demandé, façon de payer hors ligne, taille permise pour les photos, prix de la musique et de la vidéo vendues à part (null : prix sur demande).",
		{},
		"lecture",
		async () => {
			const r = await lireReglages();
			return {
				donnees: {
					deposit_percent: r.acompte,
					offline_payment_instructions: r.paiement,
					photo_max_mb: r.photo_max,
					music: direVente(r.ventes.musique),
					video: direVente(r.ventes.video),
				},
			};
		},
	),
	outil(
		"update_settings",
		"Modifier les réglages",
		"Change l'acompte, la façon de payer hors ligne, la taille des photos, ou le prix de la musique et de la vidéo vendues à part. Demande l'accord de l'administrateur : tous les clients voient ces réglages.",
		{
			deposit_percent: z.number().int().min(10).max(100).optional(),
			offline_payment_instructions: z.string().max(400).optional(),
			photo_max_mb: z.number().int().min(1).max(20).optional(),
			music_price_xaf: PRIX_VENTE,
			music_offered: z.boolean().optional().describe("Proposée aux clients."),
			video_price_xaf: PRIX_VENTE,
			video_offered: z.boolean().optional().describe("Proposée aux clients."),
		},
		"sensible",
		async (a) => {
			const fautes = Object.values(await ecrireReglages(await reglagesVoulus(a)));
			if (fautes.length) {
				throw new Refus(fautes.join(" "));
			}
			return { ressource: "Réglages", donnees: { saved: true } };
		},
		async (a) => {
			const avant = await lireReglages(),
				r = await reglagesVoulus(a);
			return `Modifier les réglages. ${ecarts(
				{
					Acompte: `${avant.acompte} %`,
					"Taille des photos": `${avant.photo_max} Mo`,
					"Paiement hors ligne": `« ${avant.paiement} »`,
					...direVentes(avant.ventes),
				},
				{
					Acompte: `${r.acompte} %`,
					"Taille des photos": `${r.photo_max} Mo`,
					"Paiement hors ligne": `« ${r.paiement} »`,
					...direVentes(r.ventes),
				},
			)} Tous les clients le verront.`;
		},
	),
];

const lienExport = (
	x: Contexte,
	a: { what: string; from?: string | undefined; to?: string | undefined },
) =>
	`${x.origine}/admin/export/${a.what === "orders" ? "commandes" : "paiements"}.csv?${new URLSearchParams({ du: a.from ?? "", au: a.to ?? "" })}`;
async function offrable(a: { order: string; plan: string }) {
	const d = await evenementVivant(a.order),
		f = d.grille.find((y) => y.code === a.plan && y.capacite > d.commande.capacite);
	if (!f) {
		throw new Refus(
			"Ce forfait n'est pas plus grand que celui en vigueur, ou n'est plus en vente.",
		);
	}
	return { d, f };
}
const decrire = (f: Forfait) => ({
	plan: f.code,
	name: f.nom,
	min_guests: f.min,
	max_guests: f.capacite,
	unlimited_guests: illimite(f.capacite),
	price_xaf: f.prix,
	tagline: f.contenu.accroche ?? "",
	features: f.contenu.points,
	corrections: f.contenu.corrections,
	active: f.actif,
});
const dire = (f: Forfait) => ({
	Nom: f.nom,
	Prix: fcfa(f.prix),
	Invités: tranche(f),
	État: f.actif ? "en vente" : "retiré de la vente",
	Comprend: `« ${f.contenu.points.join(" ; ")} »`,
});
/** Seulement ce qui change : l'administrateur doit voir d'un coup d'œil ce qu'il approuve. */
function ecarts(avant: Record<string, string>, apres: Record<string, string>): string {
	const l = Object.entries(apres).filter(([cle, v]) => avant[cle] !== v);
	if (!l.length) {
		throw new Refus("Rien ne change : ces valeurs sont déjà en place.");
	}
	return l.map(([cle, v]) => `${cle} : ${avant[cle]}, qui devient ${v}.`).join(" ");
}
async function tarif(a: {
	plan: string;
	name?: string | undefined;
	price_xaf?: number | undefined;
	min_guests?: number | undefined;
	max_guests?: number | undefined;
	features?: Array<string> | undefined;
	active?: boolean | undefined;
}) {
	const grille = await grilleEntiere(),
		ancien = grille.find((f) => f.code === a.plan);
	if (!ancien) {
		throw new Refus("Ce forfait n'existe pas.");
	}
	if (ancien.code === GRATUIT && a.price_xaf) {
		throw new Refus(`Le forfait ${ancien.nom} reste gratuit.`);
	}
	const neuf: Forfait = {
		...ancien,
		nom: a.name ?? ancien.nom,
		prix: a.price_xaf ?? ancien.prix,
		min: a.min_guests ?? ancien.min,
		capacite: a.max_guests ?? ancien.capacite,
		actif: a.active ?? ancien.actif,
		contenu: { ...ancien.contenu, points: a.features ?? ancien.contenu.points },
	};
	return { grille, ancien, neuf };
}
async function reglagesVoulus(a: {
	deposit_percent?: number | undefined;
	offline_payment_instructions?: string | undefined;
	photo_max_mb?: number | undefined;
	music_price_xaf?: number | null | undefined;
	music_offered?: boolean | undefined;
	video_price_xaf?: number | null | undefined;
	video_offered?: boolean | undefined;
}) {
	const r = await lireReglages(),
		{ musique, video } = r.ventes;
	return {
		...r,
		ventes: {
			musique: {
				...musique,
				prix: a.music_price_xaf === undefined ? musique.prix : a.music_price_xaf,
				actif: a.music_offered ?? musique.actif,
			},
			video: {
				...video,
				prix: a.video_price_xaf === undefined ? video.prix : a.video_price_xaf,
				actif: a.video_offered ?? video.actif,
			},
		},
		acompte: a.deposit_percent ?? r.acompte,
		paiement: a.offline_payment_instructions?.trim() ?? r.paiement,
		photo_max: a.photo_max_mb ?? r.photo_max,
	};
}
