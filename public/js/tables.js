// Le plan de table : on choisit des invités, puis leur table, du doigt ou en les glissant à la souris.
const racine = document.querySelector("[data-plan]"),
	$ = (s, ou = racine) => ou.querySelector(s),
	salle = $(".tables"),
	aPlacer = $(".a-placer"),
	barre = $(".barre-choix"),
	avis = $("[data-avis]"),
	choisis = new Set();
let tables = [],
	invites = [],
	annulation = null,
	enCours = false;

const el = (nom, attributs = {}, ...enfants) => {
	const n = document.createElement(nom);
	for (const [k, v] of Object.entries(attributs)) {
		if (k.startsWith("on")) {
			n.addEventListener(k.slice(2), v);
		} else if (v !== false && v !== null && v !== undefined) {
			n.setAttribute(k, v === true ? "" : v);
		}
	}
	n.append(...enfants);
	return n;
};
const s = (n) => (n > 1 ? "s" : "");
const simple = (x) => x.normalize("NFD").replaceAll(/\p{M}/gu, "").toLowerCase();
const somme = (l) => l.reduce((n, i) => n + i.tetes, 0);
/** Un absent garde sa ligne mais n'occupe plus de place. */
const assis = (t) => invites.filter((i) => i.table === t);

function lire(plan) {
	tables = plan.tables.map(([id, nom, places, reservee]) => ({ id, nom, places, reservee }));
	invites = plan.invites.map(([id, nom, places, reponse, presents, table]) => ({
		id,
		nom,
		reponse,
		tetes: reponse === "oui" ? presents : reponse === "non" ? 0 : places,
		table: table ?? 0,
	}));
	$("[data-montrer] input").checked = !!plan.visibles;
}

/** La table vue de dessus : une chaise par place, pleine quand elle est prise. */
function dessin(t, liste) {
	const n = Math.max(t.places, 1),
		oui = somme(liste.filter((i) => i.reponse === "oui")),
		pris = somme(liste),
		ns = "http://www.w3.org/2000/svg",
		svg = document.createElementNS(ns, "svg");
	svg.setAttribute("viewBox", "0 0 100 100");
	svg.setAttribute("aria-hidden", "true");
	const rond = (cx, cy, r, classe) => {
		const c = document.createElementNS(ns, "circle");
		for (const [k, v] of Object.entries({ cx, cy, r, class: classe })) {
			c.setAttribute(k, v);
		}
		svg.append(c);
	};
	rond(50, 50, 29, "plateau");
	const r = Math.min(6.5, (Math.PI * 41) / n - 0.7);
	for (let k = 0; k < n; k++) {
		const a = (2 * Math.PI * k) / n - Math.PI / 2;
		rond(
			50 + 41 * Math.cos(a),
			50 + 41 * Math.sin(a),
			r,
			k < oui ? "chaise oui" : k < pris ? "chaise prise" : "chaise",
		);
	}
	const chiffre = document.createElementNS(ns, "text");
	chiffre.setAttribute("x", "50");
	chiffre.setAttribute("y", "56");
	chiffre.textContent = `${pris}/${t.places}`;
	svg.append(chiffre);
	return svg;
}

const REPONSE = { oui: "présent", non: "absent", attente: "sans réponse" };
const puce = (i) => {
	const b = el(
		"button",
		{
			type: "button",
			class: `invite ${i.reponse}`,
			"aria-pressed": String(choisis.has(i.id)),
			draggable: "true",
			"data-invite": i.id,
			title: REPONSE[i.reponse],
			onclick: () => {
				if (!choisis.delete(i.id)) {
					choisis.add(i.id);
				}
				b.setAttribute("aria-pressed", String(choisis.has(i.id)));
				montrerBarre();
			},
		},
		el("span", {}, i.nom),
	);
	if (i.reponse === "non") {
		b.append(el("small", {}, "absent"));
	} else if (i.tetes > 1) {
		b.append(el("small", {}, `${i.tetes} pers.`));
	}
	return el("li", {}, b);
};

