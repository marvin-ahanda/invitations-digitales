/** Le plan du lieu : un dessin aux couleurs du carton, que la vraie carte Google remplace (public/js/carton.js). */
import { lieuCarte } from "../modele.ts";
import type { Evenement } from "../modele.ts";

export const Plan = ({ e }: { e: Evenement }) => {
	const { image, itineraire } = lieuCarte(e);
	return (
		<a class="plan" href={itineraire} data-plan={image} target="_blank" rel="noopener noreferrer">
			<svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
				<path class="eau" d="M-10 150c46-26 74 14 118-8s54-6 96 10 80 0 130-18v80H-10Z" />
				<path class="parc" d="M206 18h72q10 0 10 10v38q0 10-10 10h-52q-20 0-20-20Z" />
				<g class="rues">
					<path d="M-10 58 330 96M-10 118l340-22M64-10l26 220M150-10l-10 220M232-10l-30 220" />
					<path
						class="fines"
						d="M-10 24l340 34M108 63l12 78M182 78l-6 60M262-10l20 120M20-10l18 190"
					/>
				</g>
				<path
					class="epingle"
					d="M160 48c-17 0-30 13-30 30 0 22 30 46 30 46s30-24 30-46c0-17-13-30-30-30Z"
				/>
				<circle class="centre" cx="160" cy="78" r="11" />
			</svg>
			<span>Voir le plan</span>
		</a>
	);
};
