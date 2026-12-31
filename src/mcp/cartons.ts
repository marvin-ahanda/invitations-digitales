/** Outils : cartons, versions, couvertures, galeries, bibliothèque et production. */
import { env } from "cloudflare:workers";
import { z } from "zod";
import {
	ajouterFichier,
	archiverFichier,
	cartonDe,
	chercherFichiers,
	effacerFichier,
	exigerFichier,
	modifierFichier,
} from "../bibliotheque.tsx";
import type { Range } from "../bibliotheque.tsx";
import { ECRITURES } from "../ecritures.ts";
import { COLONNES_FICHIER, POIDS_MAX, Refus } from "../fichiers.ts";
import type { Fichier } from "../fichiers.ts";
import { PAIEMENTS, peut, PRODUCTION } from "../forfaits.ts";
import type { Production } from "../forfaits.ts";
import {
	enlever,
	MAX_TITRE,
	ordonner,
	placer,
	PLACES,
	PLEINE,
	TITRE_GALERIE,
} from "../galerie.tsx";
import type { Places } from "../galerie.tsx";
import { examiner } from "../images.ts";
import { COULEURS, FUSEAUX, programme, SAISIS, ton, TYPES } from "../modele.ts";
import { FAMILLES, INFORMATIONS, nomPolice } from "../polices.ts";
import { lireOuverture, CLES } from "../ouvertures/index.tsx";
import { lireEvenement } from "../saisie.ts";
import type { Formulaire } from "../saisie.ts";
import { chercherProductions, presenter } from "../studio.tsx";
import {
	AMBIANCES,
	APPARITIONS,
	CADRES,
	DISPOSITIONS,
	ecrireStyle,
	ecrits,
	LIBRES,
	lireStyle,
	MAX_GRAND_TITRE,
	MAX_TEMOIGNAGES,
	MAX_TEXTE_RUBRIQUE,
	MAX_TITRE_RUBRIQUE,
	nettoyer,
	ORIGINE,
	PALETTES,
	PRESENTATIONS,
	resumeStyle,
	RUBRIQUES,
	TEMOIN,
} from "../style.ts";
import type { Style } from "../style.ts";
import { CATALOGUE } from "../premiere/modeles/catalogue.ts";
import { clePremiere, MODELES, nomModele } from "../themes.ts";
import {
	abandonner,
	brouillonDe,
	exigerDroit,
	fondre,
	MAX_MOT,
	modifierBrouillon,
	poserCouverture,
	prendreFichier,
	presenteeDe,
	publier,
	restaurer,
	STATUTS,
	travail,
	version,
} from "../versions.ts";
import type { Atelier, Contenu } from "../versions.ts";
import { nomsChanges } from "../vues/studio.tsx";
import {
	atelierDe,
	COMMANDE,
	CT,
	oui,
	outil,
	PAGE,
	pagination,
	quand,
	RECHERCHE,
	studioDe,
} from "./commun.ts";
import type { Contexte, Resultat } from "./commun.ts";

const IMAGE = z
	.string()
	.regex(/^[a-z0-9]{16}$/)
	.describe("Identifiant d'un fichier (16 caractères), donné par search_admin_assets.");
const VOIR = z.boolean().optional().describe("Joindre l'image en petit pour la regarder.");
const VERSION = z.number().int().min(1).describe("Numéro de version, donné par list_versions.");

/** Une liste de choix, pour un assistant : l'identifiant et le nom. */
const choix = (x: Record<string, { nom: string } | string>) =>
	Object.entries(x).map(([id, v]) => ({ id, name: typeof v === "string" ? v : v.nom }));
const parmi = (x: object, description: string) =>
	z
		.enum(["", ...Object.keys(x)])
		.optional()
		.describe(`${description} Vide : comme la première page.`);
const TEINTE = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const styleLisible = (s: Style) => ({
	palette: s.palette,
	custom_colors: s.couleurs && {
		background: s.couleurs.fond,
		text: s.couleurs.encre,
		accent: s.couleurs.accent,
	},
	font: s.ecriture,
	large_text: s.grand,
	entrance: s.apparition,
	floating: s.ambiance,
	photo_layout: s.disposition,
	photo_frame: s.cadre,
	section_look: s.presentation,
	sections: s.ordre.map((id) => ({
		id,
		visible: !s.caches.includes(id),
		title: s.titres[id] ?? RUBRIQUES[id].titre ?? "",
		...(LIBRES.includes(id) && { text: s.textes[id] ?? "" }),
	})),
});

/** Ce que voit l'invité, en clair. */
const lisible = (c: Contenu) => ({
	event_type: c.type,
	event_name: c.nom_type,
	template: c.modele,
	template_name: nomModele(c.modele),
	opening: c.ouverture,
	hosts: c.surtitre,
	title: c.titre,
	phrase: c.phrase,
	date: c.date,
	time: c.heure,
	timezone: c.fuseau,
	place: c.lieu,
	address: c.adresse,
	map_link: c.lien_carte,
	message: c.mot,
	theme: c.tenue,
	theme_colors: c.couleurs.split(",").filter(Boolean),
	age: c.age,
	contact: c.contact,
	reply_deadline: c.limite_reponse,
	whatsapp_message: c.message_envoi,
	program: programme(c).map((y) => ({ time: y.heure, title: y.titre, place: y.lieu })),
	style: styleLisible(lireStyle(c)),
	cover_asset_id: c.couverture_id,
	gallery: { title: c.galerie_titre, visible: oui(c.galerie_active), photos: c.galerie },
});
const versions = (a: Atelier) =>
	a.versions.map((v) => ({
		version: v.numero,
		status: v.statut,
		label: STATUTS[v.statut],
		author: v.auteur,
		reason: v.motif,
		client_reply: v.reponse,
		created: quand(v.cree_le),
		sent: quand(v.envoye_le),
		answered: quand(v.repondu_le),
		published: quand(v.publie_le),
	}));
