import { PoserSigle } from "./sigle.tsx";

const Battant = ({ cote }: { cote: string }) => (
	<span class={`battant ${cote}`}>
		<span class="moulure haute" />
		<span class="moulure basse" />
		<span class="poignee" />
		<span class="medaillon">
			<PoserSigle />
		</span>
	</span>
);

/** Une double porte en arche. Elle s'ouvre sur la lumière, puis on la franchit. Le mur est l'ombre portée de la baie : elle reste vide. */
export const Porte = () => (
	<span class="baie">
		{["loin gauche", "gauche", "droite", "loin droite"].map((cote) => (
			<span class={`boiserie ${cote}`} />
		))}
		<span class="applique gauche" />
		<span class="applique droite" />
		<span class="sol" />
		<span class="tapis" />
		<span class="cadre" />
		<span class="cle" />
		<span class="lumiere" />
		<Battant cote="gauche" />
		<Battant cote="droite" />
		<span class="fente" />
	</span>
);
