/** Outils : musiques personnalisées, invitations vidéo et Pack Immersion. */
import { waitUntil } from "cloudflare:workers";
import { z } from "zod";
import { annoncer, messagesClient } from "../creations/avis.ts";
import type { AVIS_CLIENT } from "../creations/avis.ts";
import {
	annonce,
	annulerCreation,
	avancer,
	deviser,
	devisEn,
	ecrire,
	lireCreation,
	nomEvenement,
	noterEnvoi,
	recevoir,
	refusDevis,
	rembourserCreation,
	totalDe,
	trancher,
} from "../creations/base.ts";
import type { Acteur, Creation, Dossier, Proposition } from "../creations/base.ts";
import { bilanCreations, lireFiltres, listerCreations } from "../creations/liste.ts";
import type { Indicateur } from "../creations/liste.ts";
import {
	complexiteDe,
	COMPLEXITES,
	CORRECTIONS,
	ETAPES,
	ETATS_CORRECTION,
	exigences,
	FICHIERS,
	FORMATS_LIVRES,
	MAX_PRIX,
	MAX_TEXTE,
	OFFRES,
	resume,
	TOUTES_OFFRES,
} from "../creations/offres.ts";
import type { Etape, Genre, Offre, Vente } from "../creations/offres.ts";
import { Refus } from "../fichiers.ts";
import { fcfa, PAIEMENTS } from "../forfaits.ts";
import { JOUR, outil, PAGE, pagination, quand, RECHERCHE } from "./commun.ts";
import type { Contexte } from "./commun.ts";

const REFERENCE = z
		.string()
		.regex(/^CR-[A-Z2-9]{6}$/)
		.describe("Référence de la commande, comme CR-7KM4QX, donnée par list_media_orders."),
	SORTE = z.enum(["music", "video"]),
	LAQUELLE = SORTE.optional().describe("Pour un Pack Immersion : la musique ou la vidéo."),
	MOT = z.string().trim().max(MAX_TEXTE).optional();
const GENRE: Record<z.output<typeof SORTE>, Genre> = { music: "musique", video: "video" },
	KIND: Record<Genre, string> = { musique: "music", video: "video" },
	VUES: Record<string, Offre> = { music: "musique", video: "video", pack: "pack" },
	ETATS = {
		all: "",
		to_quote: "a_etablir",
		quote_sent: "en_attente",
		paid: "payees",
		in_production: "production",
		corrections: "corrections",
		client_review: "validation",
		to_deliver: "a_livrer",
		delivered: "livrees",
	} as const satisfies Record<string, Indicateur | "">,
	GESTES = {
		review: "under_review",
		wait_files: "awaiting_assets",
		files_received: "assets_received",
		start: "in_production",
		finalize: "final_version_ready",
		complete: "completed",
	} as const satisfies Record<string, Etape>;

async function creationDe(reference: string): Promise<Dossier> {
	const d = await lireCreation(reference);
	if (!d) {
		throw new Refus("Cette commande de musique ou de vidéo n'existe pas.");
	}
	return d;
}
function tacheDe(d: Dossier, sorte: z.output<typeof SORTE> | undefined) {
	const t = sorte
		? d.taches.find((x) => x.genre === GENRE[sorte])
		: d.taches.length === 1
			? d.taches[0]
			: undefined;
	if (!t) {
		throw new Refus("Dites laquelle des créations de cette commande : music ou video.");
	}
	return t;
}
const nommer = (c: Creation) => `${OFFRES[c.offre].nom}, ${c.noms}, ${c.reference}`;
const acteur = (x: Contexte): Acteur => ({ cote: "studio", nom: x.auteur });
const prevenir = (d: Dossier, quoi: keyof typeof AVIS_CLIENT, x: Contexte) =>
	waitUntil(annoncer(d.c, quoi, x.origine));
const direCreation = (c: Creation, etapes: Array<Etape>) => ({
	media_order: c.reference,
	offer: OFFRES[c.offre].nom,
	event: nomEvenement(c),
	names: c.noms,
	client: c.client,
	starting_price_xaf: c.prix_depart,
	agreed_price_xaf: c.prix,
	paid_xaf: c.paye,
	refunded_xaf: c.rembourse,
	balance_xaf: c.du,
	payment: PAIEMENTS[c.paiement],
	steps: etapes.map((e) => ETAPES[e]),
	created: quand(c.cree_le),
});
/** La réponse d'un outil qui vient de changer une commande. */
async function apres(d: Dossier, reste: Record<string, unknown> = {}) {
	const { c, taches } = await creationDe(d.c.reference);
	return {
		ressource: c.reference,
		donnees: {
			...direCreation(
				c,
				taches.map((t) => t.etape),
			),
			...reste,
		},
	};
}