/** Ce que rend tout changement : il est dans le brouillon, et les invités ne voient encore rien. */
const brouillon = async (a: Atelier, x: Contexte, plus: Record<string, unknown> = {}) => {
	const b = brouillonDe(await atelierDe(a.e.code));
	return {
		ressource: `${CT(a.e.commande)}, version ${b?.numero}`,
		donnees: {
			order: CT(a.e.commande),
			title: a.e.titre,
			draft_version: b?.numero,
			live_card_changed: false,
			preview: `${studioDe(x, a.e.code)}/apercu`,
			next: "Le brouillon est prêt. send_for_validation le présente au client.",
			...plus,
		},
	} satisfies Resultat;
};
async function vignette(id: string | null, voir: boolean | undefined): Promise<Resultat["image"]> {
	if (!id || !voir) {
		return null;
	}
	const data = await env.DB.prepare(
		"SELECT iif(mini = '', donnees, mini) image FROM fichiers WHERE id = ?",
	)
		.bind(id)
		.first<string>("image");
	const type = data && examiner(Uint8Array.fromBase64(data))?.type;
	return type ? { data, mimeType: type } : null;
}
const fichierLisible = (f: Fichier, x: Contexte) => ({
	asset_id: f.id,
	name: f.nom,
	folder: f.dossier,
	format: f.type,
	width: f.largeur,
	height: f.hauteur,
	bytes: f.poids,
	added: quand(f.cree_le),
	added_by: f.auteur,
	from: f.origine === "client" ? "client" : "library",
	archived: oui(f.archive_le),
	page: f.origine === "client" ? null : `${x.origine}/admin/bibliotheque/${f.id}`,
});
const rangeLisible = (f: Range, x: Contexte) => ({
	...fichierLisible(f, x),
	order: f.commande && CT(f.commande),
	invitation_title: f.titre,
	used: f.usages > 0,
});
const galerieLisible = (c: Contenu) => ({
	title: c.galerie_titre,
	visible: oui(c.galerie_active),
	count: c.galerie.filter(Boolean).length,
	max: PLACES,
	photos: c.galerie.map((id, n) => ({ position: n + 1, asset_id: id })),
});

// ---------- Réception d'une image par son adresse ----------

const SAUTS = 3;
/** Une adresse publique en https, jamais une adresse de machine. */
function adresseSure(brute: string, base?: URL): URL {
	const u = URL.canParse(brute, base) ? new URL(brute, base) : null;
	if (
		u?.protocol !== "https:" ||
		u.port ||
		u.username ||
		!/\.[a-z]{2,}$/i.test(u.hostname) ||
		/\.(local|internal|localhost)$/i.test(u.hostname)
	) {
		throw new Refus("Donnez une adresse publique qui commence par https://");
	}
	return u;
}
const TROP_LOURDE = `Cette image dépasse ${POIDS_MAX / 1000} Ko. Importez-la dans Administration > Bibliothèque : la page la réduit toute seule. Je la retrouverai ensuite par son nom.`;
async function telecharger(brute: string): Promise<Uint8Array> {
	let u = adresseSure(brute);
	for (let n = 0; n <= SAUTS; n++) {
		let r: Response;
		try {
			r = await fetch(u, { redirect: "manual", signal: AbortSignal.timeout(20_000) });
		} catch {
			throw new Refus("Cette adresse ne répond pas. Vérifiez-la, ou réessayez plus tard.");
		}
		const suite = r.headers.get("Location");
		if (r.status >= 300 && r.status < 400 && suite) {
			u = adresseSure(suite, u);
			continue;
		}
		if (!r.ok || !r.body) {
			throw new Refus(`Cette adresse ne donne pas d'image (réponse ${r.status}).`);
		}
		// La taille annoncée peut mentir : on compte ce qui arrive.
		const morceaux: Array<Uint8Array> = [];
		let total = 0;
		try {
			for await (const m of r.body as unknown as AsyncIterable<Uint8Array>) {
				total += m.length;
				if (total > POIDS_MAX) {
					break;
				}
				morceaux.push(m);
			}
		} catch {
			throw new Refus("Le téléchargement s'est interrompu. Réessayez.");
		}
		if (total > POIDS_MAX) {
			throw new Refus(TROP_LOURDE);
		}
		const image = new Uint8Array(total);
		let debut = 0;
		for (const m of morceaux) {
			image.set(m, debut);
			debut += m.length;
		}
		return image;
	}
	throw new Refus("Cette adresse renvoie trop de fois ailleurs.");
}
function decoder(data: string): Uint8Array {
	try {
		return Uint8Array.fromBase64(data.replace(/^data:[^,]*,/, ""));
	} catch {
		throw new Refus("Ces données ne sont pas en base64.");
	}
}

/** Les champs que l'assistant peut écrire, sous le nom du formulaire du site. */
const TEXTES = {
	event_type: "type",
	event_name: "nom_type",
	template: "modele",
	opening: "ouverture",
	hosts: "surtitre",
	title: "titre",
	phrase: "phrase",
	date: "date",
	time: "heure",
	timezone: "fuseau",
	place: "lieu",
	address: "adresse",
	map_link: "lien_carte",
	message: "mot",
	theme: "tenue",
	contact: "contact",
	reply_deadline: "limite_reponse",
	whatsapp_message: "message_envoi",
} as const;
const mot = (d: string) => z.string().max(1500).optional().describe(d);

