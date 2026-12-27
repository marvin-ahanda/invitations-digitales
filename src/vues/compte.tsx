import { useContext } from "hono/jsx";
import { googleActif } from "../identite-google.ts";
import { numeroLisible } from "../modele.ts";
import type { Utilisateur } from "../modele.ts";
import { ContexteInfos } from "../rendu.tsx";
import type { Erreurs } from "../saisie.ts";
import { Carrousel } from "./carrousel.tsx";
import { AccordLegal } from "./legal.tsx";
import { Champ, Page } from "./page.tsx";

/** La page qui termine le carton composé sans compte (src/evenements.tsx). */
export const FINIR = "/evenements/nouveau?finir";

const TITRES = {
	inscription: ["Créer un compte", "Créer mon compte"],
	connexion: ["Se connecter", "Se connecter"],
	oubli: ["Mot de passe oublié", "Recevoir le lien"],
	envoye: ["Vérifiez vos e-mails", ""],
	nouveau: ["Nouveau mot de passe", "Enregistrer"],
	perime: ["Ce lien n'est plus valable", ""],
} as const;

/** Le bouton de Google, avec son sigle officiel. Rien tant que ses clés ne sont pas posées. */
export const BoutonGoogle = ({ texte, suite = "" }: { texte: string; suite?: string }) =>
	googleActif() ? (
		<a class="bouton second google" href={`/compte/google${suite}`}>
			<svg viewBox="0 0 48 48" aria-hidden="true">
				<path
					fill="#EA4335"
					d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
				/>
				<path
					fill="#4285F4"
					d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
				/>
				<path
					fill="#FBBC05"
					d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
				/>
				<path
					fill="#34A853"
					d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
				/>
			</svg>
			{texte}
		</a>
	) : null;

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

export const PageMonCompte = ({
	u,
	acces,
	erreurs = {},
}: {
	u: Utilisateur;
	/** Comment ce compte s'ouvre : avec Google, avec un mot de passe, ou les deux. */
	acces: { relie: number; mdp: number };
	erreurs?: Erreurs;
}) => (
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
			{googleActif() && (
				<div class="panneau acces-google">
					<h2>Connexion avec Google</h2>
					{acces.relie ? (
						<>
							<p>Votre compte Google est relié.</p>
							{!!acces.mdp && (
								<form method="post" action="/compte/google/delier">
									<button class="lien">Retirer Google</button>
								</form>
							)}
						</>
					) : (
						<>
							<p>Reliez-le pour vous connecter sans mot de passe.</p>
							<BoutonGoogle texte="Relier mon compte Google" />
						</>
					)}
				</div>
			)}
		</section>
	</Page>
);

/** Google d'abord, puis l'adresse e-mail. */
export const AvecGoogle = ({ suite }: { suite: string }) =>
	googleActif() ? (
		<>
			<BoutonGoogle texte="Continuer avec Google" suite={suite} />
			<p class="ou">ou avec votre adresse e-mail</p>
		</>
	) : null;

/** Les champs d'un écran de compte. public/js/compte.js protège le mot de passe avant l'envoi. */
export function Formulaire({
	page,
	valeurs = {},
	erreurs = {},
	action,
}: {
	page: keyof typeof TITRES;
	valeurs?: Record<string, string>;
	erreurs?: Erreurs;
	/** Quand il n'est pas sur sa propre page : sous une invitation, qui demande déjà un téléphone à l'invité. */
	action?: string;
}) {
	const choisir = page === "inscription" || page === "nouveau";
	return (
		<form method="post" action={action} class="pile" data-mdp={page === "oubli" ? undefined : ""}>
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
				<ChampWhatsapp
					id={action ? "whatsapp" : "telephone"}
					valeur={valeurs["telephone"]}
					erreur={erreurs["telephone"]}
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
						<p class="message erreur">Activez JavaScript pour protéger votre mot de passe.</p>
					</noscript>
				</>
			)}
			<button class="bouton">{TITRES[page][1]}</button>
		</form>
	);
}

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
					{(page === "inscription" || page === "connexion") && (
						<>
							{suite === FINIR && (
								<p class="message">Votre invitation est prête. Connectez-vous pour la voir.</p>
							)}
							<AvecGoogle suite={versSuite} />
						</>
					)}
					{bouton && actif && <Formulaire {...{ page, valeurs, erreurs }} />}
					{page === "inscription" && <AccordLegal />}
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
