/** Outils : la liste des invités d'un carton, leurs réponses et leurs QR codes. Les règles du forfait s'appliquent. */
import { env } from "cloudflare:workers";
import { z } from "zod";
import { noterCommande } from "../commandes.ts";
import { STATS } from "../evenements.tsx";
import { Refus } from "../fichiers.ts";
import { DROITS, peut } from "../forfaits.ts";
import type { Droit } from "../forfaits.ts";
import {
	changerInvite,
	compterPersonnes,
	doublon,
	inscrire,
	lireReponse,
	nouveaux,
	SEUL,
} from "../invites.ts";
import { sansAccents } from "../modele.ts";
import type { Invite, Stats } from "../modele.ts";
import { lireInvite, lireListe } from "../saisie.ts";
import { lirePlan } from "../tables.tsx";
import type { Atelier } from "../versions.ts";
import { atelierDe, COMMANDE, CT, outil, PAGE, pagination, quand, RECHERCHE } from "./commun.ts";

const PAR_PAGE = 50;
const INVITE = z.number().int().min(1).describe("Numéro de l'invité, donné par search_guests.");
const FILTRES = {
	yes: "reponse = 'oui'",
	no: "reponse = 'non'",
	waiting: "reponse = 'attente'",
	companions: "places > 1",
	arrived: "arrives > 0",
};
const REPONSES = { oui: "yes", non: "no", attente: "waiting" } as const;

async function carton(saisie: string, ...droits: Array<Droit>): Promise<Atelier["e"]> {
	const { e } = await atelierDe(saisie);
	for (const d of droits) {
		if (!peut(e, d)) {
			throw new Refus(`Le forfait ${e.forfait_nom} ne comprend pas « ${DROITS[d]} ».`);
		}
	}
	return e;
}
async function inviteDe(e: Atelier["e"], id: number): Promise<Invite> {
	const i = await env.DB.prepare("SELECT * FROM invites WHERE id = ? AND evenement_id = ?")
		.bind(id, e.id)
		.first<Invite>();
	if (!i) {
		throw new Refus("Cet invité n'est pas dans la liste de ce carton.");
	}
	return i;
}
const plein = async (e: Atelier["e"]) => {
	const n = await env.DB.prepare(
		"SELECT COALESCE(SUM(places), 0) n FROM invites WHERE evenement_id = ?",
	)
		.bind(e.id)
		.first<number>("n");
	return `Le forfait ${e.forfait_nom} permet ${e.capacite} personnes et la liste en compte ${n}. Rien n'a été ajouté.`;
};
const NOTE = "Liste des invités";