const champ = (label, attributs) => el("label", {}, label, el("input", attributs));
const carte = (t) => {
	const liste = assis(t.id),
		pris = somme(liste),
		trop = pris - t.places;
	return el(
		"li",
		{ class: trop > 0 ? "table pleine" : "table", "data-table": t.id },
		el(
			"header",
			{},
			dessin(t, liste),
			el(
				"div",
				{},
				el("h3", {}, t.nom),
				el(
					"small",
					{},
					trop > 0
						? `${trop} personne${s(trop)} de trop`
						: trop
							? `${-trop} place${s(-trop)} libre${s(-trop)}`
							: "Complète",
				),
				t.reservee ? el("small", {}, "Réservée") : "",
			),
		),
		el(
			"button",
			{ type: "button", class: "bouton petit ici", onclick: () => placer(t.id) },
			"Placer ici",
		),
		liste.length
			? el("ul", {}, ...liste.map(puce))
			: el("p", { class: "libre" }, "Personne pour l'instant"),
		el(
			"details",
			{},
			el("summary", {}, "Modifier"),
			el(
				"form",
				{ "data-action": "changer", class: "pile" },
				el("input", { type: "hidden", name: "id", value: t.id }),
				champ("Nom", {
					name: "nom",
					value: t.nom,
					maxlength: 40,
					required: true,
					autocomplete: "off",
				}),
				champ("Places", {
					name: "places",
					type: "number",
					min: 1,
					max: 60,
					value: t.places,
					required: true,
				}),
				el(
					"label",
					{ class: "case" },
					el("input", { type: "checkbox", name: "reservee", value: "1", checked: !!t.reservee }),
					el("span", {}, "Réservée"),
				),
				el(
					"div",
					{ class: "outils" },
					el("button", { class: "bouton petit" }, "Enregistrer"),
					el(
						"button",
						{ type: "button", class: "lien danger", onclick: () => supprimer(t, liste) },
						"Supprimer",
					),
				),
			),
		),
	);
};

function filtrer() {
	const q = simple($("[type=search]", aPlacer).value.trim());
	for (const li of $("ul", aPlacer).children) {
		li.hidden = !simple(li.textContent).includes(q);
	}
}
function montrerBarre() {
	const qui = invites.filter((i) => choisis.has(i.id)),
		n = somme(qui);
	racine.classList.toggle("choix-en-cours", qui.length > 0);
	barre.hidden = !qui.length;
	$("p", barre).textContent =
		qui.length === 1 ? qui[0].nom : `${qui.length} invités, ${n} personne${s(n)}`;
	$("select", barre).replaceChildren(
		new Option("Choisir une table…", ""),
		...tables.map((t) => {
			const libre = t.places - somme(assis(t.id));
			return new Option(`${t.nom} (${libre > 0 ? `${libre} libre${s(libre)}` : "complète"})`, t.id);
		}),
		...(qui.some((i) => i.table) ? [new Option("Retirer de sa table", "0")] : []),
	);
}
function dessiner() {
	const ouverts = [...salle.querySelectorAll("details[open]")].map(
		(d) => d.closest("[data-table]").dataset.table,
	);
	const libres = assis(0),
		viennent = invites.filter((i) => i.reponse !== "non"),
		places = somme(viennent.filter((i) => i.table)),
		total = somme(viennent),
		sieges = tables.reduce((n, t) => n + t.places, 0),
		absents = libres.filter((i) => i.reponse === "non");
	for (const id of choisis) {
		if (!invites.some((i) => i.id === id)) {
			choisis.delete(id);
		}
	}
	$("[data-bilan]").textContent = !invites.length
		? "Ajoutez d'abord vos invités : ils apparaîtront ici."
		: `${places} personne${s(places)} placée${s(places)} sur ${total}. ${!tables.length ? "Créez vos tables pour commencer." : `${tables.length} table${s(tables.length)}, ${sieges} place${s(sieges)}${sieges < total ? ` : il en manque ${total - sieges}` : ""}.`}`;
	$("[data-actions]").hidden = !tables.length || !invites.length;
	$("[data-montrer]").hidden = !tables.length;
	$("ul", aPlacer).replaceChildren(
		...libres.filter((i) => i.reponse !== "non").map(puce),
		...absents.map(puce),
	);
	const reste = libres.length - absents.length;
	$("h2", aPlacer).textContent = reste ? `À placer (${reste})` : "À placer";
	$("[type=search]", aPlacer).hidden = libres.length < 9;
	const vide = $(".vide", aPlacer);
	vide.hidden = libres.length > 0;
	vide.textContent = invites.length ? "Tout le monde a sa table." : "Aucun invité pour l'instant.";
	salle.replaceChildren(...tables.map(carte));
	for (const id of ouverts) {
		const d = $(`[data-table="${id}"] details`, salle);
		if (d) {
			d.open = true;
		}
	}
	if (!tables.length) {
		$("[data-creer]").open = true;
	}
	filtrer();
	montrerBarre();
}

