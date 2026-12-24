// Le menu se referme en touchant ailleurs, après un lien ou avec Échap.
const menu = document.querySelector(".menu");
document.addEventListener("click", (ev) => {
	if (menu.open && (!menu.contains(ev.target) || ev.target.closest("a"))) {
		menu.open = false;
	}
});
document.addEventListener("keydown", (ev) => {
	if (ev.key === "Escape" && menu.open) {
		menu.open = false;
		menu.firstElementChild.focus();
	}
});
