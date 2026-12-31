/**
 * Ce que le client change lui-même : la police de chaque information, les textes de la première page, et les témoignages
 * d'un hommage. public/js/retouches.js anime ces parties et garde tout dans le champ « premiere ».
 */
import { raw } from "hono/html";
import { FAMILLES, INFORMATIONS, nomPolice, stylePolice } from "../polices.ts";
import { AUTRE_LIEN } from "../saisie.ts";
import { MAX_RETOUCHE, MAX_TEMOIGNAGES, TEMOIN } from "../style.ts";
import type { Style, Temoignage } from "../style.ts";

/** Ces informations ne se lisent que sur la première page. */
const DE_LA_PAGE = new Set(["titre", "age", "mots"]);

/** Dessinée une seule fois, au démarrage. Une police ne se charge que quand son nom arrive à l'écran. */
const LISTE = (
	<>
		{FAMILLES.map((f) => (
			<section data-famille={f.cle}>
				<h3>{f.nom}</h3>
				<div>
					{f.polices.map(([cle, nom]) => (
						<button type="button" data-police={cle} aria-pressed="false">
							<span />
							<small>{nom}</small>
						</button>
					))}
				</div>
			</section>
		))}
	</>
).toString();
const NOMBRE = FAMILLES.reduce((n, f) => n + f.polices.length, 0);

/** Le champ caché, et une ligne par information : sa police du moment. */
export const ChoixPolices = ({ s }: { s: Style }) => (
	<fieldset class="choix-polices">
		<legend>La police de chaque information</legend>
		<p>
			{NOMBRE} polices, choisies une par une. Touchez une information pour changer la sienne : elle
			change sur la première page et dans la suite du carton.
		</p>
		<input
			type="hidden"
			name="premiere"
			value={JSON.stringify({ polices: s.polices, retouches: s.retouches })}
		/>
		<ul>
			{Object.entries(INFORMATIONS).map(([k, nom]) => (
				<li data-page={DE_LA_PAGE.has(k) ? "" : undefined}>
					<button type="button" data-info={k}>
						<span>{nom}</span>
						<b style={stylePolice(s.polices, k)}>{nomPolice(s.polices[k] ?? "") || "Du modèle"}</b>
					</button>
				</li>
			))}
		</ul>
	</fieldset>
);

/** Les textes que porte la première page. La liste vient de l'aperçu, qui sait ce que ce modèle écrit. */
export const TextesPage = () => (
	<fieldset id="textes-page" hidden>
		<legend>Les textes de la première page</legend>
		<p>
			Réécrivez, changez de police ou retirez ce que vous voulez. Vous pouvez aussi toucher un texte
			directement sur l'aperçu.
		</p>
		<ul />
		<button type="button" class="lien" data-tout-remettre hidden>
			Remettre tous les textes d'origine
		</button>
	</fieldset>
);

/** L'atelier : l'aperçu d'un côté, le texte touché et toutes les polices de l'autre. */
export const Atelier = () => (
	<dialog id="atelier" aria-labelledby="atelier-titre">
		<form method="dialog" class="fermer">
			<button aria-label="Fermer">
				<svg viewBox="0 0 24 24" aria-hidden="true">
					<path d="M6 6l12 12M18 6 6 18" />
				</svg>
			</button>
		</form>
		<div class="vue" />
		<div class="cote">
			<h2 id="atelier-titre">Police</h2>
			<div class="reecrire">
				<label class="etiquette" for="texte-page">
					Le texte
				</label>
				<input id="texte-page" maxlength={MAX_RETOUCHE} autocomplete="off" />
				<p class="aide">
					Ne change que la première page. La suite du carton garde ce que dit le formulaire.
				</p>
				<div class="sur-ce-texte">
					<button type="button" class="bouton second petit" data-retirer>
						Retirer ce texte
					</button>
					<button type="button" class="lien" data-remettre hidden>
						Remettre le texte d'origine
					</button>
				</div>
			</div>
			<nav aria-label="Familles de polices">
				{FAMILLES.map((f) => (
					<button type="button" data-vers={f.cle}>
						{f.nom}
					</button>
				))}
			</nav>
			<div class="liste-polices">
				<button type="button" class="du-modele" data-police="" aria-pressed="false">
					Police du modèle
				</button>
				{raw(LISTE)}
			</div>
			<form method="dialog" class="fini">
				<button class="bouton">Terminé</button>
			</form>
		</div>
	</dialog>
);

