import { BANDES, PLACES } from "../bandes.ts";

/** Une ligne de cartons : AVIF, ou une version légère pour les navigateurs qui ne le lisent pas. */
const Ligne = ({ nom }: { nom: string }) => (
	<picture>
		<source srcset={`/bandes/${nom}.avif`} type="image/avif" />
		<img src={`/bandes/${nom}.webp`} alt="" decoding="async" fetchpriority="high" />
	</picture>
);

/** Les deux lignes qui défilent : mariages, puis anniversaires. Chacune se répète pour tourner sans fin. */
export const Carrousel = () => (
	<div class="bandes" aria-hidden="true">
		<div>
			{BANDES.slice(0, 2).map(({ nom, longueur }) => (
				<p style={`--n:${longueur}`}>
					<Ligne nom={nom} />
					<Ligne nom={nom} />
					<Ligne nom={nom} />
				</p>
			))}
		</div>
	</div>
);

/** Un carton découpé dans sa ligne d'images : rien de plus à télécharger. --h est sa hauteur. */
export const Extrait = ({ cle }: { cle: string }) => {
	const { nom, x } = PLACES[cle];
	return (
		<i
			class="extrait"
			style={`--n:${BANDES.find((b) => b.nom === nom)!.longueur};--x:${x}`}
			aria-hidden="true"
		>
			<Ligne nom={nom} />
		</i>
	);
};

/** Les quatre cartons posés autour du dernier « Créer mon carton », en bas de l'accueil. */
export const Extraits = () => (
	<>
		{["clarisse-et-boris", "ornella", "vanessa", "eden"].map((cle) => (
			<Extrait cle={cle} />
		))}
	</>
);
