/** Prévenir : sur le téléphone et par e-mail quand le client le permet, et par des messages WhatsApp prêts à envoyer. */
import { env } from "cloudflare:workers";
import { prevenirClient, prevenirProprietaire } from "../alertes.tsx";
import { fcfa } from "../forfaits.ts";
import { lienWhatsapp, numeroWhatsapp } from "../modele.ts";
import type { Creation, Dossier, Tache } from "./base.ts";
import { FORMATS_ACCEPTES, majuscule, minuscule, OFFRES } from "./offres.ts";

type Une = Pick<Creation, "id" | "reference" | "offre" | "utilisateur_id" | "noms" | "client">;
const page = (c: Pick<Creation, "reference">) => `/mes-creations/${c.reference}`;

/** Ce que l'on annonce au client. */
export const AVIS_CLIENT = {
	recue: ["Demande bien reçue", "Nous l'étudions et vous envoyons votre devis."],
	devis: ["Votre devis est prêt", "Ouvrez-le pour l'accepter ou nous poser une question."],
	paiement: ["Paiement confirmé", "Merci ! Votre reçu est dans votre espace."],
	creation: ["La création commence", "Nous travaillons sur votre projet."],
	fichiers: [
		"Des fichiers nous manquent",
		"Ouvrez votre commande pour voir ce qu'il faut envoyer.",
	],
	apercu: ["Votre aperçu est arrivé", "Il est sur WhatsApp. Dites-nous s'il vous plaît."],
	finale: ["Votre création est livrée", "Elle est sur WhatsApp, prête à partager."],
	correction: ["Réponse à votre correction", "Ouvrez votre commande pour la lire."],
	message: ["Un message pour vous", "Ouvrez votre commande pour le lire."],
	remboursement: ["Remboursement noté", "Le détail est dans votre espace."],
	annulee: ["Commande annulée", "Le détail est dans votre espace."],
} as const;
export const annoncer = (c: Une, quoi: keyof typeof AVIS_CLIENT, origine: string) =>
	prevenirClient(
		c.utilisateur_id,
		{
			titre: AVIS_CLIENT[quoi][0],
			texte: `${OFFRES[c.offre].nom}, ${c.noms}. ${AVIS_CLIENT[quoi][1]}`,
			url: page(c),
			sujet: `creation-${c.id}-${quoi}`,
		},
		`${c.reference} : ${minuscule(AVIS_CLIENT[quoi][0])}`,
		origine,
	);
export const alerterStudio = (c: Une, titre: string, texte: string, origine: string) =>
	prevenirProprietaire(
		{
			titre,
			texte: `${c.reference}, ${OFFRES[c.offre].nom}, ${c.client}. ${texte}`,
			url: `/admin/creations/${c.reference}`,
			sujet: `creation-${c.id}`,
		},
		origine,
	);

/** Du client vers le studio : la référence est déjà écrite. */
export const ecrireStudio = (c: Pick<Creation, "reference" | "offre">, suite: string) =>
	lienWhatsapp(env.WHATSAPP, `Bonjour, commande ${c.reference} (${OFFRES[c.offre].nom}). ${suite}`);
export const lienFichiers = (c: Pick<Creation, "reference" | "offre">) =>
	ecrireStudio(c, "Voici mes photos, vidéos et documents pour la création.");

/** Du studio vers le client : rien ne part tout seul, WhatsApp s'ouvre avec le message prêt. */
export function messagesClient(d: Dossier, origine: string) {
	const { c } = d,
		devis = d.devis.find((x) => x.etat === "envoye"),
		lien = `${origine}${page(c)}`,
		vers = (texte: string) =>
			lienWhatsapp(
				numeroWhatsapp(c.whatsapp, ""),
				`Bonjour ${c.client},\n\n${texte}\n\nCommande ${c.reference} : ${lien}`,
			);
	return {
		devis: devis
			? vers(
					`Votre devis est prêt pour ${OFFRES[c.offre].votre} (${c.noms}) : ${devis.total ? fcfa(devis.total) : "offert"}. Vous pouvez le lire, l'accepter ou nous poser une question ici.`,
				)
			: null,
		payer: c.du
			? vers(
					`Merci d'avoir accepté le devis. Il reste ${fcfa(c.du)} à régler pour lancer la création, depuis votre espace.`,
				)
			: null,
		fichiers: vers(
			`Pour commencer, envoyez-nous vos photos, vidéos et logo ici même, sur WhatsApp. ${FORMATS_ACCEPTES}`,
		),
		libre: vers(`Au sujet de ${OFFRES[c.offre].votre} (${c.noms}) : `),
		apercu: (t: Tache, numero: number) =>
			vers(
				`${majuscule(OFFRES[t.genre].votre)} prend forme : voici l'aperçu V${numero}. Dites-nous dans votre espace s'il vous convient, ou demandez une correction.`,
			),
		finale: (t: Tache) =>
			vers(
				`${majuscule(OFFRES[t.genre].votre)} est prête ! Voici la version finale. Merci de confirmer dans votre espace que vous l'avez bien reçue.`,
			),
	};
}
