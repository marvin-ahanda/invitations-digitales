import { ouvrir } from "./ouverture.js";

const scene = document.querySelector(".ouverture");
if (scene && CSS.supports("width: 1cqw")) {
	const page = document.querySelector("main");
	document.body.style.overflow = "hidden";
	page.inert = true;
	scene.querySelector("button").focus({ preventScroll: true });
	const carte = page.querySelector(".carte");
	const jouer = async () => {
		const premiere = !scene.classList.contains("ouverte");
		scrollTo(0, 0);
		if (premiere) {
			document.dispatchEvent(new Event("carton-ouvert"));
		}
		if (premiere && scene.dataset.vu) {
			fetch(scene.dataset.vu, { method: "POST", keepalive: true }).catch(() => {});
		}
		await ouvrir(scene, carte);
		if (premiere) {
			document.body.style.overflow = "";
			page.inert = false;
			page.tabIndex = -1;
			page.focus({ preventScroll: true });
		}
	};
	scene.addEventListener("click", jouer);
	if (scene.dataset.cle === "grattage") {
		void import("./grattage.js").then(({ gratter }) => gratter(scene, carte, jouer));
	}
}

const compte = document.getElementById("compte");
if (compte) {
	const battre = () => {
		const min = Math.floor((Number(compte.dataset.debut) - Date.now()) / 60_000);
		compte.hidden = min < 0;
		const v = { j: Math.floor(min / 1440), h: Math.floor(min / 60) % 24, m: min % 60 };
		for (const x of compte.querySelectorAll("[data-u]")) {
			x.textContent = v[x.dataset.u];
		}
	};
	battre();
	setInterval(battre, 10_000);
}

// « Répondre » suit l'invité pendant sa lecture. Il se retire sur la première page et devant la rubrique elle-même.
const raccourci = document.querySelector(".repondre");
if (raccourci) {
	const vus = new Map(),
		vue = new IntersectionObserver(
			(entrees) => {
				for (const x of entrees) {
					vus.set(x.target, x.isIntersecting);
				}
				raccourci.classList.toggle("la", ![...vus.values()].some(Boolean));
			},
			{ rootMargin: "0px 0px -25% 0px" },
		);
	vue.observe(document.querySelector(".scene"));
	vue.observe(document.getElementById("reponse"));
}

// Le plan : la vraie carte se charge quand l'invité s'en approche, ou au toucher si sa connexion est lente.
const plan = document.querySelector("[data-plan]");
if (plan) {
	const montrer = () => {
		if (plan.dataset.plan) {
			plan.append(
				Object.assign(document.createElement("iframe"), {
					src: plan.dataset.plan,
					title: "Plan du lieu",
				}),
			);
			delete plan.dataset.plan;
		}
	};
	plan.addEventListener("click", (ev) => {
		if (plan.dataset.plan) {
			ev.preventDefault();
			montrer();
		}
	});
	const { saveData = false, effectiveType = "4g" } = navigator.connection ?? {};
	// Un aperçu se redessine à chaque choix : il garde le dessin.
	if (top === self && !saveData && effectiveType === "4g") {
		const vue = new IntersectionObserver(
			([x]) => {
				if (x.isIntersecting) {
					vue.disconnect();
					montrer();
				}
			},
			{ rootMargin: "200px" },
		);
		vue.observe(plan);
	}
}

// Dans un exemple ou un aperçu, on essaie la réponse sans rien envoyer.
const essai = document.querySelector("form[data-essai]");
essai?.addEventListener("submit", (ev) => {
	ev.preventDefault();
	const vient = new FormData(essai).get("reponse") === "oui",
		mot = Object.assign(document.createElement("p"), {
			className: "message",
			textContent: `${vient ? "Merci !" : "C'est noté."} ${essai.dataset.essai}`,
		});
	mot.setAttribute("role", "status");
	essai.replaceWith(mot);
});

// Le dessin de l'image n'est chargé que pour qui la garde.
const garder = document.querySelector("[data-telecharger]");
garder?.addEventListener("click", async () => (await import("./image.js")).telecharger(garder));
