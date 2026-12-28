// Active les notifications sur cet appareil, et tient la cloche à jour.
const bloc = document.querySelector("[data-alertes]"),
	commandes = bloc?.dataset.pour === "commandes",
	fait = `C'est fait : cet appareil vous préviendra à chaque ${commandes ? "commande de musique ou de vidéo" : "réponse"}.`;
const possible =
	"serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const iphone =
	/iPhone|iPad/.test(navigator.userAgent) ||
	(navigator.userAgent.includes("Mac") && navigator.maxTouchPoints > 1);

const poster = async (chemin, abonnement) => {
	const f = new FormData(),
		{ endpoint, keys } = abonnement.toJSON();
	f.append("endpoint", endpoint);
	f.append("p256dh", keys.p256dh);
	f.append("auth", keys.auth);
	const r = await fetch(`/notifications/${chemin}`, { method: "POST", body: f });
	if (!r.ok) {
		throw new Error(await r.text());
	}
};

const montrer = (texte, ...boutons) => {
	if (!bloc) {
		return;
	}
	bloc.hidden = false;
	bloc.firstElementChild.textContent = texte;
	bloc.lastElementChild.replaceChildren(
		...boutons.map(([nom, classe, agir]) => {
			const b = document.createElement("button");
			b.type = "button";
			b.className = classe;
			b.textContent = nom;
			b.addEventListener("click", async () => {
				b.disabled = true;
				try {
					await agir();
				} catch (error) {
					console.warn(error);
					montrer("Cela n'a pas marché. Vérifiez votre connexion, puis réessayez.", [
						nom,
						classe,
						agir,
					]);
				}
				b.disabled = false;
			});
			return b;
		}),
	);
};

const couper = async () => {
	const s = await (await navigator.serviceWorker.ready).pushManager.getSubscription();
	if (s) {
		await poster("couper", s);
		await s.unsubscribe();
	}
	proposer();
};
const actives = (texte = "Les notifications sont actives sur cet appareil.") => {
	if (bloc?.dataset.alertes === "compact") {
		bloc.hidden = true;
		return;
	}
	montrer(
		texte,
		[
			"Essayer",
			"lien",
			async () => {
				await poster(
					"essai",
					await (await navigator.serviceWorker.ready).pushManager.getSubscription(),
				);
				actives("Notification envoyée. Elle arrive dans quelques secondes.");
			},
		],
		["Couper", "lien", couper],
	);
};
const activer = async () => {
	// D'abord la permission : elle doit suivre le toucher.
	if ((await Notification.requestPermission()) !== "granted") {
		proposer();
		return;
	}
	const [cle] = await Promise.all([
		fetch("/notifications/cle").then((r) => r.text()),
		navigator.serviceWorker.register("/sw.js"),
	]);
	const { pushManager } = await navigator.serviceWorker.ready;
	const s = await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: cle });
	await poster("activer", s);
	if (bloc.dataset.alertes === "compact") {
		montrer(fait);
	} else {
		actives(fait);
	}
};
function proposer() {
	// Sur la page d'un carton, rien à dire si cet appareil ne peut pas ou ne veut pas.
	if (
		bloc?.dataset.alertes === "compact" &&
		!iphone &&
		(!possible || Notification.permission === "denied")
	) {
		bloc.hidden = true;
		return;
	}
	if (!possible) {
		montrer(
			iphone
				? "Pour être prévenu sur iPhone : touchez Partager, puis « Sur l'écran d'accueil ». Ouvrez ensuite Carton237 depuis cette icône et activez les notifications."
				: "Ce navigateur ne reçoit pas de notifications. Ouvrez le site avec Chrome.",
		);
	} else if (Notification.permission === "denied") {
		montrer(
			"Les notifications sont bloquées pour ce site. Autorisez-les dans les réglages de votre navigateur, puis revenez ici.",
		);
	} else {
		montrer(
			commandes
				? "Soyez prévenu sur cet appareil dès qu'un client commande une musique ou une vidéo."
				: "Soyez prévenu sur cet appareil dès qu'un invité répond.",
			["Activer les notifications", "bouton petit", activer],
		);
	}
}

const debut = async () => {
	const s =
		possible &&
		Notification.permission === "granted" &&
		(await (await navigator.serviceWorker.getRegistration("/"))?.pushManager.getSubscription());
	if (!s) {
		proposer();
		return;
	}
	actives();
	// Après une nouvelle connexion, le site ne connaît plus cet appareil.
	if (sessionStorage.getItem("alertes") !== s.endpoint) {
		await poster("activer", s);
		sessionStorage.setItem("alertes", s.endpoint);
	}
};
debut().catch(console.warn);

navigator.serviceWorker?.addEventListener("message", ({ data }) => {
	const n = document.querySelector(".cloche b");
	if (data?.alerte && n) {
		n.textContent = String((Number(n.textContent) || 0) + 1);
		n.hidden = false;
	}
});
// Se déconnecter : l'appareil devra se présenter de nouveau.
document.addEventListener("submit", (ev) => {
	if (ev.target.getAttribute("action") === "/compte/deconnexion") {
		sessionStorage.removeItem("alertes");
	}
});
