/** Un rideau de théâtre sous un projecteur : il s'écarte, puis la lumière monte sur le carton. */
export const Rideau = () => (
	<>
		<span class="salle" />
		{["gauche", "droite"].map((cote) => (
			<span class={`pan ${cote}`}>
				<span class="galon" />
				<span class="franges" />
			</span>
		))}
		<span class="projecteur" />
		<span class="lambrequin">
			{Array.from({ length: 5 }, () => (
				<span class="feston">
					<span class="tombe" />
				</span>
			))}
			<span class="bandeau-haut" />
		</span>
	</>
);
