/** Sur un carton que son auteur découvre : le partage, et la fenêtre qui l'arrête (public/js/decouverte.js). */
import { capaciteLisible, nombreLisible } from "../forfaits.ts";
import type { Forfait } from "../forfaits.ts";
import type { Evenement } from "../modele.ts";
import { REPRENDRE } from "./choix.tsx";
import { AvecGoogle, FINIR, Formulaire } from "./compte.tsx";
import { invitesDe, POPULAIRE } from "./forfait.tsx";
import { AccordLegal } from "./legal.tsx";
import { Page } from "./page.tsx";

/** Un visiteur le voit dix secondes, puis se connecte. Un client le regarde tant qu'il veut, et paie pour le partager. */
export type ADecouvrir =
	| {
			/** Le visiteur a déjà eu son temps. */
			fini: boolean;
	  }
	| {
			grille: Array<Forfait>;
			/** Personnes annoncées dans le formulaire. */
			nombre: number;
	  };

const SUITE = `?suite=${encodeURIComponent(FINIR)}`;
const Connexion = () => (
	<>
		<h2 id="arret-titre">
			<span>Connectez-vous</span> pour voir votre invitation
		</h2>
		<p>Elle est prête. Créez votre compte gratuit pour la garder, la revoir et la partager.</p>
		<div class="acces">
			<AvecGoogle suite={SUITE} />
			<Formulaire page="inscription" action={`/compte/inscription${SUITE}`} />
			<AccordLegal />
		</div>
		<p class="liens">
			<a href={`/compte/connexion${SUITE}`}>J'ai déjà un compte</a>
			<a href={REPRENDRE}>Modifier mon invitation</a>
		</p>
	</>
);

const Forfaits = ({
	base,
	grille,
	nombre,
}: {
	base: string;
	grille: Array<Forfait>;
	nombre: number;
}) => (
	<>
		<h2 id="arret-titre">Prenez votre forfait pour partager sur WhatsApp</h2>
		<p>
			Votre invitation est prête à partir. Vous payez une seule fois pour tout l'événement, sans
			abonnement mensuel.
		</p>
		<ul>
			{grille.map((f) => (
				<li class={f.code === POPULAIRE ? "populaire" : undefined}>
					<form method="post" action={`${base}/forfait/nombre`}>
						<input
							type="hidden"
							name="nombre"
							value={nombre >= f.min && nombre <= f.capacite ? nombre : invitesDe(f)}
						/>
						{f.code === POPULAIRE && <small class="prefere">Le plus populaire</small>}
						<h3>{f.nom}</h3>
						<p class="prix">
							{nombreLisible(f.prix)} <small>FCFA</small>
						</p>
						<p class="capacite">{capaciteLisible(f.capacite)}</p>
						<ul>
							{f.contenu.points.slice(0, 4).map((p) => (
								<li>{p}</li>
							))}
						</ul>
						<button>Choisir {f.nom}</button>
					</form>
				</li>
			))}
		</ul>
	</>
);

export const Decouverte = ({ e, d }: { e: Evenement; d: ADecouvrir }) => {
	const base = `/evenements/${e.code}`,
		client = "grille" in d;
	return (
		<>
			<nav class="partage" aria-label="Votre invitation">
				<button type="button" data-partager>
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M12 15V4M7.5 8 12 3.5 16.5 8M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13" />
					</svg>
					Partager sur WhatsApp
				</button>
				<a href={client ? base : REPRENDRE}>{client ? "Gérer" : "Modifier"}</a>
			</nav>
			<dialog
				id="arret"
				class={client ? "arret forfaits" : "arret"}
				aria-labelledby="arret-titre"
				data-visiteur={client ? undefined : ""}
				data-fini={!client && d.fini ? "" : undefined}
			>
				{client ? <Forfaits base={base} grille={d.grille} nombre={d.nombre} /> : <Connexion />}
				<button type="button" class="fermer" aria-label="Revenir à l'invitation">
					<svg viewBox="0 0 24 24" aria-hidden="true">
						<path d="M6 6l12 12M18 6L6 18" />
					</svg>
				</button>
			</dialog>
		</>
	);
};

/** Le temps que le navigateur envoie le carton qu'il gardait. */
export const Attendre = ({ script }: { script: "decouvrir" | "finir" }) => (
	<Page titre="Votre invitation" scripts={[script]}>
		<section class="etroit finir">
			<h1>Votre invitation arrive</h1>
			<p role="status" id="etat-finir">
				Encore quelques secondes…
			</p>
			<progress id="progres-finir" max={1} value={script === "finir" ? 0 : undefined} />
			<div class="actions" id="echec-finir" hidden>
				<button type="button" class="bouton">
					Réessayer
				</button>
			</div>
			<noscript>
				<p class="message erreur">Activez JavaScript pour voir votre invitation.</p>
			</noscript>
		</section>
	</Page>
);
