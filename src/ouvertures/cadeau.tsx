import { PoserSigle } from "./sigle.tsx";

/** Un paquet enrubanné : le nœud se défait, le couvercle s'envole et le carton jaillit de la boîte. */
export const Cadeau = () => (
	<>
		<span class="rayons" />
		<span class="ombre" />
		<span class="fond-boite" />
		<span class="depart" />
		<span class="sortie" />
		<span class="boite">
			<span class="ruban" />
			<span class="etiquette">
				<PoserSigle />
			</span>
		</span>
		<span class="couvercle">
			<span class="ruban" />
			<svg class="noeud" viewBox="-60 -62 120 66">
				<path class="pan-ruban" d="M-2 -4L-30 20L-20 21L-17 31L4 -2Z" />
				<path class="pan-ruban" d="M2 -4L30 20L20 21L17 31L-4 -2Z" />
				<g class="boucle gauche">
					<path class="clair" d="M0 -6C-14 -34 -46 -56 -55 -38C-62 -20 -30 -2 0 -6Z" />
					<path class="sombre" d="M0 -6C-16 -22 -38 -38 -46 -31C-50 -20 -26 -6 0 -6Z" />
					<path class="clair" d="M0 -6C-14 -13 -30 -21 -37 -20C-36 -11 -18 -5 0 -6Z" />
				</g>
				<g class="boucle droite">
					<path class="clair" d="M0 -6C14 -34 46 -56 55 -38C62 -20 30 -2 0 -6Z" />
					<path class="sombre" d="M0 -6C16 -22 38 -38 46 -31C50 -20 26 -6 0 -6Z" />
					<path class="clair" d="M0 -6C14 -13 30 -21 37 -20C36 -11 18 -5 0 -6Z" />
				</g>
				<path class="attache" d="M-9 -13Q0 -17 9 -13Q12 -5 9 3Q0 6 -9 3Q-12 -5 -9 -13Z" />
				<path class="sombre" d="M-4 -13Q-6 -5 -4 3L-1 4Q-3 -5 -1 -14Z" />
			</svg>
		</span>
	</>
);