interface Devis {
	lines: Array<{ kind: z.output<typeof SORTE>; name: string; price_xaf: number }>;
	music_corrections?: number | undefined;
	video_corrections?: number | undefined;
	comment?: string | undefined;
	delivery_date?: string | undefined;
}
const proposition = (d: Dossier, a: Devis): Proposition => ({
	lignes: a.lines.map((x) => ({ genre: GENRE[x.kind], nom: x.name, prix: x.price_xaf })),
	corrections: Object.fromEntries(
		d.taches.map((t) => [
			t.genre,
			(t.genre === "musique" ? a.music_corrections : a.video_corrections) ?? 1,
		]),
	),
	complexite: complexiteDe(d.taches.reduce((n, t) => n + exigences(t.genre, t.brief), 0)),
	commentaire: a.comment ?? "",
	livraison_le: a.delivery_date ?? "",
});
const paiementDe = (d: Dossier, id: number) => {
	const p = d.paiements.find((x) => x.id === id && x.confirme_le);
	if (!p) {
		throw new Refus("Ce paiement n'existe pas sur cette commande, ou n'a pas été reçu.");
	}
	return p;
};
const correctionDe = (d: Dossier, id: number) => {
	const k = d.corrections.find((x) => x.id === id && x.etat === "demandee");
	if (!k) {
		throw new Refus("Aucune demande de correction n'attend de réponse sous ce numéro.");
	}
	return k;
};
const DECISIONS = { accept: "acceptee", quote: "devis", decline: "refusee" } as const;

