// Constitue la liste des invités avec les contacts de l'appareil. Seuls les contacts cochés sont envoyés.
import { lireRepertoire, numeros, ranger } from "./repertoire.js";

const formulaire = document.querySelector("[data-contacts]"),
	{ reste, max } = formulaire.dataset,
	choix = formulaire.querySelector(".choix-contacts"),
	liste = choix.querySelector("ul"),
	chercher = choix.querySelector("[type=search]"),
	compte = choix.querySelector("[data-compte]"),
	ajouter = choix.querySelector(".valider button"),
	etat = formulaire.querySelector("[role=status]"),
	envoi = formulaire.querySelector("[name=contacts]");
let contacts = [];

const simple = (s) => s.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();
const coches = () => contacts.filter((c) => c.case.checked);
function compter() {
	const n = coches().length,
		trop = reste === undefined ? 0 : n - Number(reste);
	compte.textContent =
		reste === undefined
			? `${n} choisi${n > 1 ? "s" : ""}.`
			: trop > 0
				? `${n} choisis : ${trop} de trop pour votre forfait.`
				: `${n} choisi${n > 1 ? "s" : ""}, ${reste} place${reste > 1 ? "s" : ""} libre${reste > 1 ? "s" : ""}.`;
	compte.classList.toggle("erreur-champ", trop > 0);
	ajouter.disabled = !n || n > Number(max);
	ajouter.textContent = n > 1 ? `Ajouter ces ${n} contacts` : "Ajouter ce contact";
}

const ligne = (c, coche) => {
	const li = document.createElement("li"),
		label = document.createElement("label"),
		nom = document.createElement("span");
	c.case = document.createElement("input");
	c.case.type = "checkbox";
	c.case.checked = coche;
	nom.textContent = c.nom;
	label.append(c.case, nom);
	li.append(label);
	if (c.tels.length > 1) {
		c.numero = document.createElement("select");
		c.numero.setAttribute("aria-label", `Numéro de ${c.nom}`);
		c.numero.append(...c.tels.map((t) => new Option(t, t)));
		li.append(c.numero);
	} else {
		const tel = document.createElement("small");
		tel.textContent = c.tels[0] ?? "Sans numéro";
		li.append(tel);
	}
	c.li = li;
	c.cherche = simple(`${c.nom} ${c.tels.join(" ")}`);
	return li;
};
/** Ajoute à ce qui est déjà affiché : on peut puiser plusieurs fois. */
function montrer(nouveaux, coche) {
	const connus = new Set(contacts.map((c) => `${c.nom}|${c.tels[0] ?? ""}`)),
		ajoutes = nouveaux.filter((c) => !connus.has(`${c.nom}|${c.tels[0] ?? ""}`));
	if (!contacts.length && !ajoutes.length) {
		return;
	}
	contacts = [...contacts, ...ajoutes];
	liste.append(...ajoutes.map((c) => ligne(c, coche)));
	choix.hidden = false;
	chercher.closest(".recherche").hidden = contacts.length < 9;
	compter();
	choix.scrollIntoView({ behavior: "smooth", block: "start" });
}

const repertoire = formulaire.querySelector("[data-repertoire]");
if (navigator.contacts?.select) {
	repertoire.hidden = false;
	repertoire.querySelector("button").addEventListener("click", async () => {
		try {
			const lus = await navigator.contacts.select(["name", "tel"], { multiple: true });
			montrer(
				ranger(
					lus.map((c) => ({
						nom: c.name?.find(Boolean) ?? "",
						tels: numeros(
							(c.tel ?? []).map((tel) => ({ tel, mobile: /^(\+?237)?\s*6/.test(tel) })),
						),
					})),
				),
				true,
			);
			etat.textContent = "";
		} catch (error) {
			console.warn(error);
			etat.textContent = "Votre répertoire ne s'est pas ouvert. Réessayez, ou utilisez un fichier.";
		}
	});
} else {
	formulaire.querySelector("[data-fichier]").open = true;
}

formulaire.querySelector("[type=file]").addEventListener("change", async ({ target }) => {
	const [fichier] = target.files;
	if (!fichier) {
		return;
	}
	const octets = await fichier.arrayBuffer();
	let texte;
	try {
		texte = new TextDecoder("utf-8", { fatal: true }).decode(octets);
	} catch {
		texte = new TextDecoder("windows-1252").decode(octets);
	}
	const lus = lireRepertoire(texte);
	etat.textContent = lus.length
		? `${lus.length} contact${lus.length > 1 ? "s" : ""} dans ce fichier. Cochez vos invités.`
		: "Aucun contact trouvé dans ce fichier. Choisissez un fichier .vcf, ou un CSV exporté de Google Contacts.";
	montrer(lus, false);
	target.value = "";
});

chercher.addEventListener("input", () => {
	const q = simple(chercher.value.trim());
	for (const c of contacts) {
		c.li.hidden = !c.cherche.includes(q);
	}
});
chercher.addEventListener("keydown", (ev) => {
	if (ev.key === "Enter") {
		ev.preventDefault();
	}
});
choix.querySelector("[data-tout]").addEventListener("click", () => {
	const visibles = contacts.filter((c) => !c.li.hidden),
		tout = visibles.some((c) => !c.case.checked);
	for (const c of visibles) {
		c.case.checked = tout;
	}
	compter();
});
liste.addEventListener("change", compter);
formulaire.addEventListener("submit", () => {
	envoi.value = JSON.stringify(coches().map((c) => [c.nom, c.numero?.value ?? c.tels[0] ?? ""]));
	ajouter.disabled = true;
});
// Refusés faute de place : la sélection revient telle quelle.
if (envoi.value) {
	montrer(
		JSON.parse(envoi.value).map(([nom, tel]) => ({ nom, tels: tel ? [tel] : [] })),
		true,
	);
}
