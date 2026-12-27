// Le carton d'un visiteur sans compte : ses textes et ses photos restent dans ce navigateur, jusqu'à ce qu'il se connecte.
const DUREE = 30 * 86_400_000;

function magasin(mode, faire) {
	return new Promise((ok, non) => {
		const ouvre = indexedDB.open("carton", 1);
		ouvre.addEventListener("upgradeneeded", () => ouvre.result.createObjectStore("brouillon"));
		ouvre.addEventListener("error", () => non(ouvre.error));
		ouvre.addEventListener("success", () => {
			const base = ouvre.result,
				t = base.transaction("brouillon", mode),
				demande = faire(t.objectStore("brouillon"));
			t.addEventListener("complete", () => {
				base.close();
				ok(demande.result);
			});
			t.addEventListener("abort", () => {
				base.close();
				non(t.error);
			});
		});
	});
}
export const garder = (b) => magasin("readwrite", (m) => m.put({ ...b, le: Date.now() }, "carton"));
export const effacer = () => magasin("readwrite", (m) => m.delete("carton")).catch(() => {});
/** Rien s'il n'y en a pas, s'il a plus de trente jours, ou si ce navigateur ne sait pas garder. */
export async function lire() {
	try {
		const b = await magasin("readonly", (m) => m.get("carton"));
		return b && Date.now() - b.le < DUREE ? b : null;
	} catch {
		return null;
	}
}

/** En octets : d'anciens Safari perdent les fichiers rangés tels quels. */
export const ranger = async (image) => ({ octets: await image.arrayBuffer(), type: image.type });
export const sortir = ({ octets, type }) => new Blob([octets], { type });
