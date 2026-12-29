import { alertes } from "./alertes.tsx";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { getCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { accesPerdu } from "./acces.ts";
import type { Gere } from "./acces.ts";
import { versAdresse } from "./adresse.ts";
import { admin } from "./admin.tsx";
import { lienAuxiliaire } from "./auxiliaires.tsx";
import { chargerUtilisateur, comptes } from "./comptes.tsx";
import { lireVente, vente } from "./creations/offres.ts";
import { mesCreations } from "./creations/client.tsx";
import { creations } from "./creations/public.tsx";
import { entree, evenements } from "./evenements.tsx";
import { EXEMPLES, lireExemple } from "./exemples.ts";
import { films } from "./films.ts";
import { lireGrille, TOUS_DROITS } from "./forfaits.ts";
import { google } from "./google.tsx";
import { exemple, jour } from "./modele.ts";
import type { Invite, Stats } from "./modele.ts";
import { STYLES } from "./ouvertures/index.tsx";
import { mcp, preparer } from "./mcp/serveur.ts";
import { autoriser, oauth } from "./oauth.tsx";
import { invitations } from "./public.tsx";
import { notifications } from "./saspay.ts";
import { afficher } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { enTexte, PLAN, ROBOTS } from "./referencement.tsx";
import { Accueil, QUESTIONS } from "./vues/accueil.tsx";
import { lireFete } from "./fetes.ts";
import { PageFete, PageFetes } from "./vues/fetes.tsx";
import { promos } from "./promos.tsx";
import { Carte } from "./vues/carte.tsx";
import { Carton } from "./vues/carton.tsx";
import { Editeur } from "./vues/editeur.tsx";
import { PageComparer, PageTarifs } from "./vues/forfait.tsx";
import { PageEvenement, Porte } from "./vues/gestion.tsx";
import { PageConditions, PageConfidentialite } from "./vues/legal.tsx";
import { Simple } from "./vues/page.tsx";

const app = new Hono<Env>();

app.use(async (c, next) => {
	await next();
	const h = c.res.headers; // c.header() recréerait la réponse à chaque appel
	h.set("X-Content-Type-Options", "nosniff");
	h.set("Strict-Transport-Security", "max-age=31536000");
	h.set("Referrer-Policy", "same-origin"); // les liens personnels ne fuient pas
	if (h.get("Content-Type")?.startsWith("text/html")) {
		h.set(
			"Content-Security-Policy",
			"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; frame-src 'self' https://www.youtube-nocookie.com https://www.google.com https://maps.google.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
		);
	}
});
app.use(versAdresse);
// Avant la protection des formulaires : une notification vient de SasPay, et sa signature la prouve.
app.route("/paiements", notifications);
// Les assistants n'ont pas de cookie : un jeton, ou un code à usage unique, prouve chaque demande.
app.route("/", oauth);
app.route("/mcp", mcp);
app.route("/films", films);
app.use(csrf());
app.use(bodyLimit({ maxSize: 1_000_000, onError: (c) => c.text("Envoi trop volumineux.", 413) }));
app.use(chargerUtilisateur);
app.route("/notifications", alertes);

/** Pour qui n'a pas de compte ouvert, l'accueil ne change qu'avec le jour ou les tarifs : la page reste prête. */
let accueil = { cle: "", html: "" };
app.get("/", async (c) => {
	const { origin } = new URL(c.req.url);
	// Sans les prix, l'accueil s'affiche quand même.
	const [grille, creees] = await Promise.all([
		lireGrille().catch((error: unknown) => {
			console.error(error);
			return [];
		}),
		lireVente().catch((error: unknown) => {
			console.error(error);
			return vente(null);
		}),
	]);
	if (c.var.utilisateur || c.var.appareil || getCookie(c, "message")) {
		return afficher(c, <Accueil origine={origin} grille={grille} vente={creees} />);
	}
	const cle = `${origin} ${jour()} ${JSON.stringify([grille, creees])}`;
	if (accueil.cle !== cle) {
		accueil = { cle, html: String(<Accueil origine={origin} grille={grille} vente={creees} />) };
	}
	return c.html(accueil.html);
});
app.get("/robots.txt", (c) => c.text(ROBOTS));
app.get("/sitemap.xml", (c) =>
	c.body(PLAN, 200, { "Content-Type": "application/xml; charset=utf-8" }),
);
app.get("/llms.txt", async (c) => {
	const [grille, creees] = await Promise.all([lireGrille(), lireVente()]);
	return c.text(enTexte(grille, creees, QUESTIONS));
});
app.get("/ouvertures.css", (c) =>
	c.body(STYLES, 200, {
		"Content-Type": "text/css; charset=utf-8",
		"Cache-Control": "public, max-age=600",
	}),
);
app.get("/tarifs", async (c) => afficher(c, <PageTarifs grille={await lireGrille()} />));
app.get("/tarifs/comparer", async (c) => afficher(c, <PageComparer grille={await lireGrille()} />));
app.get("/invitations", (c) => afficher(c, <PageFetes />));
app.get("/invitations/:cle", async (c) => {
	const cle = c.req.param("cle"),
		f = lireFete(cle);
	return f ? afficher(c, <PageFete cle={cle} f={f} grille={await lireGrille()} />) : c.notFound();
});
app.get("/confidentialite", (c) => afficher(c, <PageConfidentialite />));
app.get("/conditions", (c) => afficher(c, <PageConditions />));
/** Un exemple de l'accueil, ouvert comme par un invité. */
app.get("/exemples/:cle", (c) => {
	const x = lireExemple(c.req.param("cle"));
	return x
		? afficher(
				c,
				<Carton
					e={x.e}
					invite={null}
					origine={new URL(c.req.url).origin}
					retour=""
					ouvert
					direct={c.req.query("vu") !== undefined}
					demo
				/>,
			)
		: c.notFound();
});
app.route("/compte/google", google);
app.route("/compte", comptes);
app.route("/evenements", evenements);
app.route("/entree", entree);
app.route("/creations", creations);
app.route("/code-promo", promos);
app.route("/mes-creations", mesCreations);
app.route("/auxiliaire", lienAuxiliaire);
app.route("/i", invitations);
app.route("/admin", admin);
app.route("/oauth/authorize", autoriser);

app.notFound(
	async (c) =>
		(await accesPerdu(c)) ??
		afficher(
			c,
			<Simple titre="Page introuvable">
				<p>
					Ce lien n'existe pas, ou le carton n'est pas encore publié. Vérifiez l'adresse ou
					demandez-la de nouveau à la personne qui vous l'a envoyée.
				</p>
			</Simple>,
			404,
		),
);
app.onError((err, c) => {
	if ("getResponse" in err) {
		return (err as { getResponse(): Response }).getResponse();
	}
	console.error(err);
	return afficher(
		c,
		<Simple titre="Une erreur est survenue">
			<p>Rien n'est perdu. Rechargez la page dans un instant.</p>
		</Simple>,
		500,
	);
});

// Les écrans courants sont affichés au démarrage, avant toute visite, et plusieurs fois pour que le moteur les
// compile : formats de date, affichage, QR code et routeur se préparent hors des 10 ms de calcul que l'offre
// gratuite accorde par visite. toString() et non String(), que la construction retirerait comme inutile.
preparer();
app.router.match("GET", "/");
const essai: Gere = {
	...exemple({ code: "a".repeat(10), publie: 1, droits: JSON.stringify(TOUS_DROITS) }),
	formule: "",
	createur: "a",
	auxiliaire: null,
	auxiliaire_id: null,
	visite: null,
	equipe: null,
	supprime_par: null,
	version_apercu: null,
	a_valider: null,
	nouvelles: 0,
	mots: 0,
};
const inviteEssai = { id: 1, nom: "", places: 2, reponse: "oui", jeton: "a".repeat(16) } as Invite;
const liste = { e: essai, s: {} as Stats, invites: [inviteEssai], page: 1, pages: 1, q: "" };
const exemples = Object.values(EXEMPLES);
for (let n = 0; n < 5 * exemples.length; n++) {
	for (const ecran of [
		<Carte e={exemples[n % exemples.length].e} />,
		<Carton
			e={essai}
			invite={inviteEssai}
			origine="https://exemple.workers.dev"
			retour=""
			ouvert
			direct
		/>,
		<PageEvenement {...liste} filtre="" origine="" reste={1} apercuPerime={false} />,
		<Porte {...liste} />,
		<Editeur e={essai} grille={[]} />,
		<Accueil origine="" grille={[]} vente={vente(null)} />,
	]) {
		ecran.toString();
	}
}

export default app;
