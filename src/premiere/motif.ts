/** Un semis de losanges aux couleurs du carton : la doublure de l'enveloppe, la reliure du livre. */
import { melanger } from "../couleur.ts";

/** Une image écrite dans son adresse : elle n'est demandée à personne. */
export function motif(velours: string, metal: string): string {
	const fin = melanger(velours, metal, 0.42),
		svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 360 640'><pattern id='m' width='30' height='40' patternUnits='userSpaceOnUse'><path d='M15 4l5 16-5 16-5-16zM0 20h6m18 0h6' fill='${fin}' stroke='${fin}' stroke-width='.8'/><path d='M0 0l4 0-4 9zM30 0l-4 0 4 9zM0 40l4 0-4-9zM30 40l-4 0 4-9z' fill='${fin}'/></pattern><path d='M0 0h360v640H0z' fill='${velours}'/><path d='M0 0h360v640H0z' fill='url(#m)'/></svg>`;
	return `data:image/svg+xml,${svg.replaceAll("#", "%23").replaceAll("<", "%3C").replaceAll(">", "%3E").replaceAll("'", "%27").replaceAll(" ", "%20")}`;
}
