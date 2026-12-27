// Les créations exclusives : le formulaire, une étape à la fois et gardé sur l'appareil, et les réalisations à jouer.
const CLE = "creation",
	MOIS = 30 * 86_400_000;
const f = document.querySelector("[data-demande]");

function lireBrouillon() {
	try {
		const b = JSON.parse(localStorage.getItem(CLE));
		return b && Date.now() - b.le < MOIS ? b.champs : null;
	} catch {
		return null; // stockage refusé ou abîmé : on repart de zéro
	}
}
function oublier() {
	try {
		localStorage.removeItem(CLE);
	} catch {
		// stockage refusé : rien n'était gardé
	}
}

if (f) {
	const etapes = [...f.querySelectorAll("[data-etape]")],
		pas = [...f.querySelectorAll("[data-pas]")],
		note = f.querySelector("[data-brouillon]"),
		recap = f.querySelector("[data-recapitulatif]"),
		// Jamais gardés : ils changent à chaque demande.
		SANS = new Set(["envoi", "carton", "conditions"]);
	let ici = 0;
	const champs = () => [...f.elements].filter((x) => x.name && !SANS.has(x.name));

	// Une réponse vide d'un autre formulaire (la musique, quand on remplit la vidéo) reste gardée.
	const garder = () => {
		const garde = lireBrouillon() ?? {};
		for (const x of champs()) {
			if (x.type === "checkbox") {
				garde[x.name] = champs()
					.filter((y) => y.name === x.name && y.checked)
					.map((y) => y.value);
			} else if (x.type !== "radio" || x.checked) {
				garde[x.name] = x.value;
			}
		}
		try {
			localStorage.setItem(CLE, JSON.stringify({ le: Date.now(), champs: garde }));
			note.hidden = false;
		} catch {
			// stockage plein ou refusé : le formulaire marche sans
		}
	};
	const reprendre = (garde) => {
		for (const x of champs()) {
			const v = garde[x.name];
			if (v === undefined) {
				continue;
			}
			if (x.type === "checkbox") {
				x.checked = v.includes(x.value);
			} else if (x.type === "radio") {
				x.checked = v === x.value;
			} else if (v || !x.value) {
				x.value = v;
			}
		}
	};

	// « Autre » demande une précision ; une question à plusieurs réponses en veut au moins une.
	const accorder = () => {
		for (const q of f.querySelectorAll(".question")) {
			const precision = q.querySelector(".precision"),
				cases = [...q.querySelectorAll("input:not(.precision)")];
			if (precision) {
				precision.required = cases.some((x) => x.value === "autre" && x.checked);
			}
			if ("une" in q.dataset) {
				cases[0].setCustomValidity(
					cases.some((x) => x.checked) ? "" : "Choisissez au moins une réponse.",
				);
			}
		}
		const avecMusique = f.querySelector("[data-si-musique]");
		if (avecMusique) {
			avecMusique.hidden = !f.querySelector('[name="video_options[]"][value="musique"]')?.checked;
		}
	};

	const reponse = (x) => {
		if (!x.matches(".question")) {
			return x.type === "date" && x.value
				? new Date(`${x.value}T12:00`).toLocaleDateString("fr", { dateStyle: "long" })
				: x.type === "number" && !Number(x.value)
					? ""
					: x.value.trim();
		}
		return [...x.querySelectorAll("input:checked")]
			.map((i) => {
				const autre = i.value === "autre" && x.querySelector(".precision")?.value.trim();
				return autre || i.parentElement.querySelector(":scope > span:last-child > b").textContent;
			})
			.join(", ");
	};
	const recapituler = () => {
		recap.replaceChildren(
			...etapes.slice(0, -1).map((e, n) => {
				const bloc = document.createElement("div"),
					titre = document.createElement("button"),
					lignes = [...e.querySelectorAll("[data-question], [name=telephone]")].flatMap((x) => {
						const dit = reponse(x);
						if (!dit) {
							return [];
						}
						const dt = document.createElement("dt"),
							dd = document.createElement("dd");
						dt.textContent = x.dataset.question ?? "WhatsApp";
						dd.textContent = dit;
						return [dt, dd];
					});
				titre.type = "button";
				titre.className = "lien";
				titre.textContent = e.dataset.etape;
				titre.addEventListener("click", () => montrer(n));
				bloc.append(titre, ...lignes);
				return bloc;
			}),
		);
		const images = ["video_photos", "video_clips"].reduce(
			(n, nom) => n + Number(f.elements[nom]?.value || 0),
			0,
		);
		f.querySelector("[data-evaluation]").hidden =
			!f.querySelector("[data-exigeant]:checked") && images <= 10;
	};

	/** Le premier champ à revoir d'une étape, montré avec son message. */
	const revoir = (n) => {
		const faute = [...etapes[n].querySelectorAll("input, textarea")].find((x) => !x.validity.valid);
		if (faute) {
			if (ici !== n) {
				montrer(n);
			}
			faute.reportValidity();
		}
		return !!faute;
	};
	const montrer = (n, defiler = true) => {
		ici = n;
		for (const [k, e] of etapes.entries()) {
			e.hidden = k !== n;
			const p = pas[k];
			p.parentElement.classList.toggle("fait", k < n);
			p.setAttribute("aria-current", k === n ? "step" : "false");
		}
		f.querySelector(".pas").style.setProperty("--avance", n / (etapes.length - 1));
		if (n === etapes.length - 1) {
			recapituler();
		}
		if (defiler) {
			f.scrollIntoView({ block: "start" });
			etapes[n].querySelector("legend").focus({ preventScroll: true });
		}
	};
	/** Avance jusqu'à l'étape voulue, ou s'arrête à la première incomplète. */
	const aller = (n) => {
		for (let k = ici; k < n; k++) {
			if (revoir(k)) {
				return;
			}
		}
		montrer(n);
	};

	const garde = "refus" in f.dataset ? null : lireBrouillon();
	if (garde) {
		reprendre(garde);
		note.hidden = false;
	}
	accorder();
	f.noValidate = true;
	f.classList.add("par-etapes");
	f.querySelector(".pas").hidden = false;
	for (const b of f.querySelectorAll("[data-aller]")) {
		b.hidden = false;
		b.addEventListener("click", () => aller(ici + Number(b.dataset.aller)));
	}
	for (const [n, p] of pas.entries()) {
		p.addEventListener("click", () => aller(n));
	}
	const fautive = etapes.findIndex((e) => e.querySelector(".erreur-champ"));
	// De retour de l'inscription, il ne reste qu'à envoyer.
	const retour = new URLSearchParams(location.search).has("envoyer") && garde;
	const incomplete = etapes
		.slice(0, -1)
		.findIndex((e) => [...e.querySelectorAll("input, textarea")].some((x) => !x.validity.valid));
	montrer(
		fautive >= 0 ? fautive : retour ? (incomplete < 0 ? etapes.length - 1 : incomplete) : 0,
		fautive >= 0 || !!retour,
	);

	let attente = 0;
	f.addEventListener("input", (x) => {
		x.target.closest(".champ, .question, div")?.querySelector(".erreur-champ")?.remove();
		accorder();
		clearTimeout(attente);
		attente = setTimeout(garder, 300);
	});
	f.querySelector("[data-effacer]").addEventListener("click", () => {
		if (confirm("Effacer toutes vos réponses ?")) {
			clearTimeout(attente);
			oublier();
			location.replace(location.pathname);
		}
	});
	// La touche Entrée d'un champ passe à l'étape suivante, au lieu d'envoyer la demande.
	f.addEventListener("keydown", (x) => {
		if (x.key === "Enter" && x.target.matches("input") && ici < etapes.length - 1) {
			x.preventDefault();
			aller(ici + 1);
		}
	});
	f.addEventListener("submit", (x) => {
		if (etapes.some((_, n) => revoir(n))) {
			x.preventDefault();
			return;
		}
		garder();
		if (!("connecte" in f.dataset)) {
			x.preventDefault();
			location.href = `/compte/inscription?suite=${encodeURIComponent(`${location.pathname}?envoyer`)}`;
			return;
		}
		const b = f.querySelector("button:not([type])");
		b.disabled = true;
		b.textContent = "Envoi en cours…";
	});
	// Revenir en arrière dans le navigateur rend le bouton.
	addEventListener("pageshow", (x) => {
		if (x.persisted) {
			location.reload();
		}
	});
}

// La demande est arrivée : ses réponses n'ont plus à rester sur l'appareil.
if (document.querySelector("[data-envoyee]")) {
	oublier();
	history.replaceState(null, "", location.pathname);
}

// Le lecteur YouTube ne se charge qu'au toucher : la page reste légère, et rien n'est demandé à YouTube avant.
for (const a of document.querySelectorAll("[data-lecteur]")) {
	a.addEventListener("click", (x) => {
		x.preventDefault();
		const cadre = document.createElement("iframe");
		cadre.src = `${a.dataset.lecteur}?autoplay=1&rel=0`;
		cadre.title = a.dataset.titre;
		cadre.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
		cadre.allowFullscreen = true;
		cadre.referrerPolicy = "strict-origin-when-cross-origin";
		a.parentElement.replaceChildren(cadre);
		cadre.focus();
	});
}

for (const b of document.querySelectorAll("[data-imprimer]")) {
	b.hidden = false;
	b.addEventListener("click", () => print());
}
for (const f of document.querySelectorAll("[data-confirmer]")) {
	f.addEventListener("submit", (e) => {
		if (!confirm(f.dataset.confirmer)) {
			e.preventDefault();
		}
	});
}