export const OUTILS_INVITES = [
	outil(
		"search_guests",
		"Chercher des invités",
		"Les invités d'un carton : réponse, places, table, arrivées. filter : yes, no, waiting, companions (invitations pour plusieurs personnes), arrived. Les numéros de téléphone ne sont donnés que si with_phone est vrai : ne les demandez qu'en cas de besoin.",
		{
			order: COMMANDE,
			query: RECHERCHE,
			filter: z.enum(["yes", "no", "waiting", "companions", "arrived"]).optional(),
			with_phone: z.boolean().optional(),
			page: PAGE,
		},
		"lecture",
		async (a) => {
			const e = await carton(a.order),
				page = a.page ?? 1;
			const { results } = await env.DB.prepare(
				`SELECT *, COUNT(*) OVER () trouves FROM invites WHERE evenement_id = ? AND instr(cherche, ?) AND ${a.filter ? FILTRES[a.filter] : "1"}
				ORDER BY nom COLLATE NOCASE LIMIT ${PAR_PAGE} OFFSET ?`,
			)
				.bind(e.id, sansAccents((a.query ?? "").trim().slice(0, 60)), (page - 1) * PAR_PAGE)
				.all<Invite & { trouves: number }>();
			const trouves = results[0]?.trouves ?? 0;
			return {
				ressource: CT(e.commande),
				donnees: {
					order: CT(e.commande),
					guests: results.map((i) => ({
						guest_id: i.id,
						name: i.nom,
						...(a.with_phone && { phone: i.telephone }),
						seats: i.places,
						table: i.numero_table,
						answer: REPONSES[i.reponse],
						attending: i.presents,
						arrived: i.arrives,
						message: i.message,
						answered: quand(i.repondu_le),
					})),
					...pagination({ trouves, page, pages: Math.max(1, Math.ceil(trouves / PAR_PAGE)) }),
				},
			};
		},
	),
	outil(
		"get_rsvp_summary",
		"Suivi des réponses",
		"Le compte des invitations, des réponses, des accompagnateurs et des arrivées d'un carton.",
		{ order: COMMANDE },
		"lecture",
		async (a) => {
			const e = await carton(a.order),
				s = (await env.DB.prepare(`SELECT ${STATS} FROM invites i WHERE evenement_id = ?`)
					.bind(e.id)
					.first<Stats>())!;
			return {
				ressource: CT(e.commande),
				donnees: {
					order: CT(e.commande),
					invitations: s.total,
					people: s.inscrits,
					companions: s.inscrits - s.total,
					capacity: e.capacite,
					yes: s.oui,
					no: s.non,
					waiting: s.attente,
					people_attending: s.personnes,
					people_arrived: s.arrives,
					not_sent_yet: s.a_envoyer,
				},
			};
		},
	),
	outil(
		"get_seating_plan",
		"Consulter le plan de table",
		"Les tables d'un carton, les invités placés à chacune, les places libres et ceux qui n'ont pas de table. Une invitation refusée ne prend pas de place. Pour placer quelqu'un : update_guest.",
		{ order: COMMANDE },
		"lecture",
		async (a) => {
			const e = await carton(a.order, "gestion_avancee"),
				p = JSON.parse(await lirePlan(e.id)) as {
					visibles: number;
					tables: Array<[number, string, number, number]>;
					invites: Array<[number, string, number, string, number, number | null]>;
				},
				places = new Map<number | null, Array<{ guest_id: number; name: string; seats: number }>>();
			for (const [id, nom, prevues, reponse, presents, table] of p.invites) {
				if (reponse !== "non") {
					const l = places.get(table) ?? [];
					l.push({ guest_id: id, name: nom, seats: reponse === "oui" ? presents : prevues });
					places.set(table, l);
				}
			}
			return {
				ressource: CT(e.commande),
				donnees: {
					order: CT(e.commande),
					guests_see_their_table: !!p.visibles,
					tables: p.tables.map(([id, nom, capacite, reservee]) => {
						const l = places.get(id) ?? [];
						return {
							name: nom,
							seats: capacite,
							free: capacite - l.reduce((n, i) => n + i.seats, 0),
							reserved: !!reservee,
							guests: l,
						};
					}),
					unseated: places.get(null) ?? [],
				},
			};
		},
	),
	outil(
		"add_guest",
		"Ajouter un invité",
		"Ajoute un invité. Refusé s'il est déjà dans la liste ou si le forfait est plein.",
		{
			order: COMMANDE,
			name: z.string().trim().min(1).max(100),
			phone: z.string().max(30).optional(),
			seats: z.number().int().min(1).max(20).optional(),
			table: z.string().max(40).optional(),
		},
		"modification",
		async (a, x) => {
			const e = await carton(a.order, "liste"),
				{ i, erreurs } = lireInvite(
					a.name,
					a.phone ?? "",
					String(a.seats ?? 1),
					a.table ?? "",
					e.indicatif,
				),
				fautes = Object.values(erreurs);
			if (i.places > 1 && !peut(e, "accompagnateurs")) {
				fautes.push(SEUL);
			}
			if (fautes.length) {
				throw new Refus(fautes.join(" "));
			}
			const deja = await doublon(e.id, i);
			if (deja) {
				throw new Refus(`${deja} est déjà dans la liste.`);
			}
			if (!(await inscrire(e.id, [i]))) {
				throw new Refus(await plein(e));
			}
			await noterCommande(e.commande, x.auteur, NOTE, `${i.nom} ajouté(e)`).run();
			return {
				ressource: CT(e.commande),
				donnees: { order: CT(e.commande), added: i.nom, seats: i.places },
			};
		},
	),
	outil(
		"update_guest",
		"Modifier un invité",
		"Change le nom, le téléphone, les places, la table ou la réponse d'un invité. answer : waiting, no, ou yes avec attending (nombre de personnes présentes).",
		{
			order: COMMANDE,
			guest_id: INVITE,
			name: z.string().trim().min(1).max(100).optional(),
			phone: z.string().max(30).optional(),
			seats: z.number().int().min(1).max(20).optional(),
			table: z.string().max(40).optional(),
			answer: z.enum(["yes", "no", "waiting"]).optional(),
			attending: z.number().int().min(1).max(20).optional(),
		},
		"modification",
		async (a, x) => {
			const e = await carton(a.order, "liste"),
				ancien = await inviteDe(e, a.guest_id),
				{ i, erreurs } = lireInvite(
					a.name ?? ancien.nom,
					a.phone ?? ancien.telephone,
					String(a.seats ?? ancien.places),
					a.table ?? ancien.numero_table,
					e.indicatif,
				),
				fautes = Object.values(erreurs);
			if (i.places > 1 && i.places > ancien.places && !peut(e, "accompagnateurs")) {
				fautes.push(SEUL);
			}
			if (fautes.length) {
				throw new Refus(fautes.join(" "));
			}
			const deja = await doublon(e.id, i, ancien.id);
			if (deja) {
				throw new Refus(`${deja} est déjà dans la liste.`);
			}
			const choix =
				a.answer === "yes" || (!a.answer && ancien.reponse === "oui")
					? String(a.attending ?? (ancien.presents || i.places))
					: a.answer
						? { no: "non", waiting: "attente" }[a.answer]
						: ancien.reponse;
			if (!(await changerInvite(ancien, i, lireReponse(choix, i.places)))) {
				throw new Refus(await plein(e));
			}
			await noterCommande(e.commande, x.auteur, NOTE, `${i.nom} modifié(e)`).run();
			return {
				ressource: CT(e.commande),
				donnees: { order: CT(e.commande), guest_id: ancien.id, updated: true },
			};
		},
	),
	outil(
		"delete_guest",
		"Supprimer un invité",
		"Supprime un invité et sa réponse, pour de bon : son lien ne marche plus. Demande toujours l'accord de l'administrateur.",
		{ order: COMMANDE, guest_id: INVITE },
		"sensible",
		async (a, x) => {
			const e = await carton(a.order),
				i = await inviteDe(e, a.guest_id);
			await env.DB.batch([
				env.DB.prepare("DELETE FROM invites WHERE id = ? AND evenement_id = ?").bind(i.id, e.id),
				noterCommande(e.commande, x.auteur, NOTE, `${i.nom} supprimé(e)`),
			]);
			return {
				ressource: CT(e.commande),
				donnees: { order: CT(e.commande), guest_id: i.id, deleted: true },
			};
		},
		async (a) => {
			const e = await carton(a.order),
				i = await inviteDe(e, a.guest_id);
			return `Supprimer définitivement ${i.nom} de la liste du carton « ${e.titre} » (${CT(e.commande)}), avec sa réponse. Son lien ne marchera plus.`;
		},
	),
	outil(
		"import_guests",
		"Importer une liste d'invités",
		"Ajoute plusieurs invités d'un coup. list : une ligne par invité, « nom ; téléphone ; places ; table », seul le nom est obligatoire. Les personnes déjà présentes sont ignorées. Si une ligne est fausse ou si le forfait est dépassé, rien n'est ajouté.",
		{ order: COMMANDE, list: z.string().min(1).max(200_000) },
		"modification",
		async (a, x) => {
			const e = await carton(a.order, "liste", "import_export"),
				{ invites: lus, erreurs } = lireListe(a.list, e.indicatif);
			if (lus.some((i) => i.places > 1) && !peut(e, "accompagnateurs")) {
				erreurs.push(SEUL);
			}
			if (erreurs.length) {
				throw new Refus(erreurs.slice(0, 20).join(" "));
			}
			const invites = await nouveaux(e.id, lus);
			if (invites.length) {
				if (!(await inscrire(e.id, invites))) {
					throw new Refus(await plein(e));
				}
				await noterCommande(
					e.commande,
					x.auteur,
					NOTE,
					`${invites.length} invitation(s) importée(s)`,
				).run();
			}
			return {
				ressource: CT(e.commande),
				donnees: {
					order: CT(e.commande),
					added: invites.length,
					people_added: compterPersonnes(invites),
					already_listed: lus.length - invites.length,
				},
			};
		},
	),
	outil(
		"export_guests",
		"Exporter la liste des invités",
		"Donne le lien du fichier CSV de la liste, avec les réponses. L'administrateur l'ouvre sur le site, connecté à son compte.",
		{ order: COMMANDE },
		"lecture",
		async (a, x) => {
			const e = await carton(a.order, "import_export");
			return {
				ressource: CT(e.commande),
				donnees: {
					order: CT(e.commande),
					download_link: `${x.origine}/admin/export/invites/${e.code}.csv`,
					needs_admin_session: true,
				},
			};
		},
	),
	outil(
		"get_guest_qr_codes",
		"QR codes des invités",
		"Donne la page des QR codes d'un carton, à imprimer ou à télécharger. L'administrateur l'ouvre sur le site. Chaque invité a aussi le sien sur son carton.",
		{ order: COMMANDE, guest_id: INVITE.optional() },
		"lecture",
		async (a, x) => {
			const e = await carton(a.order, "qr_invites"),
				i = a.guest_id ? await inviteDe(e, a.guest_id) : null,
				lien = `${x.origine}/admin/export/qr/${e.code}`;
			return {
				ressource: CT(e.commande),
				donnees: {
					order: CT(e.commande),
					guest: i && { guest_id: i.id, name: i.nom },
					page: i ? `${lien}?invite=${i.id}` : lien,
					needs_admin_session: true,
				},
			};
		},
	),
];
