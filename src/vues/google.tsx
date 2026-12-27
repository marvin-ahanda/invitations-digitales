import type { Erreurs } from "../saisie.ts";
import { Carrousel } from "./carrousel.tsx";
import { ChampWhatsapp } from "./compte.tsx";
import { AccordLegal } from "./legal.tsx";
import { Champ, Page } from "./page.tsx";

/** Après Google : il manque le numéro WhatsApp, ou la preuve que le compte existant est bien à la même personne. */
export const PageSuiteGoogle = ({
	email,
	prenom = "",
	telephone = "",
	connu = false,
	sure = false,
	erreurs = {},
}: {
	email: string;
	prenom?: string;
	telephone?: string;
	/** Cette adresse a déjà un compte. */
	connu?: boolean;
	/** Google suffit à remplacer un mot de passe oublié. */
	sure?: boolean;
	erreurs?: Erreurs;
}) => (
	<Page titre={connu ? "Relier Google" : "Dernière étape"} scripts={connu ? ["compte"] : []}>
		<div class="seuil">
			<Carrousel />
			<section class="etroit">
				<h1>{connu ? "Relier Google" : "Dernière étape"}</h1>
				{connu ? (
					<>
						<p>
							Vous avez déjà un compte avec <strong>{email}</strong>. Entrez son mot de passe une
							dernière fois : ensuite, Google suffira.
						</p>
						<form method="post" action="/compte/google/confirmer" class="pile" data-mdp="">
							<input
								type="email"
								name="email"
								value={email}
								autocomplete="username"
								hidden
								readonly
							/>
							<Champ
								nom="mdp"
								name={undefined}
								label="Mot de passe"
								type="password"
								erreur={erreurs["mdp"]}
								required
								autocomplete="current-password"
							/>
							<input type="hidden" name="cle" />
							<button class="bouton">Relier et continuer</button>
						</form>
						{sure && (
							<details class="sans-mdp">
								<summary>Mot de passe oublié</summary>
								<form method="post" action="/compte/google/sans-mot-de-passe" class="pile">
									<p>
										Google a confirmé votre adresse. Vous pouvez continuer sans mot de passe :
										l'ancien ne servira plus, et vos autres appareils seront déconnectés.
									</p>
									<button class="bouton second">Continuer avec Google seul</button>
								</form>
							</details>
						)}
					</>
				) : (
					<>
						<p>
							Votre adresse <strong>{email}</strong> est confirmée par Google.
						</p>
						<form method="post" action="/compte/google/suite" class="pile">
							<Champ
								nom="prenom"
								label="Prénom"
								value={prenom}
								erreur={erreurs["prenom"]}
								required
								maxlength={60}
								autocomplete="given-name"
							/>
							<ChampWhatsapp valeur={telephone} erreur={erreurs["telephone"]} />
							<button class="bouton">Créer mon compte</button>
							<AccordLegal />
						</form>
					</>
				)}
			</section>
		</div>
	</Page>
);