function dire(texte, defaire = null, erreur = false) {
	avis.hidden = false;
	avis.classList.toggle("brouillon", erreur);
	$("p", avis).textContent = texte;
	annulation = defaire;
	$("[data-annuler]").hidden = !defaire;
}
async function envoyer(action, champs) {
	if (enCours) {
		return false;
	}
	enCours = true;
	racine.setAttribute("aria-busy", "true");
	try {
		const f = new FormData();
		for (const [k, v] of champs[Symbol.iterator] ? champs : Object.entries(champs)) {
			f.append(k, v);
		}
		const r = await fetch(`${racine.dataset.plan}/${action}`, { method: "POST", body: f });
		if (!r.ok || !r.headers.get("Content-Type")?.includes("json")) {
			dire(
				r.status === 422
					? await r.text()
					: "Ce n'est pas enregistré. Rechargez la page, puis réessayez.",
				null,
				true,
			);
			return false;
		}
		lire(await r.json());
		avis.hidden = true;
		return true;
	} catch (error) {
		console.warn(error);
		dire("Pas de connexion : ce n'est pas enregistré. Réessayez.", null, true);
		return false;
	} finally {
		enCours = false;
		racine.removeAttribute("aria-busy");
		dessiner();
	}
}
/** Place, et sait revenir en arrière. */
async function deplacer(paires, texte) {
	const avant = paires.map(([id]) => [id, invites.find((i) => i.id === id)?.table ?? 0]);
	choisis.clear();
	if (await envoyer("placer", { choix: JSON.stringify(paires) })) {
		dire(texte, () => envoyer("placer", { choix: JSON.stringify(avant) }));
	}
}
function placer(table, ids = [...choisis]) {
	const qui = invites.filter((i) => ids.includes(i.id) && i.table !== table),
		nom = tables.find((t) => t.id === table)?.nom;
	if (qui.length) {
		const sujet = qui.length === 1 ? qui[0].nom : `${qui.length} invités`;
		void deplacer(
			qui.map((i) => [i.id, table]),
			nom ? `${sujet} : ${nom}.` : `${sujet} : à placer.`,
		);
	}
}
function supprimer(t, liste) {
	const n = liste.length;
	if (
		!n ||
		confirm(
			`Supprimer « ${t.nom} » ? ${n > 1 ? `Ses ${n} invités redeviennent` : "Son invité redevient"} à placer.`,
		)
	) {
		void envoyer("supprimer", { id: t.id });
	}
}

