import { env, exports } from "cloudflare:workers";
import { lireDossier, offrir } from "../src/commandes.ts";
import { forfaits, requeteForfaits } from "../src/forfaits.ts";
import { jour, MESSAGE_ENVOI } from "../src/modele.ts";
import type { Evenement, Invite } from "../src/modele.ts";
import { MODELES } from "../src/themes.ts";

export const ORIGINE = "https://carton.test";
export type Champs = Record<string, string | File | Array<string>>;
let compteur = 0;

/** Un navigateur : il garde ses cookies et a sa propre adresse IP. */
export class Navigateur {
	cookies = new Map<string, string>();
	email = "";
	readonly ip: string;

	constructor(ip?: string) {
		compteur++;
		this.ip = ip ?? `10.0.${Math.floor(compteur / 250)}.${compteur % 250}`;
	}

	async aller(chemin: string, init: RequestInit = {}): Promise<Response> {
		const entetes = new Headers(init.headers);
		entetes.set("CF-Connecting-IP", this.ip);
		entetes.set("Cookie", [...this.cookies].map(([k, v]) => `${k}=${v}`).join("; "));
		const r = await exports.default.fetch(new URL(chemin, ORIGINE).href, {
			redirect: "manual",
			...init,
			headers: entetes,
		});
		for (const c of r.headers.getSetCookie()) {
			const [nom, valeur] = c.split(";")[0].split("=");
			if (/max-age=0/i.test(c)) {
				this.cookies.delete(nom);
			} else {
				this.cookies.set(nom, valeur);
			}
		}
		return r;
	}

	async lire(chemin: string): Promise<string> {
		const r = await this.aller(chemin);
		return r.text();
	}

	async envoyer(chemin: string, champs: Champs = {}, origine = ORIGINE): Promise<Response> {
		const f = new FormData();
		for (const [cle, v] of Object.entries(champs)) {
			for (const x of Array.isArray(v) ? v : [v]) {
				f.append(cle, x);
			}
		}
		return this.aller(chemin, { method: "POST", body: f, headers: { Origin: origine } });
	}
}

/** Clé envoyée à la place du mot de passe (le vrai calcul est fait par le navigateur). */
export async function cle(mdp: string): Promise<string> {
	const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(mdp));
	return new Uint8Array(h).toHex();
}

/** Une personne inscrite et connectée. */
export async function organisateur(formule = "decouverte"): Promise<Navigateur> {
	const n = new Navigateur();
	n.email = `compte${compteur}@exemple.fr`;
	const r = await n.envoyer("/compte/inscription", {
		prenom: "Test",
		email: n.email,
		telephone: "655 44 33 22",
		cle: await cle("motdepasse-1"),
	});
	if (r.status !== 303) {
		throw new Error(`Inscription refusée : ${r.status}`);
	}
	await env.DB.prepare("UPDATE utilisateurs SET formule = ? WHERE email = ?")
		.bind(formule, n.email)
		.run();
	return n;
}

/** Le propriétaire du site : son droit est posé dans la base, comme en vrai. */
export async function proprietaire(): Promise<Navigateur> {
	const n = await organisateur();
	await env.DB.prepare("UPDATE utilisateurs SET admin = 1 WHERE email = ?").bind(n.email).run();
	return n;
}

export const carton = (champs: Champs = {}): Champs => ({
	type: "mariage",
	modele: "photo-arche",
	titre: "Aïcha & Samuel",
	date: jour(30),
	heure: "15:00",
	fuseau: "Africa/Douala",
	lieu: "Domaine des Manguiers",
	indicatif: "237",
	nombre: "20",
	message_envoi: MESSAGE_ENVOI,
	...champs,
});

/**
 * Crée un carton et renvoie son code. Il reçoit le forfait le plus complet, sauf demande contraire : « apercu » le laisse
 * comme il naît, sans forfait et donc sans publication. Un ancien modèle ne se choisit plus : il est posé dans la base,
 * comme sur les cartons d'avant.
 */
export async function creer(
	n: Navigateur,
	{ modele = "photo-arche", ...reste }: Champs = {},
	publier = true,
	forfait = "ultra",
): Promise<string> {
	const ancien = MODELES.includes(modele as string) ? null : (modele as string),
		champs = { ...reste, modele: ancien ? "photo-arche" : modele };
	let r = await n.envoyer("/evenements/nouveau", carton(champs));
	// Les essais reprennent souvent les mêmes noms : l'administration autorise, comme en vrai (doublons.test.ts).
	for (let k = 0; r.status === 409 && k < 40; k++) {
		await env.DB.prepare("UPDATE doublons SET statut = 'autorise'").run();
		r = await n.envoyer("/evenements/nouveau", carton(champs));
	}
	const code = /^\/(?:evenements|i)\/([a-z0-9]{10})(\/forfait)?$/.exec(
		r.headers.get("Location") ?? "",
	)?.[1];
	if (!code) {
		throw new Error(`Carton refusé : ${r.status} ${r.headers.get("Location")}`);
	}
	if (ancien) {
		await env.DB.prepare("UPDATE evenements SET modele = ? WHERE code = ?")
			.bind(ancien, code)
			.run();
	}
	if (forfait !== "apercu") {
		await accorder(code, forfait);
	}
	if (publier) {
		await n.envoyer(`/evenements/${code}/publier`);
	}
	return code;
}

/** Tout ce qui concerne la commande d'un carton. */
export const dossier = async (code: string) => lireDossier((await evenement(code)).id);
export async function accorder(code: string, forfait: string): Promise<void> {
	const { commande } = await dossier(code);
	await offrir(
		commande,
		(await grille()).find((f) => f.code === forfait)!,
		"Test",
	);
	if (forfait === "decouverte") {
		// Personne n'a payé, ni reçu un cadeau.
		await env.DB.prepare("UPDATE commandes SET paiement = 'unpaid' WHERE id = ?")
			.bind(commande.id)
			.run();
	}
}
/** Tous les forfaits, en vente ou non. */
export const grille = async () => forfaits(await requeteForfaits().all());
/** Le propriétaire du site remet en vente un forfait gratuit, le temps d'un essai. */
export async function avecGratuit(essai: () => Promise<void>): Promise<void> {
	const regler = (actif: number, min: number) =>
		env.DB.batch([
			env.DB.prepare("UPDATE forfaits SET actif = ? WHERE code = 'decouverte'").bind(actif),
			env.DB.prepare("UPDATE forfaits SET min_invites = ? WHERE code = 'essentiel'").bind(min),
		]);
	await regler(1, 26);
	try {
		await essai();
	} finally {
		await regler(0, 1);
	}
}

export const evenement = async (code: string) =>
	(await env.DB.prepare("SELECT * FROM evenements WHERE code = ?").bind(code).first<Evenement>())!;

export const invites = async (code: string) =>
	(
		await env.DB.prepare(
			"SELECT i.* FROM invites i JOIN evenements e ON e.id = evenement_id WHERE code = ? ORDER BY i.id",
		)
			.bind(code)
			.all<Invite>()
	).results;

/** Ajoute des invités (une ligne par invité) et les renvoie. */
export async function inviter(n: Navigateur, code: string, liste: string): Promise<Array<Invite>> {
	await n.envoyer(`/evenements/${code}/invites/importer`, { liste });
	return invites(code);
}
