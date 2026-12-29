/** Ce que lisent les moteurs de recherche et les assistants IA : pages à retenir, plan du site et fiche du service. */
import { env } from "cloudflare:workers";
import { raw } from "hono/html";
import { ADRESSE } from "./adresse.ts";
import { OFFRES, ouverte, TOUTES_OFFRES } from "./creations/offres.ts";
import type { Vente } from "./creations/offres.ts";
import { FETES } from "./fetes.ts";
import type { Fete } from "./fetes.ts";
import { capaciteLisible, fcfa } from "./forfaits.ts";
import type { Forfait } from "./forfaits.ts";

/** Les seules pages à retenir. Toute autre page est privée ou n'apprend rien : elle demande à ne pas l'être. */
export const PUBLIQUES: Record<string, { titre?: string; nom?: string; resume?: string }> = {
	"/": {
		titre: "Invitation digitale au Cameroun : mariage, dot, anniversaire",
		resume:
			"Créez au Cameroun votre invitation digitale avec votre photo : mariage, dot, baptême, anniversaire, hommage. Envoyez-la sur WhatsApp et suivez les réponses.",
	},
	"/tarifs": {
		titre: "Tarifs des invitations digitales au Cameroun",
		resume:
			"Un prix par événement, selon le nombre d'invités, sans abonnement. Créez votre carton et regardez-le en entier avant de payer.",
	},
	"/tarifs/comparer": {
		nom: "Comparer les forfaits",
		resume:
			"Photo, galerie, plan de table, suivi des réponses, QR codes : ce que comprend chaque forfait d'invitation digitale Carton237.",
	},
	"/creations": {
		titre: "Musique personnalisée et invitation vidéo au Cameroun",
		resume:
			"Une chanson à votre histoire ou une invitation en vidéo, créées à la main pour votre mariage, votre anniversaire ou votre hommage. Avec ou sans carton.",
	},
	"/creations/musique": { titre: "Musique personnalisée pour mariage et anniversaire" },
	"/creations/video": { titre: "Invitation vidéo personnalisée, save the date" },
	"/invitations": {
		titre: "Invitations digitales par événement : textes et conseils",
		resume:
			"Mariage, dot, baptême, anniversaire, diplôme, gala, conférence, hommage : quoi écrire sur votre invitation digitale, avec des exemples de textes.",
	},
	...Object.fromEntries(
		Object.entries(FETES).map(([cle, { titre, resume }]) => [
			`/invitations/${cle}`,
			{ titre, resume },
		]),
	),
	"/confidentialite": {
		nom: "Confidentialité",
		resume: "Quelles données Carton237 garde, pourquoi, et comment les faire supprimer.",
	},
	"/conditions": {
		nom: "Conditions d'utilisation",
		resume: "Les conditions d'utilisation du service Carton237.",
	},
};

/** Balises d'une page : son adresse officielle, ou la demande de ne pas la retenir. */
export const Reperes = ({ chemin, titre }: { chemin: string; titre: string }) => {
	const p = Object.hasOwn(PUBLIQUES, chemin) ? PUBLIQUES[chemin] : null;
	return p ? (
		<>
			{p.resume && <meta name="description" content={p.resume} />}
			<link rel="canonical" href={ADRESSE + chemin} />
			<meta property="og:site_name" content={env.NOM_SITE} />
			<meta property="og:title" content={titre} />
			{p.resume && <meta property="og:description" content={p.resume} />}
			<meta property="og:url" content={ADRESSE + chemin} />
			<meta property="og:image" content={`${ADRESSE}/partage.jpg`} />
			<meta property="og:type" content="website" />
			<meta property="og:locale" content="fr_CM" />
		</>
	) : (
		<meta name="robots" content="noindex" />
	);
};

/** Les invitations ne sont pas interdites de visite : c'est en les lisant qu'un moteur voit qu'il ne doit pas les retenir. */
export const ROBOTS = `# Carton237 : moteurs de recherche et assistants IA sont les bienvenus.
User-agent: *
Content-Signal: search=yes, ai-input=yes, ai-train=yes
Allow: /
Disallow: /admin
Disallow: /mcp
Disallow: /oauth/
Disallow: /paiements/

Sitemap: ${ADRESSE}/sitemap.xml
`;

export const PLAN = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${Object.keys(PUBLIQUES)
	.map((x) => `<url><loc>${ADRESSE}${x}</loc></url>`)
	.join("\n")}