/** Les plus grands groupes d'abord ; les personnes d'un même nom de famille ensemble quand il y a la place. */
function automatique() {
	const famille = (i) => simple(i.nom).split(/\s+/).at(-1),
		libres = tables
			.filter((t) => !t.reservee)
			.map((t) => ({
				id: t.id,
				libre: t.places - somme(assis(t.id)),
				familles: new Set(assis(t.id).map(famille)),
			})),
		attente = assis(0).filter((i) => i.tetes),
		tailles = new Map();
	for (const i of attente) {
		tailles.set(famille(i), (tailles.get(famille(i)) ?? 0) + i.tetes);
	}
	const ordre = attente.toSorted(
			(a, b) =>
				tailles.get(famille(b)) - tailles.get(famille(a)) ||
				famille(a).localeCompare(famille(b)) ||
				b.tetes - a.tetes,
		),
		paires = [];
	for (const i of ordre) {
		const f = famille(i),
			possibles = libres.filter((t) => t.libre >= i.tetes),
			t =
				possibles.find((x) => x.familles.has(f)) ??
				possibles.find((x) => x.libre >= tailles.get(f)) ??
				possibles[0];
		if (t) {
			t.libre -= i.tetes;
			t.familles.add(f);
			paires.push([i.id, t.id]);
		}
	}
	const reste = attente.length - paires.length,
		suite = reste ? ` ${reste} invité${s(reste)} encore à placer : ajoutez des tables.` : "";
	if (paires.length) {
		void deplacer(
			paires,
			`${paires.length} invité${s(paires.length)} placé${s(paires.length)}, familles ensemble.${suite}`,
		);
	} else {
		dire(reste ? `Vos tables sont pleines.${suite}` : "Tout le monde a déjà sa table.");
	}
}

function imprimer() {
	const feuille = document.querySelector(".feuille"),
		noms = (l) => l.map((i) => el("li", {}, i.tetes > 1 ? `${i.nom} (${i.tetes})` : i.nom)),
		venus = invites.filter((i) => i.table && i.reponse !== "non");
	$(".feuille-tables", feuille).replaceChildren(
		...tables.map((t) => {
			const l = venus.filter((i) => i.table === t.id);
			return el(
				"div",
				{},
				el("h3", {}, t.nom, " ", el("small", {}, `${somme(l)}/${t.places}`)),
				el("ul", {}, ...noms(l)),
			);
		}),
	);
	$(".feuille-liste", feuille).replaceChildren(
		...venus.map((i) =>
			el("li", {}, i.nom, " ", el("b", {}, tables.find((t) => t.id === i.table).nom)),
		),
	);
	print();
}

racine.addEventListener("submit", async (ev) => {
	const { action } = ev.target.dataset;
	if (action) {
		ev.preventDefault();
		const f = new FormData(ev.target);
		if (action === "changer") {
			ev.target.closest("details").open = false;
		}
		if ((await envoyer(action, f)) && action === "ajouter") {
			ev.target.closest("details").open = false;
		}
	}
});
$("[data-auto]").addEventListener("click", automatique);
$("[data-imprimer]").addEventListener("click", imprimer);
$("[data-annuler]").addEventListener("click", () => annulation?.());
$("[data-vider]").addEventListener("click", () => {
	choisis.clear();
	dessiner();
});
$("select", barre).addEventListener("change", ({ target }) => {
	if (target.value) {
		placer(Number(target.value));
	}
});
$("[type=search]", aPlacer).addEventListener("input", filtrer);
$("[data-montrer] input").addEventListener("change", ({ target }) =>
	envoyer("montrer", { oui: target.checked ? "1" : "0" }),
);

// À la souris : glisser un invité, ou tous ceux qui sont choisis.
racine.addEventListener("dragstart", (ev) => {
	const id = Number(ev.target.closest?.("[data-invite]")?.dataset.invite);
	if (id) {
		ev.dataTransfer.effectAllowed = "move";
		ev.dataTransfer.setData("text/plain", JSON.stringify(choisis.has(id) ? [...choisis] : [id]));
	}
});
const cible = (ev) => ev.target.closest?.("[data-table]");
racine.addEventListener("dragover", (ev) => {
	const t = cible(ev);
	for (const x of racine.querySelectorAll(".survol")) {
		x.classList.toggle("survol", x === t);
	}
	if (t) {
		ev.preventDefault();
		t.classList.add("survol");
	}
});
racine.addEventListener("drop", (ev) => {
	const t = cible(ev);
	if (t) {
		ev.preventDefault();
		try {
			placer(Number(t.dataset.table), JSON.parse(ev.dataTransfer.getData("text/plain")));
		} catch {
			// autre chose qu'un invité a été lâché ici
		}
	}
});
racine.addEventListener("dragend", () => $(".survol")?.classList.remove("survol"));

lire(JSON.parse(document.getElementById("plan").textContent));
dessiner();
