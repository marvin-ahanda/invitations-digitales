/** Les pétales de chaque tour, du plus large au cœur. */
const TOURS = [8, 8, 7, 6, 5];

/** Une grande fleur : elle éclôt et le carton sort de son cœur. */
export const Petales = () => (
	<>
		<span class="ombre" />
		<span class="fleur">
			{[20, 85, 150, 210, 275, 335].map((a) => (
				<span class="feuille" style={`--a:${a}deg`} />
			))}
			{TOURS.map((nombre, t) => (
				<span class={`tour t${t}`}>
					{Array.from({ length: nombre }, (_, n) => (
						<span class="petale" style={`--a:${Math.round((n * 360) / nombre + t * 26)}deg`} />
					))}
				</span>
			))}
			<span class="coeur" />
		</span>
		<span class="depart" />
		<span class="sortie" />
	</>
);
