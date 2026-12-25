import { lireExemple } from "../exemples.ts";
import type { Erreurs } from "../saisie.ts";
import { nomModele } from "../themes.ts";
import { Carrousel } from "./carrousel.tsx";
import { Champ, Page } from "./page.tsx";

const TITRES = {
	inscription: ["Créer un compte", "Créer mon compte"],
	connexion: ["Se connecter", "Se connecter"],
	oubli: ["Mot de passe oublié", "Recevoir le lien"],
	envoye: ["Vérifiez vos e-mails", ""],
	nouveau: ["Nouveau mot de passe", "Enregistrer"],
	perime: ["Ce lien n'est plus valable", ""],
} as const;

export function PageCompte({
	page,
	valeurs = {},
	erreurs = {},
	actif = true,
	suite,
}: {
	page: keyof typeof TITRES;
	valeurs?: Record<string, string>;
	erreurs?: Erreurs;
	actif?: boolean;
	/** Page à ouvrir une fois connecté : elle suit la personne d'un écran à l'autre. */
	suite?: string | undefined;
}) {
	const [titre, bouton] = TITRES[page],
		versSuite = suite ? `?suite=${encodeURIComponent(suite)}` : "",
		modele = lireExemple(/[?&]comme=([a-z]+)/.exec(suite ?? "")?.[1]);
	const choisir = page === "inscription" || page === "nouveau";
	return (
		<Page titre={titre} scripts={bouton && actif && page !== "oubli" ? ["compte"] : []}>
			<div class="seuil">
				<Carrousel />
				<section class="etroit">
					<h1>{titre}</h1>
					{modele && (
						<p>Juste après, vous partirez du modèle «&nbsp;{nomModele(modele.e.modele)}&nbsp;».</p>
					)}
					{page === "envoye" && (
						<p>
							Si un compte existe avec cette adresse, un lien valable une heure vient de lui être
							envoyé.
						</p>
					)}
					{page === "perime" && (
						<p>
							Il a déjà servi ou il a plus d'une heure.{" "}
							<a href="/compte/oubli">Demandez un nouveau lien</a>.
						</p>
					)}
					{page === "oubli" && !actif && (
						<p class="message erreur">L'envoi d'e-mails n'est pas encore activé sur ce site.</p>
					)}
					{bouton && actif && (
						<form method="post" class="pile" data-mdp={page === "oubli" ? undefined : ""}>
							{page === "inscription" && (
								<Champ
									nom="prenom"
									label="Prénom"
									value={valeurs["prenom"]}
									erreur={erreurs["prenom"]}
									required
									maxlength={60}
									autocomplete="given-name"
								/>
							)}
							{page === "nouveau" ? (
								<input
									type="email"
									name="email"
									value={valeurs["email"]}
									autocomplete="username"
									hidden
									readonly
								/>
							) : (
								<Champ
									nom="email"
									label="Adresse e-mail"
									type="email"
									value={valeurs["email"]}
									erreur={erreurs["email"]}
									required
									autocomplete="email"
								/>
							)}
							{page === "inscription" && (
								<Champ
									nom="telephone"
									label="Téléphone WhatsApp (facultatif)"
									type="tel"
									value={valeurs["telephone"]}
									erreur={erreurs["telephone"]}
									maxlength={30}
									autocomplete="tel"
									aide="Pour vous prévenir quand votre carton est prêt."
								/>
							)}
							{page !== "oubli" && (
								<Champ
									nom="mdp"
									name={undefined}
									label="Mot de passe"
									type="password"
									erreur={erreurs["mdp"]}
									required
									{...(choisir
										? {
												minlength: 8,
												autocomplete: "new-password",
												aide: "8 caractères au moins, pas uniquement des chiffres.",
											}
										: { autocomplete: "current-password" })}
								/>
							)}
							{page !== "oubli" && (
								<>
									<input type="hidden" name="cle" />
									<noscript>
										<p class="message erreur">
											Activez JavaScript pour protéger votre mot de passe.
										</p>
									</noscript>
								</>
							)}
							<button class="bouton">{bouton}</button>
						</form>
					)}
					{page === "inscription" && (
						<p>
							Vous avez déjà un compte ? <a href={`/compte/connexion${versSuite}`}>Se connecter</a>
						</p>
					)}
					{page === "connexion" && (
						<p>
							<a href="/compte/oubli">Mot de passe oublié</a> ·{" "}
							<a href={`/compte/inscription${versSuite}`}>Créer un compte</a>
						</p>
					)}
				</section>
			</div>
		</Page>
	);
}
