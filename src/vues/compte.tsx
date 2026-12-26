import { useContext } from "hono/jsx";
import { numeroLisible } from "../modele.ts";
import type { Utilisateur } from "../modele.ts";
import { ContexteInfos } from "../rendu.tsx";
import type { Erreurs } from "../saisie.ts";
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

/** Le numéro où l'on joint le client et où il reçoit une musique ou une vidéo commandée. */
export const ChampWhatsapp = ({
	valeur = "",
	erreur,
	label = "Votre numéro WhatsApp",
	aide = "Nous vous y écrivons. Hors du Cameroun, commencez par + et l'indicatif.",
	id = "telephone",
}: {
	valeur?: string | undefined;
	erreur?: string | undefined;
	label?: string;
	aide?: string;
	/** Quand la page en a plusieurs. */
	id?: string;
}) => (
	<Champ
		nom={id}
		name="telephone"
		label={label}
		type="tel"
		value={numeroLisible(valeur)}
		erreur={erreur}
		required
		maxlength={30}
		pattern={String.raw`[+0-9 \(\).\-]{8,30}`}
		title="Un numéro de téléphone, comme 6 55 44 33 22"
		placeholder="6 55 44 33 22"
		autocomplete="tel"
		aide={aide}
	/>
);

/** Sur « Mes cartons », tant qu'un compte ouvert autrefois n'a pas donné son numéro. */
export function DemandeWhatsapp() {
	const { utilisateur } = useContext(ContexteInfos);
	return utilisateur && !utilisateur.telephone && !utilisateur.admin ? (
		<form method="post" action="/compte" class="panneau demande">
			<ChampWhatsapp />
			<button class="bouton">Enregistrer</button>
		</form>
	) : null;
}

export const PageMonCompte = ({ u, erreurs = {} }: { u: Utilisateur; erreurs?: Erreurs }) => (
	<Page titre="Mon compte">
		<section class="etroit">
			<h1>Mon compte</h1>
			<form method="post" class="pile">
				<Champ
					nom="prenom"
					label="Prénom"
					value={u.prenom}
					erreur={erreurs["prenom"]}
					required
					maxlength={60}
					autocomplete="given-name"
				/>
				<ChampWhatsapp valeur={u.telephone} erreur={erreurs["telephone"]} />
				<Champ
					nom="email"
					label="Adresse e-mail"
					value={u.email}
					readonly
					aide="Elle sert à vous connecter et ne se change pas ici."
				/>
				<button class="bouton">Enregistrer</button>
			</form>
		</section>
	</Page>
);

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
		versSuite = suite ? `?suite=${encodeURIComponent(suite)}` : "";
	const choisir = page === "inscription" || page === "nouveau";
	return (
		<Page titre={titre} scripts={bouton && actif && page !== "oubli" ? ["compte"] : []}>
			<div class="seuil">
				<Carrousel />
				<section class="etroit">
					<h1>{titre}</h1>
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
								<ChampWhatsapp valeur={valeurs["telephone"]} erreur={erreurs["telephone"]} />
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
