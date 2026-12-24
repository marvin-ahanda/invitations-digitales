/** Les affiches : des cartons complets, avec une place pour la photo du client. */
import { titreComplet } from "../modele.ts";
import type { Evenement } from "../modele.ts";
import { Adieu } from "./adieu.tsx";
import { Boss } from "./boss.tsx";
import { Chiffres } from "./chiffres.tsx";
import { Ciel } from "./ciel.tsx";
import { Coeurs } from "./coeurs.tsx";
import { Confettis } from "./confettis.tsx";
import { donnees } from "./donnees.ts";
import { Drape } from "./drape.tsx";
import { Emeraude } from "./emeraude.tsx";
import { Ocre } from "./ocre.tsx";
import { Petales } from "./petales.tsx";
import { H, L } from "./pieces.tsx";
import type { Dessin } from "./pieces.tsx";
import { Toque } from "./toque.tsx";

/** Les mêmes clés que AFFICHES, dans src/themes.ts. */
export const DESSINS: Record<string, Dessin> = {
	coeurs: Coeurs,
	petales: Petales,
	ocre: Ocre,
	emeraude: Emeraude,
	drape: Drape,
	ciel: Ciel,
	confettis: Confettis,
	boss: Boss,
	chiffres: Chiffres,
	toque: Toque,
	adieu: Adieu,
};

export function Affiche({
	e,
	cle,
	invite,
	photo,
	photo2,
}: {
	e: Evenement;
	cle: string;
	invite?: string;
	photo?: string;
	photo2?: string;
}) {
	const Contenu = DESSINS[cle],
		d = donnees(e, invite);
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			viewBox={`0 0 ${L} ${H}`}
			role="img"
			aria-label={`${titreComplet(e)}, ${d.date}, ${d.heure}, ${d.lieu}`}
		>
			<Contenu d={d} {...(photo ? { photo } : {})} {...(photo2 ? { photo2 } : {})} />
		</svg>
	);
}
