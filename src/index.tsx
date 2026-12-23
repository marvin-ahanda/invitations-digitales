import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { csrf } from "hono/csrf";
import { chargerUtilisateur, comptes } from "./comptes.tsx";
import { entree, evenements } from "./evenements.tsx";
import { invitations } from "./public.tsx";
import { afficher } from "./rendu.tsx";
import type { Env } from "./rendu.tsx";
import { Accueil } from "./vues/accueil.tsx";
import { Simple } from "./vues/page.tsx";

const app = new Hono<Env>();

app.use(async (c, next) => {
	await next();
	c.header("X-Content-Type-Options", "nosniff");
	c.header("Referrer-Policy", "same-origin"); // les liens personnels ne fuient pas
	if (c.res.headers.get("Content-Type")?.startsWith("text/html")) {
		c.header(
			"Content-Security-Policy",
			"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'",
		);
	}
});
app.use(csrf());
app.use(bodyLimit({ maxSize: 3_000_000, onError: (c) => c.text("Envoi trop volumineux.", 413) }));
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

export default app;
