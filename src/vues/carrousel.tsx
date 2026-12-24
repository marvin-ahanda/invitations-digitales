import { BANDES, EXTRAITS } from "../bandes.ts";

/** Une ligne de cartons : AVIF, ou une version légère pour les navigateurs qui ne le lisent pas. */
const Ligne = ({ nom }: { nom: string }) => (
	<picture>
		<source srcset={`/bandes/${nom}.avif`} type="image/avif" />
		<img src={`/bandes/${nom}.webp`} alt="" decoding="async" fetchpriority="high" />
	</picture>
);

/** Les trois lignes qui défilent : mariages, anniversaires, autres fêtes. Chacune se répète pour tourner sans fin. */
export const Carrousel = () => (
	<div class="bandes" aria-hidden="true">
		<div>
			{BANDES.map(({ nom, longueur }) => (
				<p style={`--n:${longueur}`}>
					<Ligne nom={nom} />
					<Ligne nom={nom} />
					<Ligne nom={nom} />
				</p>
			))}
		</div>
	</div>
);

/** Quatre cartons entiers, découpés dans les lignes du carrousel : rien de plus à télécharger. */
export const Extraits = () => (
	<>
		{EXTRAITS.map(({ nom, x }) => (
			<i
				class="extrait"
				style={`--n:${BANDES.find((b) => b.nom === nom)!.longueur};--x:${x}`}
				aria-hidden="true"
			>
				<Ligne nom={nom} />
			</i>
		))}
	</>
);
