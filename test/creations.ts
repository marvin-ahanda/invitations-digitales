/** Pour les essais des créations exclusives : des demandes remplies, et les gestes du studio. */
import { deviser, lireCreation, noterEnvoi, recevoir } from "../src/creations/base.ts";
import type { Dossier, LigneDevis } from "../src/creations/base.ts";
import type { Offre } from "../src/creations/offres.ts";
import type { Champs, Navigateur } from "./outils.ts";

export const STUDIO = { cote: "studio", nom: "Studio" } as const;
const COMMUN = {
	type: "mariage",
	noms: "Aïcha & Samuel",
	date: "2031-04-10",
	client: "Aïcha Ndongo",
	telephone: "655 44 33 22",
	ville: "Douala",
	pays: "Cameroun",
	conditions: "1",
};
export const MUSIQUE: Champs = {
	musique_duree: "m1",
	musique_univers: "makossa",
	musique_paroles: "simples",
	musique_production: "vocal",
	musique_ambiance: "festive",
	musique_prenoms: "Aïcha et Samuel",
	musique_message: "Dix ans d'amour",
};
export const VIDEO: Champs = {
	video_duree: "s30",
	video_style: "royal",
	video_motion: "classique",
	video_photos: "8",
	"video_formats[]": ["vertical"],
	video_vision: "La mer au coucher du soleil",
};
export const demande = (offre: Offre, reste: Champs = {}): Champs => ({
	...COMMUN,
	...(offre === "video" ? null : MUSIQUE),
	...(offre === "musique" ? null : VIDEO),
	envoi: crypto.randomUUID().replaceAll("-", "").slice(0, 16),
	...reste,
});
/** Envoie une demande par le site, et rend sa référence. */
export async function commander(n: Navigateur, offre: Offre = "musique", reste: Champs = {}) {
	const r = await n.envoyer(`/creations/${offre}/commander`, demande(offre, reste)),
		reference = /^\/mes-creations\/(CR-[A-Z2-9]{6})\?envoyee$/.exec(
			r.headers.get("Location") ?? "",
		)?.[1];
	if (!reference) {
		throw new Error(`Demande refusée : ${r.status}`);
	}
	return reference;
}
export const lu = async (reference: string): Promise<Dossier> => (await lireCreation(reference))!;
export async function proposer(
	reference: string,
	lignes: Array<LigneDevis> = [{ genre: "musique", nom: "Chanson d'une minute", prix: 6000 }],
	corrections: { musique?: number; video?: number } = { musique: 1, video: 1 },
) {
	const refus = await deviser(
		await lu(reference),
		{
			lignes,
			corrections,
			complexite: "elevee",
			commentaire: "Avec un chœur.",
			livraison_le: "2031-03-01",
		},
		true,
		STUDIO,
	);
	if (refus) {
		throw new Error(refus);
	}
	return (await lu(reference)).devis[0];
}
export async function accepter(n: Navigateur, reference: string) {
	const [q] = (await lu(reference)).devis;
	return n.envoyer(`/mes-creations/${reference}/devis/${q.id}`, {
		action: "accepter",
		vu: String(q.total),
	});
}
/** Une commande acceptée et payée hors ligne. */
export async function payee(n: Navigateur, offre: Offre = "musique", lignes?: Array<LigneDevis>) {
	const reference = await commander(n, offre);
	await proposer(reference, lignes);
	await accepter(n, reference);
	await recevoir(await lu(reference), STUDIO);
	return reference;
}
export async function envoyerVersion(reference: string, finale = false, rang = 0) {
	const d = await lu(reference),
		refus = await noterEnvoi(
			d,
			d.taches[rang],
			{ finale, formats: finale ? ["MP3"] : [], commentaire: "Écoutez au casque." },
			STUDIO,
		);
	if (refus) {
		throw new Error(refus);
	}
	return (await lu(reference)).versions[0];
}
