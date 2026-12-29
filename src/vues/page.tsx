import { env } from "cloudflare:workers";
import { raw } from "hono/html";
import { useContext } from "hono/jsx";
import type { Child } from "hono/jsx";
import { PUBLIQUES, Reperes } from "../referencement.tsx";
import { ContexteInfos } from "../rendu.tsx";

export function Html({
	titre,
	tete,
	corps,
	children,
}: {
	titre: string;
	tete?: Child;
	corps?: Record<string, string>;
	children?: Child;
}) {
	return (
		<>
			{raw("<!DOCTYPE html>")}
			<html lang="fr">
				<head>
					<meta charset="utf-8" />
					<meta name="viewport" content="width=device-width, initial-scale=1" />
					<title>{titre}</title>
					<link rel="icon" href="/icone.svg" type="image/svg+xml" />
					<link rel="stylesheet" href="/carte.css" />
					{tete}
				</head>
				<body {...corps}>{children}</body>
			</html>
		</>
	);
}

/** Couleurs, polices et en-tête, communs à l'accueil et à l'application. */
export const Charte = () => (
	<>
		<meta name="theme-color" content="#191a1a" />
		<link rel="manifest" href="/manifest.webmanifest" />
		<link rel="apple-touch-icon" href="/icone-192.png" />
		<script src="/js/mode.js" />
		<link
			rel="preload"
			href="/polices/afacad-flux-800.woff2"
			as="font"
			type="font/woff2"
			crossorigin=""
		/>
		<link rel="stylesheet" href="/charte.css" />
	</>
);

export const Marque = () => (
	<a class="marque" href="/">
		<svg viewBox="0 0 34 24" aria-hidden="true">
			<path d="M3 1h28a2 2 0 0 1 1.3 3.5L18.6 15a2.6 2.6 0 0 1-3.2 0L1.7 4.5A2 2 0 0 1 3 1Z" />
			<path d="M0 8.4V20a4 4 0 0 0 4 4h26a4 4 0 0 0 4-4V8.4L20.6 18.2a6 6 0 0 1-7.2 0Z" />
		</svg>
		{env.NOM_SITE}
	</a>
);

/** Mode clair ou sombre (public/js/mode.js). */
export const BoutonMode = () => (
	<button
		type="button"
		class="mode"
		data-mode
		aria-pressed="false"
		aria-label="Mode clair"
		title="Mode clair ou sombre"
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" />
		</svg>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M20 14.2A8.2 8.2 0 0 1 9.8 4a8.2 8.2 0 1 0 10.2 10.2Z" />
		</svg>
	</button>
);

export const BoutonMenu = () => (
	<summary aria-label="Menu">
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M4 7h16M4 12h16M4 17h16" />
		</svg>
	</summary>
);

const Cloche = ({ nombre }: { nombre: number }) => (
	<a
		class="cloche"
		href="/notifications"
		aria-label={nombre ? `Notifications, ${nombre} à lire` : "Notifications"}
		title="Notifications"
	>
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M6 10a6 6 0 0 1 12 0c0 5 2 6.5 2 6.5H4S6 15 6 10ZM10 20a2.2 2.2 0 0 0 4 0" />
		</svg>
		<b hidden={!nombre}>{nombre > 99 ? "99+" : nombre}</b>
	</a>
);

const MonCompte = () => (
	<a class="cloche ordinateur" href="/compte" aria-label="Mon compte" title="Mon compte">
		<svg viewBox="0 0 24 24" aria-hidden="true">
			<path d="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.2a7.5 7.5 0 0 1 15 0" />
		</svg>
	</a>
);