// ---------- Les témoignages d'un hommage ----------

const LIENS = [
	["Époux, épouse", ["Son époux", "Son épouse", "Sa coépouse"]],
	[
		"Enfants",
		["Son fils", "Sa fille", "Son gendre", "Sa belle-fille", "Son filleul", "Sa filleule"],
	],
	[
		"Parents",
		["Son père", "Sa mère", "Son beau-père", "Sa belle-mère", "Son parrain", "Sa marraine"],
	],
	["Frères et sœurs", ["Son frère", "Sa sœur", "Son beau-frère", "Sa belle-sœur"]],
	["Petits-enfants", ["Son petit-fils", "Sa petite-fille", "Ses petits-enfants"]],
	["Famille", ["Son oncle", "Sa tante", "Son neveu", "Sa nièce", "Son cousin", "Sa cousine"]],
	["Proches", ["Son ami", "Son amie", "Son collègue", "Sa collègue", "Son voisin", "Sa voisine"]],
] as const;
const CONNUS = new Set<string>(LIENS.flatMap(([, x]) => x));

const Temoin = ({ t }: { t?: Temoignage }) => {
	const autre = !!t?.lien && !CONNUS.has(t.lien);
	return (
		<div class="temoin">
			<label class="large">
				<span>Son témoignage</span>
				<textarea
					name="temoin_texte[]"
					rows={4}
					maxlength={TEMOIN.texte}
					placeholder="Maman nous a appris la patience et le partage. Sa maison était ouverte à tous."
				>
					{t?.texte ?? ""}
				</textarea>
			</label>
			<label>
				<span>Signé par</span>
				<input
					name="temoin_nom[]"
					value={t?.nom}
					maxlength={TEMOIN.nom}
					placeholder="Samuel Mbarga"
				/>
			</label>
			<label>
				<span>Son lien avec la personne honorée</span>
				<select name="temoin_lien[]">
					<option value="">Choisissez</option>
					{LIENS.map(([groupe, liens]) => (
						<optgroup label={groupe}>
							{liens.map((l) => (
								<option value={l} selected={t?.lien === l}>
									{l}
								</option>
							))}
						</optgroup>
					))}
					<option value={AUTRE_LIEN} selected={autre}>
						Autre : je l'écris
					</option>
				</select>
			</label>
			<label class="large autre-lien">
				<span>Précisez ce lien</span>
				<input
					name="temoin_autre[]"
					value={autre ? t.lien : ""}
					maxlength={TEMOIN.lien}
					placeholder="Chef de son village"
				/>
			</label>
			<button type="button" class="lien" data-retirer-ligne>
				Retirer ce témoignage
			</button>
		</div>
	);
};
export const Temoins = ({
	s,
	montre,
	erreur,
}: {
	s: Style;
	montre: boolean;
	erreur: string | undefined;
}) => (
	<fieldset id="temoins" data-max={MAX_TEMOIGNAGES} hidden={!montre}>
		<legend>Les témoignages</legend>
		<p>
			Facultatif. Ce que disent les proches, chacun signé de son nom et de son lien : son époux, sa
			sœur, son ami…
		</p>
		{(s.temoignages.length ? s.temoignages : [undefined]).map((t) => (
			<Temoin {...(t ? { t } : {})} />
		))}
		<button type="button" class="lien" id="ajouter-temoin">
			Ajouter un témoignage
		</button>
		{erreur && <p class="erreur-champ">{erreur}</p>}
	</fieldset>
);