</urlset>
`;

type Questions = ReadonlyArray<readonly [question: string, reponse: string]>;
const DESCRIPTION =
	"Service camerounais d'invitations digitales : le client crée son carton avec sa photo, l'envoie à chaque invité sur WhatsApp et suit les réponses. Pour mariages, dots, fiançailles, baptêmes, naissances, anniversaires, diplômes, soirées, conférences, hommages et obsèques.";
const enVente = (grille: Array<Forfait>) => grille.filter((f) => f.prix);

const Donnees = ({ x }: { x: object }) => (
	<script type="application/ld+json">
		{raw(JSON.stringify(x).replaceAll("<", String.raw`\u003c`))}
	</script>
);
const foire = (questions: Questions) => ({
	"@type": "FAQPage",
	mainEntity: questions.map(([name, text]) => ({
		"@type": "Question",
		name,
		acceptedAnswer: { "@type": "Answer", text },
	})),
});
/** Les questions d'une page d'événement, et sa place dans le site. */
export const FicheFete = ({ cle, f }: { cle: string; f: Fete }) => (
	<Donnees
		x={{
			"@context": "https://schema.org",
			"@graph": [
				foire(f.questions),
				{
					"@type": "BreadcrumbList",
					itemListElement: [
						["Accueil", "/"],
						["Invitations", "/invitations"],
						[f.nom, `/invitations/${cle}`],
					].map(([name, chemin], n) => ({
						"@type": "ListItem",
						position: n + 1,
						name,
						item: ADRESSE + chemin,
					})),
				},
			],
		}}
	/>
);

/** La fiche du service, au format schema.org. Aucun avis ni note : ceux de l'accueil sont des exemples. */
export const Fiche = ({ grille, questions }: { grille: Array<Forfait>; questions: Questions }) => {
	const editeur = { "@id": `${ADRESSE}/#editeur` },
		prix = enVente(grille);
	const fiche = {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "Organization",
				...editeur,
				name: env.NOM_SITE,
				url: `${ADRESSE}/`,
				logo: `${ADRESSE}/icone-512.png`,
				description: DESCRIPTION,
				areaServed: { "@type": "Country", name: "Cameroun" },
			},
			{
				"@type": "WebSite",
				name: env.NOM_SITE,
				url: `${ADRESSE}/`,
				inLanguage: "fr",
				publisher: editeur,
			},
			{
				"@type": "Service",
				name: "Invitation digitale personnalisée",
				serviceType: "Invitation digitale",
				description: DESCRIPTION,
				provider: editeur,
				areaServed: { "@type": "Country", name: "Cameroun" },
				...(prix.length && {
					offers: prix.map((f) => ({
						"@type": "Offer",
						name: `${f.nom}, ${capaciteLisible(f.capacite)}`,
						price: f.prix,
						priceCurrency: "XAF",
						url: `${ADRESSE}/tarifs`,
					})),
				}),
			},
			foire(questions),
		],
	};
	return <Donnees x={fiche} />;
};

/** Le service en texte simple, pour les assistants IA qui le cherchent à cette adresse. */
export const enTexte = (grille: Array<Forfait>, vente: Vente, questions: Questions) =>
	`# ${env.NOM_SITE}

> ${DESCRIPTION}

- Site : [${env.NOM_SITE}](${ADRESSE}/)
- Pays : Cameroun. Langue : français. Prix en francs CFA (XAF).
- [Créer un carton](${ADRESSE}/evenements/nouveau) (sans compte pour commencer)

## Tarifs

Un seul paiement par événement, selon le nombre d'invités, sans abonnement. [Voir les tarifs](${ADRESSE}/tarifs)

${enVente(grille)
	.map(
		(f) =>
			`- ${f.nom}, ${capaciteLisible(f.capacite)} : ${fcfa(f.prix)}. ${f.contenu.points.join(" ; ")}.`,
	)
	.join("\n")}

## Musique et vidéo, sur devis

${TOUTES_OFFRES.filter((o) => ouverte(vente, o))
	.map((o) => `- ${OFFRES[o].nom} : à partir de ${fcfa(vente[o].prix)}. ${OFFRES[o].accroche}`)
	.join("\n")}

[Musique et vidéo personnalisées](${ADRESSE}/creations)

## Questions fréquentes

${questions.map(([q, r]) => `### ${q}\n\n${r}`).join("\n\n")}

## Pages

${Object.entries(PUBLIQUES)
	.map(
		([x, p]) => `- [${p.titre ?? p.nom ?? x}](${ADRESSE}${x})${p.resume ? ` : ${p.resume}` : ""}`,
	)
	.join("\n")}
`.replaceAll("\u00a0", " ");
