declare module "*/repertoire.js" {
	export interface Contact {
		nom: string;
		tels: Array<string>;
	}
	export function lireRepertoire(texte: string): Array<Contact>;
}
