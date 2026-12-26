/** La page « Musique et vidéo » d'un carton : ce que son client commande, précise, annule et paie à part. */
import { Hono } from "hono";
import type { Context } from "hono";
import { acteur, monEvenement, noter } from "./acces.ts";
import type { Gere } from "./acces.ts";
import { prevenirProprietaire } from "./alertes.tsx";
import { annulerExtra, commanderExtras, preciserExtra } from "./commandes-extras.ts";
import type { Demande } from "./commandes-extras.ts";
import { lireDossier } from "./commandes.ts";
import type { Dossier } from "./commandes.ts";
import { noterClient } from "./comptes.tsx";
import {
	aRegler,
	avecExtras,
	enCours,
	GENRES,
	MAX_SOUHAITS,
	minuscule,
	nommer,
	somme,
	TOUS_GENRES,
} from "./extras.ts";
import type { Extra, Genre } from "./extras.ts";
import { fcfa } from "./forfaits.ts";
import { lireWhatsapp } from "./modele.ts";
import { allerPayer, dossierAJour } from "./payer.ts";
import { afficher, message } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { liste, texte } from "./saisie.ts";
import type { Erreurs, Formulaire } from "./saisie.ts";
import { enLigne } from "./saspay.ts";
import { PageExtras } from "./vues/extras.tsx";
import type { SaisieExtras } from "./vues/extras.tsx";

type C = Context<Env>;
const base = (e: Gere) => `/evenements/${e.code}/musique-video`;

export const musiqueVideo = new Hono<Env>();

const montrer = (c: C, e: Gere, d: Dossier, saisie?: SaisieExtras) => {
	const retour = d.transactions.find((t) => t.extras && t.reference === c.req.query("paiement"));
	return afficher(
		c,
		<PageExtras
			e={e}
			d={d}
			enLigne={enLigne()}
			choix={c.req.query("choix") ?? ""}
			// Un auxiliaire sans compte donne le numéro lui-même.
			telephone={c.var.utilisateur?.telephone ?? ""}
			{...(retour ? { retour } : {})}
			{...(saisie ? { saisie } : {})}
		/>,
		saisie ? 422 : 200,
	);
};

musiqueVideo.get("/", async (c) => {
	const e = await monEvenement(c);
	return e ? montrer(c, e, await dossierAJour(c, e.id)) : c.notFound();
});

/** Ce que le client raconte. La chanson ne s'écrit pas sans cela ; la vidéo part du carton. */
function lireSouhaits(
	f: Formulaire,
	genre: Genre,
	avant = "",
): [Pick<Demande, "style" | "souhaits">, Erreurs] {
	const { styles } = GENRES[genre],
		style = texte(f, `${avant}style`),
		souhaits = texte(f, `${avant}souhaits`);
	return [
		{ style: styles.find((x) => x === style) ?? styles[0], souhaits },
		genre === "musique" && !souhaits
			? { [`${avant}souhaits`]: "Dites-nous au moins les prénoms et ce que vous fêtez." }
			: souhaits.length > MAX_SOUHAITS
				? { [`${avant}souhaits`]: `${MAX_SOUHAITS} caractères au maximum.` }
				: {},
	];
}
const NUMERO_FAUX = "Ce numéro n'est pas valable. Exemple : 6 55 44 33 22.";

