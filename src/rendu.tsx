import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { createContext } from "hono/jsx";
import type { Utilisateur } from "./modele.ts";

export type Env = {
	Variables: {
		utilisateur: Utilisateur | null;
		/** Empreinte de l'appareil où un auxiliaire a ouvert son lien. */
		appareil: string | null;
	};
};

export interface Infos {
	utilisateur: Utilisateur | null;
	/** Un lien d'auxiliaire a été ouvert sur cet appareil. */
	auxiliaire: boolean;
	message: { texte: string; erreur: boolean } | null;
	/** Adresse demandée, pour signaler la page ouverte dans l'en-tête. */
	chemin: string;
}
export const ContexteInfos = createContext<Infos>({
	utilisateur: null,
	auxiliaire: false,
	message: null,
	chemin: "",
});

/** Message montré une fois, sur la page suivante. */
export function message(c: Context<Env>, texte: string, erreur = false) {
	setCookie(c, "message", JSON.stringify({ texte, erreur }), {
		path: "/",
		httpOnly: true,
		sameSite: "Lax",
		maxAge: 60,
	});
}

export function afficher(
	c: Context<Env>,
	page: unknown,
	statut: 200 | 403 | 404 | 409 | 410 | 422 | 429 | 500 = 200,
) {
	let m: Infos["message"] = null;
	const brut = getCookie(c, "message");
	if (brut) {
		deleteCookie(c, "message", { path: "/" });
		try {
			m = JSON.parse(brut) as Infos["message"];
		} catch {
			// cookie abîmé : on l'ignore
		}
	}
	return c.html(
		<ContexteInfos.Provider
			value={{
				utilisateur: c.var.utilisateur ?? null,
				auxiliaire: !!c.var.appareil,
				message: m,
				chemin: c.req.path,
			}}
		>
			{page as never}
		</ContexteInfos.Provider>,
		statut,
	);
}
