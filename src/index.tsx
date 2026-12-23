import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { chargerUtilisateur, comptes } from "./comptes.tsx";
import { entree, evenements } from "./evenements.tsx";
import { exemple } from "./modele.ts";
import type { Invite } from "./modele.ts";
import { invitations } from "./public.tsx";
import { afficher } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { Accueil } from "./vues/accueil.tsx";
import { Carton } from "./vues/carton.tsx";
import { Simple } from "./vues/page.tsx";

const app = new Hono<Env>();

app.use(async (c, next) => {
	await next();
	const h = c.res.headers; // c.header() recréerait la réponse à chaque appel
	h.set("X-Content-Type-Options", "nosniff");
	h.set("Referrer-Policy", "same-origin"); // les liens personnels ne fuient pas
	if (h.get("Content-Type")?.startsWith("text/html")) {
		h.set(
			"Content-Security-Policy",
			"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
		);
	}
});
app.use(csrf());
app.use(bodyLimit({ maxSize: 1_000_000, onError: (c) => c.text("Envoi trop volumineux.", 413) }));
app.use(chargerUtilisateur);

app.get("/", (c) => afficher(c, <Accueil origine={new URL(c.req.url).origin} />));
app.route("/compte", comptes);
app.route("/evenements", evenements);
app.route("/entree", entree);
app.route("/i", invitations);

app.notFound((c) =>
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

// Un carton rendu au démarrage, avant toute visite : les formats de date, le moteur d'affichage, le QR
// code et le routeur se préparent ici, hors des 10 ms de calcul que l'offre gratuite accorde par visite.
app.router.match("GET", "/");
String(
	<Carton
		e={exemple({ code: "a".repeat(10) })}
		invite={{ reponse: "oui", jeton: "a".repeat(16) } as Invite}
		origine="https://exemple.workers.dev"
		proprietaire={false}
		ouvert
		direct
	/>,
);

export default app;