/** Les mêmes liens, en clair sur ordinateur et dans le menu au téléphone. */
function Entete() {
	const { utilisateur, auxiliaire, chemin } = useContext(ContexteInfos);
	const ici = (adresse: string) => (chemin === adresse ? "page" : undefined);
	// Un auxiliaire sans compte retrouve ses cartons ici ; sur la page de connexion, c'est un visiteur comme un autre.
	if (!utilisateur && (!auxiliaire || chemin.startsWith("/compte"))) {
		return (
			<header class="entete">
				<Marque />
				<div class="actions">
					<BoutonMode />
					<a class="touche discrete ordinateur" href="/creations">
						Musique et vidéo
					</a>
					<a class="touche discrete ordinateur" href="/tarifs">
						Tarifs
					</a>
					<a class="touche discrete ordinateur" href="/compte/inscription">
						Créer un compte
					</a>
					<a class="touche vive" href="/compte/connexion">
						Se connecter
					</a>
				</div>
			</header>
		);
	}
	const liens = (
		<>
			<a href="/evenements" aria-current={ici("/evenements")}>
				Mes cartons
			</a>
			<a href="/evenements/nouveau" aria-current={ici("/evenements/nouveau")}>
				Nouveau carton
			</a>
			{utilisateur && (
				<a
					href="/mes-creations"
					aria-current={chemin.startsWith("/mes-creations") ? "page" : undefined}
				>
					Mes créations
				</a>
			)}
			<a href="/creations" aria-current={chemin.startsWith("/creations") ? "page" : undefined}>
				Musique et vidéo
			</a>
			<a href="/tarifs" aria-current={ici("/tarifs")}>
				Tarifs
			</a>
			{!!utilisateur?.a_forfait && (
				<a href="/code-promo" aria-current={ici("/code-promo")}>
					Code promo
				</a>
			)}
			{!!utilisateur?.admin && (
				<a href="/admin" aria-current={chemin.startsWith("/admin") ? "page" : undefined}>
					Administration
				</a>
			)}
		</>
	);
	return (
		<header class="entete">
			<Marque />
			<nav class="rubriques" aria-label="Principale">
				{liens}
			</nav>
			<div class="actions">
				<Cloche nombre={chemin === "/notifications" ? 0 : (utilisateur?.nouvelles ?? 0)} />
				<BoutonMode />
				{utilisateur && <MonCompte />}
				<form class="ordinateur" method="post" action="/compte/deconnexion">
					<button class="touche discrete">Se déconnecter</button>
				</form>
				<a class="touche vive mobile" href="/evenements">
					Mes cartons
				</a>
				<details class="menu">
					<BoutonMenu />
					<div>
						{liens}
						{utilisateur && (
							<a href="/compte" aria-current={ici("/compte")}>
								Mon compte
							</a>
						)}
						<form method="post" action="/compte/deconnexion">
							<button>Se déconnecter</button>
						</form>
					</div>
				</details>
			</div>
		</header>
	);
}

export function Message() {
	const { message } = useContext(ContexteInfos);
	return message ? (
		<p class={message.erreur ? "message erreur" : "message"} role="status">
			{message.texte}
		</p>
	) : null;
}

export function Page({
	titre,
	scripts = [],
	classe = "",
	tete,
	children,
}: {
	titre: string;
	scripts?: Array<string>;
	classe?: string;
	tete?: Child;
	children?: Child;
}) {
	const { utilisateur, auxiliaire, chemin } = useContext(ContexteInfos),
		complet = `${(Object.hasOwn(PUBLIQUES, chemin) && PUBLIQUES[chemin].titre) || titre} | ${env.NOM_SITE}`;
	return (
		<Html
			titre={complet}
			corps={{ class: classe }}
			tete={
				<>
					<Reperes chemin={chemin} titre={complet} />
					<Charte />
					<link rel="stylesheet" href="/app.css" />
					{(utilisateur || auxiliaire ? ["menu", "alertes", ...scripts] : scripts).map((s) => (
						<script src={`/js/${s}.js`} type="module" />
					))}
					{tete}
				</>
			}
		>
			<Entete />
			<main>
				<Message />
				{children}
			</main>
		</Html>
	);
}

export const Simple = ({ titre, children }: { titre: string; children?: Child }) => (
	<Page titre={titre}>
		<section class="etroit">
			<h1>{titre}</h1>
			{children}
		</section>
	</Page>
);

interface ChampProps {
	nom: string;
	label: string;
	erreur?: string | undefined;
	aide?: string;
	large?: boolean;
	children?: Child;
	[attribut: string]: unknown;
}
/** Libellé, contrôle, aide et erreur. Sans enfant, le contrôle est un <input>. */
export function Champ({ nom, label, erreur, aide, large, children, ...reste }: ChampProps) {
	return (
		<div class={large ? "champ large" : "champ"}>
			<label for={nom}>{label}</label>
			{children ?? (
				<input
					id={nom}
					name={nom}
					aria-invalid={erreur ? "true" : undefined}
					aria-describedby={erreur ? `${nom}-erreur` : undefined}
					{...reste}
				/>
			)}
			{aide && <small>{aide}</small>}
			{erreur && (
				<p class="erreur-champ" id={`${nom}-erreur`}>
					{erreur}
				</p>
			)}
		</div>
	);
}
