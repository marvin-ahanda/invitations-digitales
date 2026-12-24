import { PoserSigle } from "./sigle.tsx";

/** Un écrin de velours : le couvercle se lève sur un bijou, et le carton jaillit de la pierre. */
export const Ecrin = () => (
	<span class="ecrin">
		<span class="ombre" />
		<span class="satin" />
		<span class="coussin" />
		<span class="halo" />
		<svg class="bijou" viewBox="0 0 100 130">
			<ellipse class="anneau sombre" cx="50" cy="100" rx="35" ry="33" />
			<ellipse class="anneau" cx="50" cy="99" rx="35" ry="33" />
			<ellipse class="anneau clair" cx="49" cy="98" rx="36" ry="34" />
			<g class="pierre">
				<path fill="#dff1fa" d="M30 6L10 28H34Z" />
				<path fill="#fff" d="M30 6H50L34 28Z" />
				<path fill="#c7e3f1" d="M50 6L66 28H34Z" />
				<path fill="#f4fbff" d="M50 6H70L66 28Z" />
				<path fill="#a9cfe3" d="M70 6L90 28H66Z" />
				<path fill="#b9dcec" d="M10 28H34L50 70Z" />
				<path fill="#eaf7fd" d="M34 28H66L50 70Z" />
				<path fill="#8fbdd6" d="M66 28H90L50 70Z" />
				<path class="griffe" d="M14 25L19 24L36 60L50 66L64 60L81 24L86 25L68 64L50 73L32 64Z" />
			</g>
		</svg>
		<span class="etincelle" />
		<span class="depart" />
		<span class="sortie" />
		<span class="socle" />
		<span class="couvercle">
			<span class="ecusson">
				<PoserSigle />
			</span>
			<span class="fermoir" />
		</span>
	</span>
);