export const OUTILS_CREATIONS = [
	outil(
		"list_media_orders",
		"Musiques et vidéos commandées",
		"Les commandes de musique personnalisée, d'invitation vidéo et de Pack Immersion, avec ou sans carton. status to_quote : devis à établir ; quote_sent : le client doit répondre ; client_review : aperçu à valider ; to_deliver : version finale à envoyer. Donne aussi le nombre de commandes à chaque étape.",
		{
			status: z.enum(Object.keys(ETATS) as [keyof typeof ETATS]).optional(),
			offer: z.enum(["music", "video", "pack"]).optional(),
			query: RECHERCHE.describe("Référence, noms de l'événement ou client."),
			page: PAGE,
		},
		"lecture",
		async (a) => {
			const filtres = lireFiltres(
					(cle) =>
						({
							vue: a.offer ? VUES[a.offer] : "",
							etat: ETATS[a.status ?? "all"],
							q: a.query ?? "",
						})[cle],
				),
				[l, { comptes, recettes }] = await Promise.all([
					listerCreations(filtres, { page: a.page ?? 1, parPage: 25 }),
					bilanCreations(filtres.vue),
				]);
			return {
				donnees: {
					media_orders: l.lignes.map((x) => ({
						...direCreation(x, x.etapes.split(",") as Array<Etape>),
						payment_to_confirm: !!x.attente,
						something_new: !!x.nouveau_admin,
					})),
					counts: Object.fromEntries(
						Object.entries(ETATS).map(([cle, x]) => [cle, comptes[x || "recues"]]),
					),
					net_revenue_xaf: { music: recettes.musique, video: recettes.video },
					...pagination(l),
				},
			};
		},
	),
	outil(
		"get_media_order",
		"Consulter une musique ou une vidéo",
		"La demande complète du client, les devis, les paiements, les versions, les corrections, les échanges, et les messages WhatsApp prêts à envoyer. N'envoie rien : l'administrateur touche le lien, et joint lui-même le fichier.",
		{ media_order: REFERENCE },
		"lecture",
		async (a, x) => {
			const d = await creationDe(a.media_order),
				{ c } = d,
				m = messagesClient(d, x.origine);
			return {
				ressource: c.reference,
				donnees: {
					...direCreation(
						c,
						d.taches.map((t) => t.etape),
					),
					event_date: c.date || null,
					event_description: c.description,
					whatsapp: c.whatsapp,
					city: c.ville,
					invitation: d.carton?.code ?? null,
					estimated_delivery: c.livraison_le || null,
					payment_to_confirm_xaf: annonce(d)?.montant ?? null,
					creations: d.taches.map((t) => {
						const versions = d.versions.filter((v) => v.tache_id === t.id);
						return {
							kind: KIND[t.genre],
							step: ETAPES[t.etape],
							client_files: FICHIERS[t.fichiers],
							request: Object.fromEntries(resume(t.genre, t.brief)),
							complexity_hint: COMPLEXITES[complexiteDe(exigences(t.genre, t.brief))],
							corrections_included: t.corrections,
							delivery_formats: FORMATS_LIVRES[t.genre],
							versions: versions.map((v) => ({
								version: v.numero,
								final: !!v.finale,
								formats: v.formats,
								client_answer: v.avis,
								sent: quand(v.envoye_le),
							})),
							corrections: d.corrections.flatMap((k) =>
								k.tache_id === t.id
									? [
											{
												correction_id: k.id,
												type: CORRECTIONS[k.type].nom,
												request: k.demande,
												status: ETATS_CORRECTION[k.etat],
											},
										]
									: [],
							),
							messages: {
								preview: m.apercu(t, (versions[0]?.numero ?? 0) + 1),
								final: m.finale(t),
							},
						};
					}),
					quotes: d.devis.map((q) => ({
						version: q.version,
						status: q.etat,
						total_xaf: q.total,
						lines: q.lignes.map((y) => ({ kind: KIND[y.genre], name: y.nom, price_xaf: y.prix })),
						client_note: q.motif,
					})),
					payments: d.paiements.map((p) => ({
						payment_id: p.id,
						amount_xaf: p.montant,
						refunded_xaf: p.rembourse,
						status: p.statut,
						provider: p.prestataire,
						confirmed: quand(p.confirme_le),
					})),
					history: d.journal.slice(-30).map((y) => ({
						at: quand(y.le),
						by: y.auteur,
						type: y.nature,
						text: y.texte,
					})),
					messages: { quote: m.devis, pay: m.payer, files: m.fichiers, free: m.libre },
					page: `${x.origine}/admin/creations/${c.reference}`,
				},
			};
		},
	),
	outil(
		"send_media_quote",
		"Envoyer un devis de musique ou de vidéo",
		"Prépare le devis d'une commande et l'envoie au client, après l'accord de l'administrateur. Un devis envoyé mais pas encore accepté est remplacé ; un devis déjà accepté reste la référence tant que le client n'accepte pas la révision. N'inventez pas de supplément : le prix vient de l'administrateur. draft : garde un brouillon, sans rien envoyer.",
		{
			media_order: REFERENCE,
			lines: z
				.array(
					z.object({
						kind: SORTE,
						name: z.string().trim().min(1).max(120),
						price_xaf: z.number().int().min(0).max(MAX_PRIX),
					}),
				)
				.min(1)
				.max(20),
			music_corrections: z.number().int().min(0).max(20).optional().describe("Comprises. 1 sinon."),
			video_corrections: z.number().int().min(0).max(20).optional().describe("Comprises. 1 sinon."),
			comment: MOT.describe("Lu par le client."),
			delivery_date: JOUR.optional(),
			draft: z.boolean().optional(),
		},
		"sensible",
		async (a, x) => {
			const d = await creationDe(a.media_order),
				refus = await deviser(d, proposition(d, a), !a.draft, acteur(x));
			if (refus) {
				throw new Refus(refus);
			}
			if (!a.draft) {
				prevenir(d, "devis", x);
			}
			return apres(d, { quote: a.draft ? "brouillon" : "envoyé" });
		},
		async (a) => {
			const d = await creationDe(a.media_order),
				p = proposition(d, a),
				refus = refusDevis(d, p);
			if (refus) {
				throw new Refus(refus);
			}
			const total = totalDe(p.lignes),
				accepte = devisEn(d, "accepte");
			return a.draft
				? null
				: `Envoyer un devis de ${total ? fcfa(total) : "0 FCFA (offert)"} pour : ${nommer(d.c)}. ${p.lignes.map((y) => `${y.nom} ${fcfa(y.prix)}`).join(", ")}. Corrections comprises : ${d.taches.map((t) => `${OFFRES[t.genre].nom.toLowerCase()} ${p.corrections[t.genre]}`).join(", ")}.${p.livraison_le ? ` Livraison estimée : ${p.livraison_le}.` : ""}${p.commentaire ? ` Commentaire : « ${p.commentaire} ».` : ""}${accepte ? ` Il remplacera, si le client l'accepte, le devis de ${fcfa(accepte.total)}.` : ""}`;
		},
	),
	outil(
		"update_media_order",
		"Faire avancer une musique ou une vidéo",
		"action : review (à l'étude), wait_files (fichiers demandés au client), files_received, start (création commencée), finalize (version finale en préparation), complete (terminée), cancel (annule toute la commande, si rien n'est payé, après l'accord de l'administrateur).",
		{
			media_order: REFERENCE,
			kind: LAQUELLE,
			action: z.enum([...(Object.keys(GESTES) as [keyof typeof GESTES]), "cancel"]),
		},
		"sensible",
		async (a, x) => {
			const d = await creationDe(a.media_order);
			if (a.action === "cancel") {
				if (!(await annulerCreation(d, acteur(x)))) {
					throw new Refus("Cette commande est payée ou déjà terminée : elle ne s'annule plus.");
				}
				prevenir(d, "annulee", x);
				return apres(d);
			}
			const t = tacheDe(d, a.kind);
			if (!(await avancer(d, t, GESTES[a.action], acteur(x)))) {
				throw new Refus(
					"Impossible : cette création est déjà à cette étape, ou la commande n'est pas payée.",
				);
			}
			if (a.action === "start" || a.action === "wait_files") {
				prevenir(d, a.action === "start" ? "creation" : "fichiers", x);
			}
			return apres(d);
		},
		async (a) => {
			const d = await creationDe(a.media_order);
			return a.action === "cancel" ? `Annuler cette commande : ${nommer(d.c)}.` : null;
		},
	),
	outil(
		"record_media_delivery",
		"Noter un aperçu ou une livraison",
		"À utiliser après que l'administrateur a lui-même envoyé le fichier sur WhatsApp : le site ne transporte ni musique ni vidéo. Le client est alors invité à donner son avis. final demande au moins un format, et que tout soit payé.",
		{
			media_order: REFERENCE,
			kind: LAQUELLE,
			final: z.boolean().optional(),
			formats: z.array(z.string().max(40)).max(4).optional().describe("Voir delivery_formats."),
			comment: MOT.describe("Lu par le client."),
		},
		"sensible",
		async (a, x) => {
			const d = await creationDe(a.media_order),
				t = tacheDe(d, a.kind),
				refus = await noterEnvoi(
					d,
					t,
					{
						finale: !!a.final,
						formats: FORMATS_LIVRES[t.genre].filter((y) => a.final && a.formats?.includes(y)),
						commentaire: a.comment ?? "",
					},
					acteur(x),
				);
			if (refus) {
				throw new Refus(refus);
			}
			prevenir(d, a.final ? "finale" : "apercu", x);
			return apres(d);
		},
		async (a) => {
			const d = await creationDe(a.media_order),
				t = tacheDe(d, a.kind);
			return `Noter que vous avez envoyé ${a.final ? "la version finale" : "un aperçu"} sur WhatsApp : ${OFFRES[t.genre].nom.toLowerCase()}, ${d.c.noms}, ${d.c.reference}${a.final ? ` (${(a.formats ?? []).join(", ")})` : ""}. Le client en sera prévenu.`;
		},
	),
	outil(
		"answer_media_correction",
		"Répondre à une demande de correction",
		"Pour une correction qui n'est pas comprise dans le devis. accept : sans supplément ; quote : un devis révisé suivra (send_media_quote) ; decline : non retenue. Demande l'accord de l'administrateur.",
		{
			media_order: REFERENCE,
			correction_id: z.number().int().min(1),
			decision: z.enum(["accept", "quote", "decline"]),
			answer: MOT.describe("Lu par le client."),
		},
		"sensible",
		async (a, x) => {
			const d = await creationDe(a.media_order),
				k = correctionDe(d, a.correction_id);
			if (!(await trancher(d, k, DECISIONS[a.decision], a.answer ?? "", acteur(x)))) {
				throw new Refus("Cette demande a déjà reçu une réponse.");
			}
			prevenir(d, "correction", x);
			return apres(d);
		},
		async (a) => {
			const d = await creationDe(a.media_order),
				k = correctionDe(d, a.correction_id);
			return `${{ accept: "Accepter sans supplément", quote: "Proposer un devis pour", decline: "Ne pas retenir" }[a.decision]} la correction « ${k.demande.slice(0, 200)} » : ${nommer(d.c)}.${a.answer ? ` Réponse : « ${a.answer} ».` : ""}`;
		},
	),
	outil(
		"add_media_note",
		"Ajouter une note interne à une musique ou une vidéo",
		"Une note que le client ne voit jamais.",
		{ media_order: REFERENCE, note: z.string().trim().min(1).max(MAX_TEXTE) },
		"modification",
		async (a, x) => {
			const d = await creationDe(a.media_order);
			await ecrire(d, acteur(x), a.note, "note");
			return apres(d);
		},
	),
	outil(
		"record_media_payment",
		"Noter le paiement d'une musique ou d'une vidéo",
		"Note que l'argent est arrivé, hors ligne : tout ce que le client doit encore sur le devis accepté. Demande l'accord de l'administrateur.",
		{ media_order: REFERENCE },
		"sensible",
		async (a, x) => {
			const d = await creationDe(a.media_order),
				p = await recevoir(d, acteur(x));
			if (!p) {
				throw new Refus("Aucun paiement n'est attendu pour cette commande.");
			}
			prevenir(d, "paiement", x);
			return apres(d, { recorded_xaf: p.montant });
		},
		async (a) => {
			const d = await creationDe(a.media_order);
			if (!d.c.du) {
				throw new Refus("Aucun paiement n'est attendu pour cette commande.");
			}
			return `Noter ${fcfa(annonce(d)?.montant ?? d.c.du)} comme reçus pour : ${nommer(d.c)}.`;
		},
	),
	outil(
		"refund_media_payment",
		"Noter le remboursement d'une musique ou d'une vidéo",
		"Note un remboursement déjà fait par l'administrateur : le site n'envoie pas d'argent. Demande toujours son accord. Rendue en entier avant d'être livrée, la commande s'arrête.",
		{
			media_order: REFERENCE,
			payment_id: z.number().int().min(1).describe("Donné par get_media_order."),
			amount_xaf: z.number().int().min(1),
		},
		"sensible",
		async (a, x) => {
			const d = await creationDe(a.media_order),
				refus = await rembourserCreation(d, paiementDe(d, a.payment_id), a.amount_xaf, acteur(x));
			if (refus) {
				throw new Refus(refus);
			}
			prevenir(d, "remboursement", x);
			return apres(d, { refunded_now_xaf: a.amount_xaf });
		},
		async (a) => {
			const d = await creationDe(a.media_order),
				p = paiementDe(d, a.payment_id);
			if (a.amount_xaf > p.montant - p.rembourse) {
				throw new Refus("Ce montant dépasse ce qui a été payé.");
			}
			return `Noter un remboursement de ${fcfa(a.amount_xaf)} sur un paiement de ${fcfa(p.montant)} : ${nommer(d.c)}.`;
		},
	),
];