musiqueVideo.post("/", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const d = await lireDossier(e.id),
		f = (await c.req.parseBody()) as Formulaire,
		voulus = new Set(liste(f, "genre[]")),
		{ ventes } = d.r,
		genres = TOUS_GENRES.filter((g) => voulus.has(g) && ventes[g].actif);
	if (!avecExtras(d.commande)) {
		message(c, "La musique et la vidéo s'ajoutent à un carton avec un forfait payant.", true);
		return c.redirect(`/evenements/${e.code}/forfait`, 303);
	}
	if (genres.length && genres.every((g) => d.extras.some((x) => x.genre === g && enCours(x)))) {
		return c.redirect(base(e), 303); // le même formulaire, envoyé deux fois
	}
	const lus = genres.map((g) => [g, ...lireSouhaits(f, g, `${g}_`)] as const),
		whatsapp = lireWhatsapp(texte(f, "telephone")),
		erreurs: Erreurs = {
			...(genres.length ? null : { genre: "Choisissez la musique, la vidéo, ou les deux." }),
			...Object.fromEntries(lus.flatMap(([, , x]) => Object.entries(x))),
			...(whatsapp ? null : { telephone: NUMERO_FAUX }),
		};
	if (!whatsapp || Object.keys(erreurs).length) {
		return montrer(c, e, d, {
			genres,
			erreurs,
			valeurs: Object.fromEntries(Object.keys(f).map((k) => [k, texte(f, k)])),
		});
	}
	const faites = await commanderExtras(
		d.commande,
		lus.map(([genre, x]) => ({ genre, ...x, prix: ventes[genre].prix })),
		whatsapp,
		acteur(e),
	);
	if (!faites.length) {
		message(c, "Cette commande est déjà en cours.", true);
		return c.redirect(base(e), 303);
	}
	const noms = nommer(faites.map((x) => x.genre)),
		moi = c.var.utilisateur;
	await Promise.all([
		noter(e, "extras", { noms: minuscule(noms) }),
		moi && !moi.telephone && !e.auxiliaire_id && noterClient(moi.id, { telephone: whatsapp }),
	]);
	c.executionCtx.waitUntil(
		prevenirProprietaire(
			{
				titre: `Commande : ${minuscule(noms)}`,
				texte: `${e.titre}. ${faites.every((x) => x.prix) ? faites.map((x) => fcfa(x.prix!)).join(" et ") : "Prix à fixer"}.`,
				url: "/admin/musique-video",
				sujet: `extra-${faites[0].id}`,
			},
			new URL(c.req.url).origin,
		),
	);
	message(
		c,
		faites.some((x) => x.prix)
			? "Votre commande est enregistrée. La création commence dès que nous recevons votre paiement."
			: "Votre commande est enregistrée. Nous vous écrivons sur WhatsApp avec le prix.",
	);
	return c.redirect(base(e), 303);
});

/** Le client a vu le total et le confirme. Il est recalculé ici : le formulaire dit seulement ce qui a été vu. */
musiqueVideo.post("/payer", async (c) => {
	const e = await monEvenement(c);
	if (!e) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		d = await lireDossier(e.id),
		achats = aRegler(d.extras, d.transactions),
		montant = somme(achats),
		noms = achats.map((a) => a.genre);
	if (!montant || String(montant) !== texte(f, "vu")) {
		message(c, "Votre commande a changé entre-temps. Vérifiez-la avant de payer.", true);
		return c.redirect(base(e), 303);
	}
	return allerPayer(c, e, d, {
		nature: "total",
		montant,
		achats,
		objet: minuscule(nommer(noms)),
		phrase: `${noms.map((g) => GENRES[g].mon).join(" et ")} (${fcfa(montant)})`,
		page: base(e),
	});
});

/** Une commande de ce carton, et de lui seul. */
async function laCommande(c: C): Promise<{ e: Gere; d: Dossier; x: Extra } | null> {
	const e = await monEvenement(c);
	if (!e) {
		return null;
	}
	const d = await lireDossier(e.id),
		x = d.extras.find(({ id }) => id === Number(c.req.param("id")));
	return x ? { e, d, x } : null;
}
const COMMENCEE = "La création a commencé : écrivez-nous sur WhatsApp pour changer quelque chose.";
musiqueVideo.post("/:id{[0-9]+}", async (c) => {
	const m = await laCommande(c);
	if (!m) {
		return c.notFound();
	}
	const f = (await c.req.parseBody()) as Formulaire,
		[neuf, erreurs] = lireSouhaits(f, m.x.genre),
		whatsapp = lireWhatsapp(texte(f, "telephone")),
		faute = Object.values(erreurs)[0] ?? (whatsapp ? "" : NUMERO_FAUX);
	if (!whatsapp || faute) {
		message(c, `Rien n'est changé. ${faute}`, true);
	} else {
		const fait = await preciserExtra(m.x, { ...neuf, whatsapp }, acteur(m.e));
		message(c, fait ? "Votre demande est mise à jour." : COMMENCEE, !fait);
	}
	return c.redirect(base(m.e), 303);
});
musiqueVideo.post("/:id{[0-9]+}/annuler", async (c) => {
	const m = await laCommande(c);
	if (!m) {
		return c.notFound();
	}
	const fait = m.x.production === "a_faire" && (await annulerExtra(m.d, m.x, acteur(m.e)));
	message(
		c,
		fait
			? "Commande annulée. Vous n'avez rien à payer."
			: "Cette commande est déjà payée ou commencée : écrivez-nous sur WhatsApp pour l'annuler.",
		!fait,
	);
	return c.redirect(base(m.e), 303);
});
