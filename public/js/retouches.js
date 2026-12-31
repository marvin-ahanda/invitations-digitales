// Les polices et les textes de la première page. Tout est gardé dans le champ « premiere », que le serveur contrôle.
const DU_MODELE = "Du modèle";
/** Où lire un exemple de chaque information dans le formulaire. */
const CHAMPS = {
	nom: "titre",
	age: "age",
	qui: "surtitre",
	phrase: "phrase",
	lieu: "lieu",
	mot: "mot",
	tenue: "tenue",
	contact: "contact",
};
const EXEMPLES = {
	titre: "Save the Date",
	date: "Samedi 14 août",
	heure: "15 h 30",
	programme: "Bénédiction nuptiale",
	temoignages: "Tu nous manques",
	rubriques: "Programme",
};

/** apercu : le carton dessiné par le serveur. Il dit quels textes il porte. */
export function installerRetouches(form, apercu) {
	const champ = form.elements.premiere,
		partie = document.getElementById("textes-page"),
		liste = partie.querySelector("ul"),
		toutRemettre = partie.querySelector("[data-tout-remettre]"),
		infos = [...form.querySelectorAll("[data-info]")],
		atelier = document.getElementById("atelier"),
		vue = atelier.querySelector(".vue"),
		titre = document.getElementById("atelier-titre"),
		reecrire = atelier.querySelector(".reecrire"),
		saisie = document.getElementById("texte-page"),
		remettre = atelier.querySelector("[data-remettre]"),
		polices = [...atelier.querySelectorAll("[data-police]")],
		defile = atelier.querySelector(".liste-polices");
	let etat = JSON.parse(champ.value),
		/** Ce que l'atelier change : une information, et le texte touché s'il y en a un. */
		sujet = null;

	const nomInfo = (k) => infos.find((b) => b.dataset.info === k).firstElementChild.textContent,
		nomPolice = (p) =>
			polices.find((b) => b.dataset.police === p)?.querySelector("small")?.textContent ?? "";
	function habiller(el, p) {
		const [, famille, graisse] = /^(.*?)(?:-(\d+))?$/.exec(p ?? "");
		el.style.fontFamily = famille ? `'${famille}'` : "";
		el.style.fontWeight = famille ? (graisse ?? 400) : "";
	}
	function garder() {
		champ.value = JSON.stringify(etat);
		champ.dispatchEvent(new Event("input", { bubbles: true }));
		nommer();
	}
	function nommer() {
		for (const b of infos) {
			const p = etat.polices[b.dataset.info],
				lieu = b.lastElementChild;
			lieu.textContent = nomPolice(p) || DU_MODELE;
			habiller(lieu, p);
		}
	}

	/** Le texte tel qu'il se lit : réécrit, si l'original n'a pas changé depuis. */
	const lu = ({ s, t }) => (etat.retouches[s]?.[1] === t && etat.retouches[s][0]) || t;
	const portes = () => {
		const vus = new Map();
		for (const { dataset: d } of apercu.querySelectorAll(".carte [data-s]")) {
			if (!vus.has(d.s)) {
				vus.set(d.s, { s: d.s, t: d.t, i: d.i });
			}
		}
		return [...vus.values()];
	};
	const retires = () =>
		JSON.parse(apercu.querySelector("[data-retires]")?.dataset.retires ?? "[]").map(([s, t]) => ({
			s,
			t,
		}));
	function reecrit(s, t, texte) {
		if (texte === t) {
			delete etat.retouches[s];
		} else {
			etat.retouches[s] = [texte, t];
		}
		garder();
	}

	const bouton = (classe, texte, dire, faire) => {
		const b = Object.assign(document.createElement("button"), {
			type: "button",
			className: classe,
			textContent: texte,
		});
		b.setAttribute("aria-label", dire);
		b.addEventListener("click", faire);
		return b;
	};
	function ligne(x, retire) {
		const li = document.createElement("li"),
			p = document.createElement("p"),
			b = Object.assign(document.createElement("b"), { textContent: lu(x) });
		p.append(b);
		if (retire) {
			li.className = "retire";
			b.textContent = x.t;
			p.append(Object.assign(document.createElement("small"), { textContent: "Retiré" }));
			li.append(
				p,
				bouton("lien", "Remettre", `Remettre « ${x.t} »`, () => reecrit(x.s, x.t, x.t)),
			);
		} else {
			p.append(Object.assign(document.createElement("small"), { textContent: nomInfo(x.i) }));
			li.append(
				p,
				bouton("lien", "Modifier", `Modifier « ${lu(x)} »`, () => ouvrir(x.i, x)),
				bouton("lien", "Retirer", `Retirer « ${lu(x)} »`, () => reecrit(x.s, x.t, "")),
			);
		}
		return li;
	}
	/** Après chaque dessin de l'aperçu. */
	function montrer() {
		const x = portes(),
			y = retires();
		partie.hidden = x.length + y.length === 0;
		liste.replaceChildren(...x.map((t) => ligne(t)), ...y.map((t) => ligne(t, true)));
		toutRemettre.hidden = Object.keys(etat.retouches).length === 0;
		// Une couverture complète ou un ancien décor n'a pas de texte à toucher.
		for (const li of form.querySelectorAll(".choix-polices [data-page]")) {
			li.hidden = partie.hidden;
		}
		if (atelier.open) {
			regarder();
		}
	}

	// ---------- L'atelier ----------
	function regarder() {
		const carte = apercu.querySelector(".carte").cloneNode(true);
		delete carte.dataset.image;
		vue.replaceChildren(carte);
		for (const el of vue.querySelectorAll("[data-s]")) {
			el.classList.toggle("choisi", el.dataset.s === sujet.texte?.s);
		}
	}
	const extrait = (t) => {
		const x = t.trim().split("\n")[0];
		return x.length > 26 ? `${x.slice(0, 25).trimEnd()}…` : x;
	};
	function echantillon() {
		return extrait(
			(sujet.texte && lu(sujet.texte)) ||
				form.elements[CHAMPS[sujet.info]]?.value ||
				(sujet.info === "titre" && form.elements.grand_titre?.value) ||
				EXEMPLES[sujet.info] ||
				nomInfo(sujet.info),
		);
	}
	function presser() {
		const p = etat.polices[sujet.info] ?? "";
		for (const b of polices) {
			b.setAttribute("aria-pressed", String(b.dataset.police === p));
		}
	}
	function ecrireExemples() {
		const t = echantillon();
		for (const b of polices) {
			if (b.dataset.police) {
				b.firstElementChild.textContent = t;
			}
		}
	}
	function choisirSujet(info, texte) {
		sujet = { info, texte };
		titre.textContent = texte ? "Ce texte" : nomInfo(info);
		reecrire.hidden = !texte;
		if (texte) {
			saisie.value = lu(texte);
			remettre.hidden = !etat.retouches[texte.s];
		}
		ecrireExemples();
		presser();
		regarder();
	}
	function ouvrir(info, texte) {
		choisirSujet(info, texte);
		atelier.showModal();
		const choisie = defile.querySelector('[aria-pressed="true"]');
		defile.scrollTop = choisie?.dataset.police ? choisie.offsetTop - defile.clientHeight / 3 : 0;
	}
	for (const b of infos) {
		b.addEventListener("click", () => ouvrir(b.dataset.info));
	}
	/** Le texte sous le doigt, même quand la personne passe devant. */
	const touche = ({ clientX, clientY }, dans) =>
		document
			.elementsFromPoint(clientX, clientY)
			.map((el) => el.closest("[data-s]"))
			.find((el) => el && dans.contains(el))?.dataset;
	apercu.addEventListener("click", (ev) => {
		const d = touche(ev, apercu);
		if (d) {
			ouvrir(d.i, { s: d.s, t: d.t, i: d.i });
		}
	});
	vue.addEventListener("click", (ev) => {
		const d = touche(ev, vue);
		if (d) {
			choisirSujet(d.i, { s: d.s, t: d.t, i: d.i });
		}
	});
	atelier.addEventListener("click", ({ target }) => {
		if (target === atelier) {
			atelier.close(); // un toucher à côté de la fenêtre
			return;
		}
		const b = target.closest("[data-police]");
		if (b) {
			if (b.dataset.police) {
				etat.polices[sujet.info] = b.dataset.police;
			} else {
				delete etat.polices[sujet.info];
			}
			presser();
			garder();
			return;
		}
		const { vers } = target.dataset;
		if (vers) {
			const section = defile.querySelector(`[data-famille=${vers}]`);
			defile.scrollTo({ top: section.offsetTop, behavior: "smooth" });
		}
	});
	saisie.addEventListener("input", () => {
		const { s, t } = sujet.texte;
		// Un champ vidé attend la suite : retirer le texte a son bouton.
		if (saisie.value.trim()) {
			reecrit(s, t, saisie.value.trim());
			remettre.hidden = !etat.retouches[s];
			ecrireExemples();
		}
	});
	saisie.addEventListener("keydown", (ev) => {
		if (ev.key === "Enter") {
			atelier.close();
		}
	});
	remettre.addEventListener("click", () => {
		const { s, t } = sujet.texte;
		saisie.value = t;
		reecrit(s, t, t);
		remettre.hidden = true;
		ecrireExemples();
	});
	atelier.querySelector("[data-retirer]").addEventListener("click", () => {
		reecrit(sujet.texte.s, sujet.texte.t, "");
		atelier.close();
	});
	toutRemettre.addEventListener("click", () => {
		etat.retouches = {};
		garder();
	});
	const oeil = new IntersectionObserver(
		(vus) => {
			for (const { target, isIntersecting } of vus) {
				if (isIntersecting) {
					habiller(target.firstElementChild, target.dataset.police);
					oeil.unobserve(target);
				}
			}
		},
		{ root: defile, rootMargin: "200px" },
	);
	for (const b of polices) {
		if (b.dataset.police) {
			oeil.observe(b);
		}
	}
	montrer();
	return {
		montrer,
		/** Le champ vient d'être rempli par un carton repris. */
		relire() {
			etat = JSON.parse(champ.value);
			nommer();
		},
	};
}
