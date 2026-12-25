/** Le plan de table. Tout ce qui bouge est dessiné par public/js/tables.js, à partir du plan joint à la page. */
import { raw } from "hono/html";
import type { Gere } from "../acces.ts";
import { dateLongue } from "../modele.ts";
import { MAX_PLACES, MAX_TABLES } from "../tables.tsx";
import { Champ, Page } from "./page.tsx";

export const PlanTables = ({ e, plan }: { e: Gere; plan: string }) => (
	<Page titre="Plan de table" scripts={["tables"]}>
		<section class="contenu plan" data-plan={`/evenements/${e.code}/tables`}>
			<p class="retour">
				<a href={`/evenements/${e.code}`}>{e.titre}</a>
			</p>
			<div class="ligne">
				<h1>Plan de table</h1>
				<div class="outils" data-actions hidden>
					<button type="button" class="bouton petit" data-auto>
						Placer automatiquement
					</button>
					<button type="button" class="bouton petit second" data-imprimer>
						Imprimer
					</button>
				</div>
			</div>
			<noscript>
				<p class="message erreur">Activez JavaScript pour composer votre plan de table.</p>
			</noscript>
			<p class="bilan-plan" data-bilan />
			<div class="etat" role="status" data-avis hidden>
				<p />
				<button type="button" class="lien" data-annuler>
					Annuler
				</button>
			</div>

			<details class="panneau nouvelles-tables" data-creer>
				<summary>Ajouter des tables</summary>
				<form class="pile" data-action="ajouter">
					<div class="trois">
						<Champ
							nom="nombre"
							label="Combien"
							type="number"
							min={1}
							max={MAX_TABLES}
							value={1}
							required
						/>
						<Champ
							nom="places"
							label="Places"
							type="number"
							min={1}
							max={MAX_PLACES}
							value={10}
							required
						/>
						<Champ nom="nom" label="Nom" value="Table" maxlength={36} required />
					</div>
					<label class="case">
						<input type="checkbox" name="reservee" value="1" />
						<span>Réservée : le placement automatique ne la remplit pas</span>
					</label>
					<button class="bouton petit">Ajouter</button>
				</form>
			</details>

			<div class="salle">
				<section class="panneau a-placer" data-table="0">
					<h2>À placer</h2>
					<input type="search" placeholder="Chercher un invité" aria-label="Chercher un invité" />
					<ul />
					<p class="vide" hidden />
				</section>
				<ul class="tables" />
			</div>

			<div class="barre-choix" hidden>
				<p aria-live="polite" />
				<select aria-label="Placer à" />
				<button type="button" class="lien" data-vider>
					Annuler
				</button>
			</div>

			<label class="case" data-montrer hidden>
				<input type="checkbox" />
				<span>Chaque invité lit sa table sur son carton, dès qu'il a répondu présent</span>
			</label>
		</section>
		<section class="feuille" aria-hidden="true">
			<h1>{e.titre}</h1>
			<p>
				Plan de table, {dateLongue(e.date)}, {e.lieu}
			</p>
			<div class="feuille-tables" />
			<h2>Liste alphabétique</h2>
			<ul class="feuille-liste" />
		</section>
		<script type="application/json" id="plan">
			{raw(plan.replaceAll("<", String.raw`\u003c`))}
		</script>
	</Page>
);
