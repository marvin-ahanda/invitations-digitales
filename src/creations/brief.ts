/** Lit une demande de création. Tout est contrôlé ici, quoi que dise le navigateur. */
import { jour, lireWhatsapp } from "../modele.ts";
import { liste, texte } from "../saisie.ts";
import type { Erreurs, Formulaire } from "../saisie.ts";
import type { Demande } from "./base.ts";
import { MAX_TEXTE, OFFRES, questionsDe, TYPES } from "./offres.ts";
import type { Brief, Genre, Offre, Question } from "./offres.ts";

const COURT = 120;
export const estDate = (s: string) =>
	/^20\d\d-\d\d-\d\d$/.test(s) &&
	!Number.isNaN(Date.parse(s)) &&
	new Date(s).toISOString().startsWith(s);

function lireReponse(
	f: Formulaire,
	champ: string,
	q: Question,
	garder: (cle: string, v: Brief[string]) => void,
): string | null {
	if (q.jusqua !== undefined) {
		const n = Number(texte(f, champ) || 0);
		garder("", n);
		return Number.isInteger(n) && n >= 0 && n <= q.jusqua ? null : `Un nombre, de 0 à ${q.jusqua}.`;
	}
	if (!q.choix) {
		const max = q.lignes === 1 ? COURT : MAX_TEXTE,
			s = texte(f, champ);
		garder("", s.slice(0, max));
		return s.length > max
			? `${max} caractères au maximum.`
			: q.requis && !s
				? "Ce champ nous est nécessaire."
				: null;
	}
	const { choix } = q,
		pris = (q.plusieurs ? liste(f, `${champ}[]`) : [texte(f, champ)]).filter((x) =>
			Object.hasOwn(choix, x),
		),
		autre = texte(f, `${champ}_autre`).slice(0, COURT);
	garder("", q.plusieurs ? [...new Set(pris)] : (pris[0] ?? ""));
	if (pris.includes("autre")) {
		garder("_autre", autre);
		return autre ? null : "Précisez votre choix.";
	}
	return q.requis && !pris.length ? "Choisissez une réponse." : null;
}

/** La demande lue, et ce qui manque. Les réponses se lisent même incomplètes, pour les remontrer. */
export function lireDemande(
	f: Formulaire,
	offre: Offre,
): { x: Omit<Demande, "prix_depart" | "evenement_id">; erreurs: Erreurs } {
	const erreurs: Erreurs = {},
		briefs: Partial<Record<Genre, Brief>> = {},
		court = (cle: string, vide = "", max = COURT) => {
			const s = texte(f, cle);
			if (s.length > max) {
				erreurs[cle] = `${max} caractères au maximum.`;
			} else if (vide && !s) {
				erreurs[cle] = vide;
			}
			return s.slice(0, max);
		};
	const type = texte(f, "type"),
		date = texte(f, "date"),
		email = texte(f, "email").toLowerCase(),
		whatsapp = lireWhatsapp(texte(f, "telephone"));
	if (!Object.hasOwn(TYPES[offre], type)) {
		erreurs["type"] = "Choisissez votre événement.";
	}
	const nomType = court("nom_type", type === "autre" ? "Donnez un nom à votre événement." : "", 60);
	if (date && !estDate(date)) {
		erreurs["date"] = "Cette date n'est pas valable.";
	} else if (date && date < jour(-1) && type !== "hommage" && type !== "deuil") {
		erreurs["date"] = "Cette date est déjà passée.";
	}
	for (const g of OFFRES[offre].genres) {
		const b: Brief = {};
		for (const [cle, q] of Object.entries(questionsDe(g))) {
			const champ = `${g}_${cle}`,
				faute = lireReponse(f, champ, q, (suite, v) => {
					b[cle + suite] = v;
				});
			if (faute) {
				erreurs[champ] = faute;
			}
		}
		briefs[g] = b;
	}
	if (!whatsapp) {
		erreurs["telephone"] = "Ce numéro n'est pas valable. Exemple : 6 55 44 33 22.";
	}
	if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
		erreurs["email"] = "Cette adresse n'est pas valable.";
	}
	if (texte(f, "conditions") !== "1") {
		erreurs["conditions"] = "Acceptez les conditions pour envoyer votre demande.";
	}
	const envoi = texte(f, "envoi");
	return {
		x: {
			offre,
			type,
			nom_type: type === "autre" ? nomType : "",
			noms: court("noms", "Dites-nous pour qui est cette création."),
			date,
			description: court("description", "", MAX_TEXTE),
			client: court("client", "Indiquez votre nom."),
			whatsapp: whatsapp ?? "",
			email: email.slice(0, 200),
			ville: court("ville", "Indiquez votre ville.", 80),
			pays: court("pays", "Indiquez votre pays.", 80),
			envoi: /^[a-z0-9]{16}$/.test(envoi) ? envoi : crypto.randomUUID(),
			briefs,
		},
		erreurs,
	};
}
