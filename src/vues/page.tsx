import { env } from "cloudflare:workers";
import { raw } from "hono/html";
import { useContext } from "hono/jsx";
import type { Child } from "hono/jsx";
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
	const { utilisateur } = useContext(ContexteInfos);
	return (
		<Html
			titre={`${titre} | ${env.NOM_SITE}`}
			corps={{ class: classe }}
			tete={
				<>
					<link rel="stylesheet" href="/app.css" />
					{scripts.map((s) => (
						<script src={`/js/${s}.js`} type="module" />
					))}
					{tete}
				</>
			}
		>
			<header class="entete">
				<a class="marque" href="/">
					{env.NOM_SITE}
				</a>
				<nav>
					{utilisateur ? (
						<>
							{!!utilisateur.admin && <a href="/admin">Administration</a>}
							<a href="/evenements">Mes cartons</a>
							<form method="post" action="/compte/deconnexion">
								<button class="lien">Se déconnecter</button>
							</form>
						</>
					) : (
						<>
							<a href="/compte/connexion">Se connecter</a>
							<a class="bouton petit" href="/compte/inscription">
								Créer un compte
							</a>
						</>
					)}
				</nav>
			</header>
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
