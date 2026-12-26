// Quatre places à photos : flèches et glisser pour changer l'ordre. La page dit quoi faire d'une photo choisie, et d'un nouvel ordre.

/** recevoir(cadre, fichiers) : des images choisies à cette place. ranger() : l'ordre affiché vient de changer. */
export function installerPlaces(zone, { recevoir, ranger }) {
	const liste = zone.querySelector("ol"),
		etat = zone.querySelector("[role=status]");
	const cadres = () => [...liste.children];
	const dire = (texte, erreur = false) => {
		etat.textContent = texte;
		etat.classList.toggle("erreur-champ", erreur);
	};
	zone.addEventListener("change", (ev) => {
		if (ev.target.type === "file" && ev.target.files.length) {
			void recevoir(ev.target.closest("li"), [...ev.target.files]);
		}
	});
	function numeroter() {
		for (const [n, x] of cadres().entries()) {
			x.querySelector("img")?.setAttribute("alt", `Photo ${n + 1}`);
			x.querySelector("a")?.setAttribute("aria-label", `Voir la photo ${n + 1}`);
			x.querySelector("[data-sens='-1']")?.setAttribute("aria-label", `Avancer la photo ${n + 1}`);
			x.querySelector("[data-sens='1']")?.setAttribute("aria-label", `Reculer la photo ${n + 1}`);
		}
	}
	function echanger(a, b) {
		const repere = document.createComment("");
		a.replaceWith(repere);
		b.replaceWith(a);
		repere.replaceWith(b);
	}
	zone.addEventListener("click", (ev) => {
		const sens = Number(ev.target.closest("[data-sens]")?.dataset.sens);
		if (sens) {
			const cadre = ev.target.closest("li"),
				voisin = cadres()[cadres().indexOf(cadre) + sens];
			if (voisin) {
				echanger(cadre, voisin);
				cadre.querySelector(`[data-sens="${sens}"]`).focus();
				void ranger();
			}
		}
	});

	// Glisser : à la souris tout de suite, au doigt après un court appui pour laisser la page défiler.
	let prise = null;
	const sous = (ev) =>
		document
			.elementsFromPoint(ev.clientX, ev.clientY)
			.map((x) => x.closest("li"))
			.find((x) => x && x.parentElement === liste && x !== prise.cadre);
	const saisir = () => {
		prise.active = true;
		prise.cadre.classList.add("saisie");
		navigator.vibrate?.(12);
	};
	function lacher() {
		if (!prise) {
			return;
		}
		clearTimeout(prise.attente);
		prise.cadre.classList.remove("saisie");
		prise.cadre.style.translate = "";
		for (const x of cadres()) {
			x.classList.remove("visee");
		}
		prise = null;
	}
	liste.addEventListener("pointerdown", (ev) => {
		const cadre = ev.target.closest("a") && ev.target.closest("li");
		if (cadre && ev.button === 0 && !prise) {
			prise = { cadre, id: ev.pointerId, x: ev.clientX, y: ev.clientY, active: false };
			if (ev.pointerType !== "mouse") {
				prise.attente = setTimeout(saisir, 280);
			}
		}
	});
	addEventListener("pointermove", (ev) => {
		if (prise?.id !== ev.pointerId) {
			return;
		}
		const dx = ev.clientX - prise.x,
			dy = ev.clientY - prise.y;
		if (!prise.active) {
			if (Math.hypot(dx, dy) < 8) {
				return;
			}
			if (ev.pointerType !== "mouse") {
				lacher(); // la page défile
				return;
			}
			saisir();
		}
		prise.cadre.style.translate = `${dx}px ${dy}px`;
		const cible = sous(ev);
		for (const x of cadres()) {
			x.classList.toggle("visee", x === cible);
		}
	});
	addEventListener("pointerup", (ev) => {
		if (prise?.id !== ev.pointerId) {
			return;
		}
		const { cadre, active } = prise,
			cible = active && sous(ev);
		lacher();
		if (active) {
			// Le relâchement ne doit pas ouvrir la photo.
			const taire = (clic) => clic.preventDefault();
			addEventListener("click", taire, { capture: true, once: true });
			setTimeout(() => removeEventListener("click", taire, { capture: true }), 50);
		}
		if (cible) {
			echanger(cadre, cible);
			void ranger();
		}
	});
	addEventListener("pointercancel", lacher);
	liste.addEventListener("touchmove", (ev) => prise?.active && ev.preventDefault(), {
		passive: false,
	});
	liste.addEventListener("dragstart", (ev) => ev.preventDefault());
	liste.addEventListener("contextmenu", (ev) => prise && ev.preventDefault());
	return { cadres, dire, numeroter };
}
