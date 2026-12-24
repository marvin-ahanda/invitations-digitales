import { PoserSigle } from "./sigle.tsx";

/** Un livre relié : la couverture s'ouvre, les pages tournent, et la dernière est le carton. */
export const Livre = () => (
	<span class="livre">
		<span class="ombre" />
		<span class="dos" />
		<span class="tranche" />
		<span class="depart" />
		<span class="sortie" />
		{[3, 2, 1].map((n) => (
			<span class={`page n${n}`} />
		))}
		<span class="couverture">
			<span class="plat">
				<span class="mors" />
				<span class="cadre" />
				{["haut", "bas"].map((cote) => (
					<svg class={`coin ${cote}`} viewBox="0 0 40 40">
						<path d="M0 0H34Q40 0 40 6V40C36 40 34 36 33 31C31 19 21 9 9 7C4 6 0 4 0 0Z" />
						<path
							fill="url(#jour)"
							d="M0 0H34Q40 0 40 6V40C36 40 34 36 33 31C31 19 21 9 9 7C4 6 0 4 0 0Z"
						/>
						<circle class="rivet" cx="31.500" cy="8.500" r="2.300" />
					</svg>
				))}
				<span class="ecusson">
					<PoserSigle />
				</span>
				<span class="dorure haut" />
				<span class="dorure bas" />
			</span>
			<span class="garde" />
		</span>
	</span>
);
