// Un visiteur compose son carton sans compte. Rien ne part au serveur : ses textes et ses photos attendent dans ce
// navigateur, et la connexion ne lui est demandée qu'après avoir vu son invitation.
import { effacer, garder, lire, ranger, sortir } from "./brouillon.js";
import { attendre } from "./vitrine.js";

/** Où montrer une erreur qui n'est pas celle d'un champ simple. */
const LIEUX = {
	portrait: ".choix-photo",
	modele: ".choix-photo",
	galerie: "#galerie",
	programme: "#etapes",
	couleurs: ".theme",
	temoignages: "#temoins",
	ouverture: ".essayer",
};
const alea = () =>
	[...crypto.getRandomValues(new Uint8Array(8))]
		.map((x) => x.toString(16).padStart(2, "0"))
		.join("");

export function installerVisiteur(form) {
	const images = new Map(),
		bouton = form.querySelector(".actions > button.bouton");
	let teintes = null,
		tour = 0;

	/** Les images du carton, et non toutes celles qu'il a essayées. */
	function utilesA(champs) {
		const { deux } = JSON.parse(champs.get("cadrage") || "{}");
		return new Set([
			...["portrait_id", "silhouette_id", "galerie"].flatMap((n) =>
				(champs.get(n) ?? "").split(","),
			),
			deux?.p,
			deux?.s,
		]);
	}
	async function enregistrer(plus = {}) {
		const champs = [...new FormData(form)].filter(([, v]) => typeof v === "string"),
			utiles = utilesA(new Map(champs));
		await garder({
			champs: [...champs, ...Object.entries(plus)],
			images: Object.fromEntries([...images].filter(([id]) => utiles.has(id))),
			teintes,
		});
	}
	/** À chaque changement, une fois le visiteur un instant immobile. */
	const suivre = async () => {
		const n = ++tour;
		await attendre(500);
		if (n === tour) {
			try {
				await enregistrer();
			} catch (error) {
				console.warn(error); // il le saura en enregistrant
			}
		}
	};
	form.addEventListener("input", suivre);
	form.addEventListener("change", suivre);
	// Retirer une photo ou une étape, choisir une idée de thème : aucun champ ne le signale.
	form.addEventListener("click", ({ target }) => {
		if (target.closest('button[type="button"]')) {
			void suivre();
		}
	});

	/** Remet chaque champ comme il était. */
	function remplir(champs) {
		const valeurs = Map.groupBy
				? Map.groupBy(champs, ([nom]) => nom)
				: champs.reduce((m, x) => m.set(x[0], [...(m.get(x[0]) ?? []), x]), new Map()),
			lire1 = (nom) => (valeurs.get(nom) ?? []).map(([, v]) => v);
		for (const [ajouter, ...noms] of [
			["ajouter-etape", "etape_titre[]", "etape_heure[]", "etape_lieu[]"],
			["ajouter-temoin", "temoin_texte[]", "temoin_nom[]", "temoin_lien[]", "temoin_autre[]"],
		]) {
			const places = (nom) => form.querySelectorAll(`[name="${nom}"]`);
			while (places(noms[0]).length < lire1(noms[0]).length) {
				document.getElementById(ajouter).click();
			}
			for (const nom of noms) {
				for (const [n, v] of lire1(nom).entries()) {
					places(nom)[n].value = v;
				}
			}
		}
		for (const c of form.querySelectorAll('[name="couleurs[]"]')) {
			c.checked = lire1("couleurs[]").includes(c.value);
		}
		// Un forfait choisi à l'instant sur la page des tarifs l'emporte sur l'ancien nombre.
		const nouveau = new URLSearchParams(location.search).has("invites");
		for (const [nom, [[, v]]] of valeurs) {
			if (!nom.endsWith("[]") && form.elements[nom] && !(nom === "nombre" && nouveau)) {
				form.elements[nom].value = v;
			}
		}
		// La zone de la galerie porte le même nom que son champ.
		const [galerie] = lire1("galerie");
		if (galerie) {
			form.querySelector('[name="galerie"]').value = galerie;
		}
	}

	function montrer(erreurs) {
		for (const x of form.querySelectorAll(".erreur-champ[data-controle]")) {
			x.remove();
		}
		for (const x of form.querySelectorAll("[aria-invalid]")) {
			x.removeAttribute("aria-invalid");
		}
		const places = Object.entries(erreurs).map(([nom, texte]) => {
			const champ = document.getElementById(nom),
				lieu =
					(LIEUX[nom] ? form.querySelector(LIEUX[nom]) : champ?.closest(".champ")) ??
					bouton.closest(".pile"),
				p = Object.assign(document.createElement("p"), {
					className: "erreur-champ",
					id: `${nom}-erreur`,
					textContent: texte,
				});
			p.dataset.controle = "";
			lieu.append(p);
			champ?.setAttribute("aria-invalid", "true");
			champ?.setAttribute("aria-describedby", p.id);
			return { p, champ };
		});
		const [premier] = places.toSorted((a, b) =>
			a.p.compareDocumentPosition(b.p) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
		);
		if (premier) {
			premier.p.scrollIntoView({ block: "center" });
			premier.champ?.focus({ preventScroll: true });
		}
		return places.length === 0;
	}

	document.querySelector("#carton-repris button").addEventListener("click", async () => {
		tour++;
		await effacer();
		location.replace(location.pathname);
	});

	return {
		/** Range une image et lui donne un numéro, comme le ferait le serveur. */
		async deposer(genre, { image, mini, nom }) {
			const id = alea();
			images.set(id, {
				genre,
				nom,
				image: await ranger(image),
				mini: mini && (await ranger(mini)),
			});
			return id;
		},
		noterTeintes(t) {
			teintes = t;
		},
		suivre,
		/** Le carton commencé une autre fois : ses champs, les adresses de ses images et les couleurs de sa photo. */
		async reprendre() {
			const b = await lire(),
				adresse = new URLSearchParams(location.search);
			if (!b || b.envoye) {
				if (adresse.has("reprendre")) {
					location.replace(location.pathname);
				}
				return null;
			}
			// Il vient de choisir une autre fête : le nouveau carton ne prend pas les mots de l'ancien.
			const type = new Map(b.champs).get("type");
			if (adresse.has("type") && adresse.get("type") !== type) {
				document.getElementById("carton-autre").hidden = false;
				return null;
			}
			for (const [id, x] of Object.entries(b.images)) {
				images.set(id, x);
			}
			({ teintes } = b);
			remplir(b.champs);
			document.getElementById("carton-repris").hidden = false;
			return {
				teintes,
				adresses: new Map([...images].map(([id, x]) => [id, URL.createObjectURL(sortir(x.image))])),
			};
		},
		/** « Enregistrer » : le serveur contrôle les champs, le navigateur garde tout, puis montre l'invitation. */
		async voir(envoi) {
			const libelle = bouton.textContent;
			bouton.disabled = true;
			bouton.textContent = "Un instant…";
			tour++;
			try {
				const champs = new URLSearchParams(
					[...new FormData(form)].filter(([, v]) => typeof v === "string"),
				);
				const r = await fetch("/evenements/verifier", { method: "POST", body: champs }).catch(
					() => null,
				);
				if (!r?.ok) {
					montrer({ envoi: "La connexion a été coupée. Vérifiez votre réseau, puis réessayez." });
					return;
				}
				if (!montrer((await r.json()).erreurs)) {
					return;
				}
				try {
					await enregistrer(envoi?.name ? { [envoi.name]: envoi.value } : {});
				} catch (error) {
					console.error(error);
					montrer({
						envoi:
							"Ce navigateur ne peut pas garder votre carton. Quittez la navigation privée, ou créez d'abord votre compte.",
					});
					return;
				}
				location.href = "/evenements/decouvrir";
			} finally {
				bouton.disabled = false;
				bouton.textContent = libelle;
			}
		},
	};
}
