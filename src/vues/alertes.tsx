/** La page « Notifications » et le bloc qui les active sur un appareil (public/js/alertes.js). */
import { phraseReponse } from "../alertes.tsx";
import { Page } from "./page.tsx";

export interface LigneAlerte {
	id: number;
	invite_id: number;
	nom: string;
	titre: string;
	code: string;
	reponse: string;
	presents: number;
	message: string;
	change: number;
	le: number;
	nouvelle: number;
}

/** Vide sans JavaScript : le navigateur seul sait ce que cet appareil permet. */
export const Activer = ({
	compact = false,
	pour = "reponses",
}: {
	compact?: boolean;
	/** Les commandes : pour le propriétaire du site. */
	pour?: "reponses" | "commandes";
}) => (
	<div class="etat alertes" data-alertes={compact ? "compact" : "complet"} data-pour={pour} hidden>
		<p role="status" />
		<div />
	</div>
);

const ilYa = (le: number) => {
	const m = Math.round((Date.now() - le) / 60_000);
	return m < 1
		? "à l'instant"
		: m < 60
			? `il y a ${m}\u00A0min`
			: m < 1440
				? `il y a ${Math.round(m / 60)}\u00A0h`
				: `il y a ${Math.round(m / 1440)}\u00A0j`;
};

export const PageAlertes = ({
	lignes,
	courriel,
}: {
	lignes: Array<LigneAlerte>;
	/** Rien quand le site n'envoie pas d'e-mail, ou sans compte. */
	courriel: boolean | null;
}) => (
	<Page titre="Notifications">
		<section class="contenu etroit pile">
			<h1>Notifications</h1>
			<Activer />
			{courriel !== null && (
				<form method="post" action="/notifications/courriel" class="etat">
					<p>
						{courriel
							? "Vous recevez aussi les réponses par e-mail. Les jours de forte affluence, les dernières ne sont que sur cette page."
							: "Vous ne recevez pas d'e-mail."}
					</p>
					<button class="lien" name="oui" value={courriel ? "0" : "1"}>
						{courriel ? "Ne plus en recevoir" : "Recevoir un e-mail"}
					</button>
				</form>
			)}
			{lignes.length ? (
				<ul class="reponses">
					{lignes.map((a) => (
						<li class={a.nouvelle ? "nouvelle" : undefined} data-reponse={a.reponse}>
							<a href={`/evenements/${a.code}?q=${encodeURIComponent(a.nom)}`}>
								<strong>{phraseReponse(a.nom, a.reponse, a.presents)}</strong>
								{a.message && <q>{a.message}</q>}
								<small>
									{a.titre}, {ilYa(a.le)}
									{a.change ? ", réponse changée" : ""}
								</small>
							</a>
						</li>
					))}
				</ul>
			) : (
				<p class="vide">Les réponses de vos invités s'afficheront ici, dès qu'ils répondent.</p>
			)}
		</section>
	</Page>
);