export const OUTILS_CARTONS = [
	outil(
		"search_invitations",
		"Chercher un carton",
		"Cherche un carton par numéro de commande, référence, titre, client ou téléphone, avec des filtres. Sert aussi à voir les productions : a_faire (à faire), photos (photos en attente), montages, client (en attente du client), corrections (corrections demandées), a_publier.",
		{
			query: RECHERCHE,
			shortcut: z
				.enum(["a_faire", "photos", "montages", "client", "corrections", "a_publier"])
				.optional(),
			event_type: z.enum(Object.keys(TYPES) as [string, ...Array<string>]).optional(),
			plan: z.string().max(30).optional(),
			status: z.enum(Object.keys(PRODUCTION) as [Production, ...Array<Production>]).optional(),
			page: PAGE,
		},
		"lecture",
		async (a, x) => {
			const l = await chercherProductions({
				q: a.query ?? "",
				raccourci: a.shortcut ?? "",
				type: a.event_type ?? "",
				forfait: a.plan ?? "",
				statut: a.status ?? "",
				page: a.page ?? 1,
			});
			return {
				donnees: {
					invitations: l.lignes.map((e) => ({
						order: CT(e.commande),
						reference: e.code,
						title: e.titre,
						event_type: e.type,
						event_date: e.date,
						client: e.prenom,
						plan: e.forfait_nom,
						payment: PAIEMENTS[e.paiement],
						production: PRODUCTION[e.production],
						live: oui(e.publie),
						open_version: e.version,
						gallery_photos: e.photos,
						studio: studioDe(x, e.code),
					})),
					...pagination(l),
				},
			};
		},
	),
	outil(
		"get_invitation",
		"Consulter un carton",
		"Le contenu d'un carton. which : public (ce que voient les invités), draft (le brouillon sur lequel on travaille). version : une version précise.",
		{
			order: COMMANDE,
			which: z.enum(["public", "draft"]).optional(),
			version: VERSION.optional(),
		},
		"lecture",
		async (a, x) => {
			const t = await atelierDe(a.order),
				contenu = a.version
					? version(t, a.version).contenu
					: a.which === "draft"
						? travail(t)
						: t.publique;
			return {
				ressource: CT(t.e.commande),
				donnees: {
					order: CT(t.e.commande),
					reference: t.e.code,
					live: oui(t.e.publie),
					public_link: t.e.publie ? `${x.origine}/i/${t.e.code}` : null,
					studio: studioDe(x, t.e.code),
					plan: t.e.forfait_nom,
					production: PRODUCTION[t.e.production],
					has_draft: oui(brouillonDe(t)),
					content: lisible(contenu),
				},
			};
		},
	),
	outil(
		"list_invitation_options",
		"Choix et options",
		"Tous les choix possibles pour un carton : types d'événement, premières pages, ouvertures, couleurs de thème et fuseaux horaires.",
		{},
		"lecture",
		async () => ({
			donnees: {
				event_types: Object.entries(TYPES).map(([id, t]) => ({ id, name: t.nom })),
				templates: MODELES.map((id) => {
					const { types, deux } = CATALOGUE[clePremiere(id)];
					return { id, name: nomModele(id), event_types: types, photos: deux ? "1-2" : "1" };
				}),
				openings: CLES.map((id) => ({ id, name: lireOuverture(id).nom })),
				theme_colors: Object.entries(COULEURS).map(([id, c]) => ({ id, name: c.nom })),
				timezones: Object.entries(FUSEAUX).map(([id, name]) => ({ id, name })),
				style: {
					palettes: choix(PALETTES),
					fonts: choix(ECRITURES),
					text_fonts: FAMILLES.map((f) => ({
						family: f.nom,
						fonts: f.polices.map(([id]) => id),
					})),
					entrances: choix(APPARITIONS),
					floating: choix(AMBIANCES),
					photo_layouts: choix(DISPOSITIONS),
					photo_frames: choix(CADRES),
					section_looks: choix(PRESENTATIONS),
					sections: choix(RUBRIQUES),
				},
			},
		}),
	),
	outil(
		"update_invitation_style",
		"Personnaliser le style d'un carton",
		"Change les couleurs, l'écriture, les animations, la place des photos ou les rubriques d'un carton, dans le brouillon. Ne donnez que ce qui change. Les choix sont dans list_invitation_options, à « style ». Sur une affiche, seuls les noms changent d'écriture et de couleur ; une couverture importée ne change pas.",
		{
			order: COMMANDE,
			reset: z.boolean().optional().describe("Repartir du style de départ, avant le reste."),
			palette: parmi(PALETTES, "Couleurs toutes prêtes."),
			custom_colors: z
				.object({ background: TEINTE, text: TEINTE, accent: TEINTE })
				.optional()
				.describe("Trois couleurs libres (#rrggbb), à la place d'une palette."),
			font: parmi(ECRITURES, "Écriture."),
			text_fonts: z
				.record(z.string(), z.string())
				.optional()
				.describe(
					`Une police par information : ${Object.keys(INFORMATIONS).join(", ")}. Vide : police du modèle.`,
				),
			main_title: z
				.string()
				.max(MAX_GRAND_TITRE)
				.optional()
				.describe("Grand titre de la première page, écrit librement. Vide : celui du modèle."),
			testimonials: z
				.array(
					z.object({
						name: z.string().min(1).max(TEMOIN.nom),
						relation: z.string().min(1).max(TEMOIN.lien).describe("« Son époux », « Sa sœur »…"),
						text: z.string().min(1).max(TEMOIN.texte),
					}),
				)
				.max(MAX_TEMOIGNAGES)
				.optional()
				.describe("Témoignages signés d'un hommage. Remplace toute la liste."),
			large_text: z.boolean().optional(),
			entrance: parmi(APPARITIONS, "Arrivée des rubriques."),
			floating: parmi(AMBIANCES, "Ce qui flotte sur la page. Vide : rien."),
			photo_layout: parmi(DISPOSITIONS, "Place des photos de la galerie."),
			photo_frame: parmi(CADRES, "Cadre des photos."),
			section_look: parmi(PRESENTATIONS, "Présentation des rubriques."),
			section_order: z
				.array(z.enum(Object.keys(RUBRIQUES)))
				.max(20)
				.optional()
				.describe("Les rubriques, de haut en bas."),
			sections: z
				.array(
					z.object({
						id: z.enum(Object.keys(RUBRIQUES)),
						visible: z.boolean().optional(),
						title: z.string().max(MAX_TITRE_RUBRIQUE).optional(),
						text: z
							.string()
							.max(MAX_TEXTE_RUBRIQUE)
							.optional()
							.describe(`Seulement pour ${LIBRES.join(", ")}.`),
					}),
				)
				.max(20)
				.optional()
				.describe("Montrer, cacher, renommer ou écrire des rubriques."),
		},
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				actuel = travail(t).style,
				s = structuredClone(lireStyle({ style: actuel }));
			if (a.reset) {
				// Les couleurs et les polices repartent du modèle ; ce que le client a écrit reste.
				Object.assign(s, structuredClone(ORIGINE), ecrits(s));
			}
			for (const y of a.sections ?? []) {
				if (y.visible === false && RUBRIQUES[y.id].fixe) {
					throw new Refus(
						`« ${RUBRIQUES[y.id].nom} » ne se cache pas ici${y.id === "galerie" ? " : passez par update_gallery_title" : ""}.`,
					);
				}
				if (y.text !== undefined && !LIBRES.includes(y.id)) {
					throw new Refus(
						`Le texte de « ${RUBRIQUES[y.id].nom} » se change avec update_invitation.`,
					);
				}
				if (y.visible !== undefined) {
					s.caches = [...s.caches.filter((k) => k !== y.id), ...(y.visible ? [] : [y.id])];
				}
				s.titres[y.id] = y.title ?? s.titres[y.id] ?? "";
				s.textes[y.id] = y.text ?? s.textes[y.id] ?? "";
			}
			for (const [k, p] of Object.entries(a.text_fonts ?? {})) {
				if (!Object.hasOwn(INFORMATIONS, k) || (p && !nomPolice(p))) {
					throw new Refus(
						`« ${k} : ${p} » : information ou police inconnue. Voir list_invitation_options.`,
					);
				}
			}
			if (a.testimonials?.length && ton(t.e) !== "hommage") {
				throw new Refus("Les témoignages ne paraissent que sur un hommage.");
			}
			const style = ecrireStyle(
				nettoyer({
					...s,
					polices: { ...s.polices, ...a.text_fonts },
					grandTitre: a.main_title ?? s.grandTitre,
					temoignages:
						a.testimonials?.map((x) => ({ nom: x.name, lien: x.relation, texte: x.text })) ??
						s.temoignages,
					palette: a.custom_colors ? "libre" : (a.palette ?? s.palette),
					couleurs: a.custom_colors
						? {
								fond: a.custom_colors.background,
								encre: a.custom_colors.text,
								accent: a.custom_colors.accent,
							}
						: s.couleurs,
					ecriture: a.font ?? s.ecriture,
					grand: a.large_text ?? s.grand,
					apparition: a.entrance ?? s.apparition,
					ambiance: a.floating ?? s.ambiance,
					disposition: a.photo_layout ?? s.disposition,
					cadre: a.photo_frame ?? s.cadre,
					presentation: a.section_look ?? s.presentation,
					ordre: a.section_order ?? s.ordre,
				}),
			);
			if (style === actuel) {
				return {
					ressource: CT(t.e.commande),
					donnees: { order: CT(t.e.commande), changed: false },
				};
			}
			await modifierBrouillon(t, x.auteur, `Style : ${resumeStyle({ style })}`, { style });
			return brouillon(t, x, { changed: true, style: resumeStyle({ style }) });
		},
	),
	outil(
		"update_invitation",
		"Modifier un carton",
		"Change les textes, la première page, les couleurs ou les informations d'un carton, dans le brouillon. Ne donnez que ce qui change. Le carton en ligne ne bouge pas avant la publication. Choix possibles : list_invitation_options.",
		{
			order: COMMANDE,
			event_type: z.enum(Object.keys(TYPES) as [string, ...Array<string>]).optional(),
			event_name: mot("Nom de l'événement, quand le type est « autre »."),
			template: mot("Identifiant de la première page."),
			opening: mot("Identifiant de l'ouverture."),
			hosts: mot("Qui invite."),
			title: mot("Noms ou titre."),
			phrase: mot("Phrase d'invitation."),
			date: mot("AAAA-MM-JJ."),
			time: mot("HH:MM."),
			timezone: mot("Fuseau horaire."),
			place: mot("Lieu."),
			address: mot("Adresse."),
			map_link: mot("Lien Google Maps."),
			message: mot("Mot aux invités."),
			theme: mot("Thème vestimentaire."),
			theme_colors: z.array(z.string().max(30)).max(4).optional(),
			age: z.number().int().min(0).max(999).optional(),
			contact: mot("Contact."),
			reply_deadline: mot("Date limite de réponse, AAAA-MM-JJ. Vide pour l'enlever."),
			whatsapp_message: mot("Message d'envoi. Doit contenir {lien}."),
			program: z
				.array(
					z.object({
						time: z.string().max(5),
						title: z.string().max(80),
						place: z.string().max(120).optional(),
					}),
				)
				.max(20)
				.optional()
				.describe("Le programme entier : il remplace l'ancien."),
		},
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				avant = travail(t),
				etapes =
					a.program ??
					programme(avant).map((y) => ({ time: y.heure, title: y.titre, place: y.lieu }));
			// Le même contrôle que le formulaire du site : la saisie d'un assistant n'a pas de passe-droit.
			const f: Formulaire = {
				...Object.fromEntries(SAISIS.map((k) => [k, String(avant[k])])),
				age: String(a.age ?? avant.age),
				"couleurs[]": a.theme_colors ?? avant.couleurs.split(",").filter(Boolean),
				"etape_heure[]": etapes.map((y) => y.time),
				"etape_titre[]": etapes.map((y) => y.title),
				"etape_lieu[]": etapes.map((y) => y.place ?? ""),
			};
			for (const [cle, champ] of Object.entries(TEXTES) as Array<
				[keyof typeof TEXTES, (typeof TEXTES)[keyof typeof TEXTES]]
			>) {
				if (a[cle] !== undefined) {
					f[champ] = a[cle];
				}
			}
			const inconnues = a.theme_colors?.filter((k) => !Object.hasOwn(COULEURS, k)) ?? [];
			const { e, erreurs } = lireEvenement(f, avant.modele);
			if (inconnues.length) {
				erreurs["couleurs"] = `Couleurs inconnues : ${inconnues.join(", ")}.`;
			}
			const fautes = Object.entries(erreurs).map(([k, v]) => `${k} : ${v}`);
			if (fautes.length) {
				throw new Refus(fautes.join(" "));
			}
			const saisie = Object.fromEntries(SAISIS.map((k) => [k, e[k]])) as Partial<Contenu>,
				noms = nomsChanges(avant, { ...avant, ...saisie });
			if (!noms.length) {
				return {
					ressource: CT(t.e.commande),
					donnees: { order: CT(t.e.commande), changed: [] },
				};
			}
			await modifierBrouillon(t, x.auteur, `Modifié : ${noms.join(", ")}`, saisie);
			return brouillon(t, x, { changed: noms });
		},
	),
	outil(
		"create_draft",
		"Créer une version de travail",
		"Ouvre un brouillon à partir du carton actuel, s'il n'y en a pas déjà un.",
		{ order: COMMANDE },
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order);
			if (!brouillonDe(t)) {
				await modifierBrouillon(t, x.auteur, "Brouillon ouvert", {});
			}
			return brouillon(t, x);
		},
	),
	outil(
		"preview_invitation",
		"Prévisualiser un carton",
		"Donne le lien d'aperçu du brouillon ou d'une version, et ce qui change par rapport au carton en ligne. L'administrateur ouvre le lien, connecté à son compte.",
		{ order: COMMANDE, version: VERSION.optional() },
		"lecture",
		async (a, x) => {
			const t = await atelierDe(a.order),
				contenu = a.version ? fondre(version(t, a.version), t.publique) : travail(t);
			return {
				ressource: CT(t.e.commande),
				donnees: {
					order: CT(t.e.commande),
					preview: `${studioDe(x, t.e.code)}/apercu${a.version ? `?version=${a.version}` : ""}`,
					needs_admin_session: true,
					changes: nomsChanges(t.publique, contenu),
					content: lisible(contenu),
				},
			};
		},
	),
	outil(
		"list_versions",
		"Versions d'un carton",
		"Toutes les versions d'un carton, leur statut, leur auteur et la réponse du client.",
		{ order: COMMANDE },
		"lecture",
		async (a) => {
			const t = await atelierDe(a.order);
			return {
				ressource: CT(t.e.commande),
				donnees: { order: CT(t.e.commande), versions: versions(t) },
			};
		},
	),
	outil(
		"restore_version",
		"Reprendre une ancienne version",
		"Copie une ancienne version dans un nouveau brouillon. Le brouillon du moment reste dans la liste, comme abandonné. Rien n'est publié.",
		{ order: COMMANDE, version: VERSION },
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order);
			await restaurer(t, a.version, x.auteur);
			return brouillon(t, x, { restored_from: a.version });
		},
	),
	outil(
		"discard_draft",
		"Abandonner le brouillon",
		"Ferme le brouillon sans le publier. Il reste dans la liste des versions et peut être repris.",
		{ order: COMMANDE },
		"modification",
		async (a) => {
			const t = await atelierDe(a.order);
			await abandonner(t);
			return {
				ressource: CT(t.e.commande),
				donnees: { order: CT(t.e.commande), discarded: true },
			};
		},
	),
	outil(
		"send_for_validation",
		"Envoyer au client pour validation",
		"Présente le brouillon au client dans son espace, pour qu'il l'accepte ou demande une correction. Lui envoie un e-mail si les e-mails sont activés. Ne publie rien.",
		{
			order: COMMANDE,
			message: z.string().max(MAX_MOT).optional().describe("Ce qui a changé, dit au client."),
		},
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				r = await presenter(t, x.auteur, a.message ?? "", x.origine);
			return {
				ressource: `${CT(t.e.commande)}, version ${r.numero}`,
				donnees: {
					order: CT(t.e.commande),
					version: r.numero,
					email_sent: r.courriel,
					next: "prepare_client_message donne le message WhatsApp à lui envoyer.",
				},
			};
		},
	),
	outil(
		"publish_version",
		"Publier la version présentée",
		"Met en vigueur la version que le client a acceptée. Si le carton est déjà partagé avec des invités, ou si le client n'a pas répondu sur le site, l'administrateur doit approuver.",
		{ order: COMMANDE },
		"sensible",
		async (a, x) => {
			const t = await atelierDe(a.order),
				v = await publier(t, x.auteur, !!x.approuve);
			return {
				ressource: `${CT(t.e.commande)}, version ${v.numero}`,
				donnees: { order: CT(t.e.commande), published_version: v.numero, live: oui(t.e.publie) },
			};
		},
		async (a) => {
			const t = await atelierDe(a.order),
				v = presenteeDe(t);
			if (!v) {
				throw new Refus(
					"Aucune version n'est prête : présentez d'abord le brouillon au client avec send_for_validation.",
				);
			}
			const accepte = v.statut === "acceptee";
			if (accepte && !t.e.publie) {
				return null;
			}
			const change = nomsChanges(t.publique, fondre(v, t.publique)).join(", ") || "rien";
			return `Publier la version ${v.numero} du carton « ${t.e.titre} » (${CT(t.e.commande)}). Change : ${change}. ${t.e.publie ? "Les invités la verront aussitôt." : "Le carton n'est pas encore en ligne."} ${accepte ? "Le client l'a acceptée." : "Le client n'a pas répondu sur le site : en approuvant, vous confirmez avoir reçu son accord autrement."}`;
		},
	),

	// ---------- Couverture ----------
	outil(
		"get_invitation_cover",
		"Consulter la couverture",
		"La première page du carton : l'image en ligne, celle du brouillon, et les couvertures des autres versions.",
		{ order: COMMANDE, include_image: VOIR },
		"lecture",
		async (a) => {
			const t = await atelierDe(a.order),
				b = travail(t),
				dire = (c: Contenu) => ({
					asset_id: c.couverture_id,
					size: c.couverture_taille,
					template: c.modele,
				});
			return {
				ressource: CT(t.e.commande),
				image: await vignette(b.couverture_id, a.include_image),
				donnees: {
					order: CT(t.e.commande),
					title: t.e.titre,
					allowed_by_plan: peut(t.e, "photo"),
					live: dire(t.publique),
					draft: brouillonDe(t) ? dire(b) : null,
					versions: t.versions.map((v) => ({
						version: v.numero,
						status: v.statut,
						...dire(v.contenu),
					})),
					note: "asset_id vide : la première page est composée par le site.",
				},
			};
		},
	),
	outil(
		"replace_invitation_cover",
		"Remplacer la couverture",
		"Pose une image de la bibliothèque comme première page, dans le brouillon. L'ancienne couverture reste dans les versions. L'image doit être libre ou rattachée à cette commande.",
		{ order: COMMANDE, asset_id: IMAGE },
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				avant = travail(t).couverture_id;
			exigerDroit(t, "photo");
			const f = await prendreFichier(t, (await exigerFichier(a.asset_id)).id);
			await poserCouverture(t, x.auteur, f);
			return brouillon(t, x, { previous_asset_id: avant, new_asset_id: f.id, new_name: f.nom });
		},
	),
	outil(
		"restore_invitation_cover",
		"Remettre une ancienne couverture",
		"Remet dans le brouillon la couverture d'une version précise, ou celle du carton en ligne si aucune version n'est donnée.",
		{ order: COMMANDE, version: VERSION.optional() },
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				avant = travail(t).couverture_id,
				voulue = (a.version ? version(t, a.version).contenu : t.publique).couverture_id;
			if (voulue === avant) {
				throw new Refus("Cette couverture est déjà celle du brouillon.");
			}
			await poserCouverture(t, x.auteur, voulue ? await prendreFichier(t, voulue) : null);
			return brouillon(t, x, { previous_asset_id: avant, new_asset_id: voulue });
		},
	),

	// ---------- Galerie ----------
	outil(
		"get_invitation_gallery",
		"Consulter la galerie",
		"Les quatre places de la galerie, en ligne et dans le brouillon.",
		{ order: COMMANDE },
		"lecture",
		async (a) => {
			const t = await atelierDe(a.order);
			return {
				ressource: CT(t.e.commande),
				donnees: {
					order: CT(t.e.commande),
					allowed_by_plan: peut(t.e, "galerie"),
					live: galerieLisible(t.publique),
					draft: brouillonDe(t) ? galerieLisible(travail(t)) : null,
				},
			};
		},
	),
	outil(
		"add_gallery_photo",
		"Ajouter des photos à la galerie",
		"Ajoute une à quatre images de la bibliothèque à la galerie du brouillon, dans l'ordre donné. Quatre photos au plus en tout ; il faut un forfait qui comprend la galerie.",
		{ order: COMMANDE, asset_ids: z.array(IMAGE).min(1).max(PLACES) },
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				avant = travail(t).galerie;
			exigerDroit(t, "galerie");
			if (new Set([...a.asset_ids, ...avant.filter(Boolean)]).size > PLACES) {
				throw new Refus(PLEINE);
			}
			if (
				new Set(a.asset_ids).size < a.asset_ids.length ||
				a.asset_ids.some((i) => avant.includes(i))
			) {
				throw new Refus("Une de ces photos est déjà dans la galerie.");
			}
			let galerie = avant;
			for (const id of a.asset_ids) {
				await exigerFichier(id);
				galerie = placer(galerie, (await prendreFichier(t, id)).id, null);
			}
			await modifierBrouillon(
				t,
				x.auteur,
				`Galerie : ${a.asset_ids.length} photo(s) ajoutée(s)`,
				{ galerie },
				{ avant: null, apres: a.asset_ids[0] },
			);
			return brouillon(t, x, { gallery: galerie });
		},
	),
	outil(
		"replace_gallery_photo",
		"Remplacer une photo de galerie",
		"Remplace la photo d'une place, de 1 à 4, par une image de la bibliothèque, dans le brouillon.",
		{ order: COMMANDE, position: z.number().int().min(1).max(PLACES), asset_id: IMAGE },
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				places = travail(t).galerie,
				avant = places[a.position - 1];
			exigerDroit(t, "galerie");
			if (!avant) {
				throw new Refus("Cette place est vide : ajoutez la photo avec add_gallery_photo.");
			}
			if (places.includes(a.asset_id)) {
				throw new Refus("Cette photo est déjà dans la galerie.");
			}
			await exigerFichier(a.asset_id);
			const { id } = await prendreFichier(t, a.asset_id),
				galerie = placer(places, id, a.position);
			await modifierBrouillon(
				t,
				x.auteur,
				"Photo de galerie remplacée",
				{ galerie },
				{ avant, apres: id },
			);
			return brouillon(t, x, { gallery: galerie, previous_asset_id: avant });
		},
	),
	outil(
		"remove_gallery_photo",
		"Retirer une photo de galerie",
		"Retire une seule photo de la galerie du brouillon. Le fichier n'est pas supprimé et les versions précédentes le gardent.",
		{ order: COMMANDE, position: z.number().int().min(1).max(PLACES) },
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				places = travail(t).galerie,
				avant = places[a.position - 1];
			if (!avant) {
				throw new Refus("Cette place est déjà vide.");
			}
			const galerie = enlever(places, avant);
			await modifierBrouillon(
				t,
				x.auteur,
				"Photo retirée de la galerie",
				{ galerie },
				{ avant, apres: null },
			);
			return brouillon(t, x, { gallery: galerie, removed_asset_id: avant });
		},
	),
	outil(
		"reorder_gallery_photos",
		"Changer l'ordre de la galerie",
		"Range les photos de la galerie du brouillon. Donnez les identifiants de toutes ses photos, dans le nouvel ordre.",
		{ order: COMMANDE, asset_ids: z.array(IMAGE).min(1).max(PLACES) },
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				galerie: Places = ordonner(travail(t).galerie, a.asset_ids);
			await modifierBrouillon(t, x.auteur, "Ordre de la galerie", { galerie });
			return brouillon(t, x, { gallery: galerie });
		},
	),
	outil(
		"update_gallery_title",
		"Titre et affichage de la galerie",
		"Change le titre de la galerie du brouillon, et dit si les invités la voient.",
		{
			order: COMMANDE,
			title: z.string().trim().max(MAX_TITRE).optional().describe("Vide : « Notre galerie »."),
			visible: z.boolean().optional(),
		},
		"modification",
		async (a, x) => {
			const t = await atelierDe(a.order),
				c = travail(t);
			exigerDroit(t, "galerie");
			await modifierBrouillon(t, x.auteur, "Réglages de la galerie", {
				galerie_titre: a.title === undefined ? c.galerie_titre : a.title || TITRE_GALERIE,
				galerie_active: (a.visible ?? c.galerie_active) ? 1 : 0,
			});
			return brouillon(t, x);
		},
	),

	// ---------- Bibliothèque ----------
	outil(
		"search_admin_assets",
		"Chercher un fichier",
		"Cherche dans la bibliothèque de l'administrateur, du plus récent au plus ancien : par nom, identifiant, dossier ou commande. Sans recherche, le premier est le dernier importé.",
		{
			query: RECHERCHE,
			folder: z.string().max(60).optional(),
			order: COMMANDE.optional(),
			archived: z.boolean().optional(),
			page: PAGE,
		},
		"lecture",
		async (a, x) => {
			const r = await chercherFichiers({
				q: a.query ?? "",
				dossier: a.folder ?? "",
				archives: a.archived ?? false,
				page: a.page ?? 1,
				parPage: 25,
				...(a.order ? { evenement: (await cartonDe(a.order)) ?? 0 } : null),
			});
			return {
				donnees: {
					assets: r.fichiers.map((f) => rangeLisible(f, x)),
					folders: r.dossiers.map((d) => ({ name: d.nom, files: d.n })),
					...pagination(r),
				},
			};
		},
	),
	outil(
		"get_admin_asset",
		"Consulter un fichier",
		"Détails d'un fichier de la bibliothèque, avec l'image en petit si besoin.",
		{ asset_id: IMAGE, include_image: VOIR },
		"lecture",
		async (a, x) => {
			const f = await exigerFichier(a.asset_id);
			return {
				ressource: `Fichier ${f.id}`,
				image: await vignette(f.id, a.include_image),
				donnees: { asset: rangeLisible(f, x) },
			};
		},
	),
	outil(
		"upload_admin_asset",
		"Ajouter un fichier",
		`Ajoute une image JPEG, PNG ou WebP à la bibliothèque, à partir d'une adresse https publique, ou de données en base64 si l'image est petite. ${POIDS_MAX / 1000} Ko au plus. Plus lourde, ou si vous ne pouvez pas transmettre l'image : l'administrateur l'importe dans Administration > Bibliothèque, qui la réduit toute seule.`,
		{
			name: z.string().trim().min(1).max(120),
			url: z.string().max(2000).optional(),
			data: z.string().max(1_300_000).optional().describe("Contenu en base64."),
			folder: z.string().trim().max(60).optional(),
			order: COMMANDE.optional().describe("Commande à laquelle rattacher le fichier."),
		},
		"modification",
		async (a, x) => {
			if (!a.url === !a.data) {
				throw new Refus("Donnez une adresse (url) ou un contenu (data), pas les deux.");
			}
			const evenement = await cartonDe(a.order ?? ""),
				image = a.url ? await telecharger(a.url) : decoder(a.data ?? "");
			if (image.length > POIDS_MAX) {
				throw new Refus(TROP_LOURDE);
			}
			const f = await ajouterFichier({ image, mini: new Uint8Array(), nom: a.name }, x.auteur, {
				dossier: a.folder ?? "",
				evenement,
			});
			return { ressource: `Fichier ${f.id}`, donnees: { asset: fichierLisible(f, x) } };
		},
	),
	outil(
		"update_admin_asset",
		"Ranger un fichier",
		"Renomme un fichier, le change de dossier, le rattache à une commande, l'archive ou le sort des archives.",
		{
			asset_id: IMAGE,
			name: z.string().trim().min(1).max(120).optional(),
			folder: z.string().trim().max(60).optional(),
			order: z.string().max(30).optional().describe("Commande. Vide pour libérer le fichier."),
			archived: z.boolean().optional(),
		},
		"modification",
		async (a, x) => {
			const f = await exigerFichier(a.asset_id);
			await modifierFichier(f, {
				...(a.name !== undefined && { nom: a.name }),
				...(a.folder !== undefined && { dossier: a.folder }),
				...(a.order !== undefined && { evenement: await cartonDe(a.order) }),
			});
			if (a.archived !== undefined) {
				await archiverFichier(f.id, a.archived);
			}
			return {
				ressource: `Fichier ${f.id}`,
				donnees: { asset: rangeLisible(await exigerFichier(f.id), x) },
			};
		},
	),
	outil(
		"delete_admin_asset",
		"Supprimer un fichier",
		"Efface pour de bon un fichier de la bibliothèque. Demande toujours l'accord de l'administrateur. Refusé si un carton ou une version s'en sert.",
		{ asset_id: IMAGE },
		"sensible",
		async (a) => {
			const f = await exigerFichier(a.asset_id);
			await effacerFichier(f);
			return { ressource: `Fichier ${f.id}`, donnees: { asset_id: f.id, deleted: true } };
		},
		async (a) => {
			const f = await exigerFichier(a.asset_id);
			if (f.usages) {
				throw new Refus(
					"Un carton utilise ce fichier ou en garde une version. Archivez-le plutôt.",
				);
			}
			return `Supprimer définitivement le fichier « ${f.nom} » (${f.id}) de la bibliothèque.`;
		},
	),

	// ---------- Production ----------
	outil(
		"get_received_files",
		"Fichiers d'une commande",
		"Les images rattachées à une commande : la photo de la première page, sa silhouette, les photos de galerie du client et les images importées par l'administrateur.",
		{ order: COMMANDE },
		"lecture",
		async (a, x) => {
			const { e } = await atelierDe(a.order),
				{ results } = await env.DB.prepare(
					`SELECT ${COLONNES_FICHIER} FROM fichiers WHERE evenement_id = ? ORDER BY cree_le DESC LIMIT 60`,
				)
					.bind(e.id)
					.all<Fichier>();
			return {
				ressource: CT(e.commande),
				donnees: {
					order: CT(e.commande),
					production: PRODUCTION[e.production],
					files: results.map((f) => fichierLisible(f, x)),
				},
			};
		},
	),
	outil(
		"list_correction_requests",
		"Demandes de correction",
		"Les corrections que des clients ont demandées et qui attendent encore, avec leurs mots.",
		{},
		"lecture",
		async (_a, x) => {
			const { results } = await env.DB.prepare(
				`SELECT c.id, e.titre, e.code, prenom, corrections, c.contenu ->> '$.corrections' permises,
				(SELECT json_object('n', numero, 'r', reponse, 'le', repondu_le) FROM versions WHERE evenement_id = e.id AND statut = 'correction' ORDER BY numero DESC LIMIT 1) v
				FROM commandes c JOIN evenements e ON e.id = evenement_id JOIN utilisateurs u ON u.id = c.utilisateur_id
				WHERE production = 'revision_requested' ORDER BY c.modifie_le LIMIT 100`,
			).all<{
				id: number;
				titre: string;
				code: string;
				prenom: string;
				corrections: number;
				permises: number;
				v: string | null;
			}>();
			return {
				donnees: {
					requests: results.map((c) => {
						const v = c.v ? (JSON.parse(c.v) as { n: number; r: string; le: number }) : null;
						return {
							order: CT(c.id),
							title: c.titre,
							client: c.prenom,
							version: v?.n ?? null,
							request: v?.r ?? "",
							asked: quand(v?.le),
							corrections_used: c.corrections,
							corrections_allowed: c.permises,
							studio: studioDe(x, c.code),
						};
					}),
				},
			};
		},
	),
];
