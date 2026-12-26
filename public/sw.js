// Reçoit les notifications, même quand le site est fermé. Ne garde aucune page.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (ev) => ev.waitUntil(self.clients.claim()));

self.addEventListener("push", (ev) => {
	const a = ev.data?.json() ?? {};
	ev.waitUntil(
		Promise.all([
			self.registration.showNotification(a.titre ?? "Nouvelle réponse", {
				body: a.texte ?? "",
				icon: "/icone-192.png",
				badge: "/icone-badge.png",
				tag: a.sujet,
				renotify: !!a.sujet,
				lang: "fr",
				data: { url: a.url ?? "/notifications" },
			}),
			self.clients
				.matchAll({ type: "window" })
				.then((pages) =>
					pages.forEach((p) =>
						p.postMessage({ alerte: a.url === "/notifications" && a.sujet !== "essai" }),
					),
				),
		]),
	);
});

self.addEventListener("notificationclick", (ev) => {
	ev.notification.close();
	const { url } = ev.notification.data;
	ev.waitUntil(
		self.clients.matchAll({ type: "window" }).then(async (pages) => {
			const page = pages[0];
			if (!page) {
				return self.clients.openWindow(url);
			}
			await page.focus();
			return page.navigate(url);
		}),
	);
});