// ---------- Prix de départ, dans get_settings et update_settings ----------

const PRIX = z.number().int().min(1).max(MAX_PRIX).optional().describe("Prix « à partir de »."),
	PROPOSEE = z.boolean().optional().describe("Proposée aux clients.");
export const CHAMPS_VENTE = {
	music_price_xaf: PRIX,
	music_offered: PROPOSEE,
	video_price_xaf: PRIX,
	video_offered: PROPOSEE,
	pack_price_xaf: PRIX,
	pack_offered: PROPOSEE,
};
type VenteVoulue = z.output<z.ZodObject<typeof CHAMPS_VENTE>>;
export const venteVoulue = (v: Vente, a: VenteVoulue): Vente => ({
	musique: {
		prix: a.music_price_xaf ?? v.musique.prix,
		actif: a.music_offered ?? v.musique.actif,
	},
	video: { prix: a.video_price_xaf ?? v.video.prix, actif: a.video_offered ?? v.video.actif },
	pack: { prix: a.pack_price_xaf ?? v.pack.prix, actif: a.pack_offered ?? v.pack.actif },
});
export const direVentes = (v: Vente): Record<string, string> =>
	Object.fromEntries(
		TOUTES_OFFRES.map((o) => [
			OFFRES[o].nom,
			`à partir de ${fcfa(v[o].prix)}, ${v[o].actif ? "proposé aux clients" : "retiré"}`,
		]),
	);
export const venteLisible = (v: Vente) => ({
	music: { starting_price_xaf: v.musique.prix, offered: v.musique.actif },
	video: { starting_price_xaf: v.video.prix, offered: v.video.actif },
	pack: { starting_price_xaf: v.pack.prix, offered: v.pack.actif },
});
