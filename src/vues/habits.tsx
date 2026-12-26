/** Les couleurs et les écritures proposées : les mêmes dans le formulaire d'un carton et dans « Personnaliser ». */
import type { Child } from "hono/jsx";
import { ECRITURES } from "../ecritures.ts";
import { PALETTES } from "../style.ts";
import type { Style } from "../style.ts";

/** Une palette en trois touches : le fond, les textes, l'accent. */
export const Palettes = ({
	s,
	origine,
	children,
}: {
	s: Style;
	/** Le nom du premier choix, qui garde les couleurs du carton. */
	origine: string;
	children?: Child;
}) => (
	<div class="palettes">
		{children}
		<label>
			<input type="radio" name="palette" value="" checked={!s.palette} />
			<span class="teintes modele">Aa</span>
			{origine}
		</label>
		{Object.entries(PALETTES).map(([k, p]) => (
			<label>
				<input
					type="radio"
					name="palette"
					value={k}
					checked={s.palette === k}
					data-teintes={`${p.fond},${p.encre},${p.accent}`}
				/>
				<span
					class="teintes"
					style={`background:${p.fond};color:${p.accent};--trait-encre:${p.encre}`}
				>
					Aa
				</span>
				{p.nom}
			</label>
		))}
		<label>
			<input type="radio" name="palette" value="libre" checked={s.palette === "libre"} />
			<span class="teintes arc">Aa</span>
			Mes couleurs
		</label>
	</div>
);

/** Les trois couleurs que choisit le client, sous « Mes couleurs ». */
export const MesCouleurs = ({ couleurs }: { couleurs: NonNullable<Style["couleurs"]> }) => (
	<div class="mes-couleurs">
		{(
			[
				["fond", "Fond"],
				["encre", "Textes"],
				["accent", "Titres et boutons"],
			] as const
		).map(([k, nom]) => (
			<label>
				<input type="color" name={`couleur_${k}`} value={couleurs[k]} />
				{nom}
			</label>
		))}
		<small>Une couleur trop proche du fond est ajustée, pour que tout se lise.</small>
	</div>
);

/** Chaque écriture montre ce texte. */
export const Ecritures = ({
	choisie,
	texte,
	origine,
}: {
	choisie: string;
	texte: string;
	origine: string;
}) => (
	<div class="ecritures">
		<label>
			<input type="radio" name="ecriture" value="" checked={!choisie} />
			<span>
				<b>{origine}</b>
			</span>
		</label>
		{Object.entries(ECRITURES).map(([k, x]) => {
			const [, police, graisse] = /^(.+?)(?:-(\d+))?$/.exec(x.police)!;
			return (
				<label>
					<input type="radio" name="ecriture" value={k} checked={choisie === k} />
					<span>
						<i
							style={`font-family:'${police}';font-weight:${graisse ?? 400};font-size:${Math.round(11.5 / x.chasse)}px`}
						>
							{texte.length > 24 ? "Vous êtes invités" : texte}
						</i>
						{x.nom}
					</span>
				</label>
			);
		})}
	</div>
);
