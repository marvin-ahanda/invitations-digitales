import { raw } from "hono/html";
import { encode } from "uqr";
import {
	aCouverture,
	couleursTheme,
	dateLongue,
	debut,
	heureLongue,
	programme,
	titreComplet,
	ton,
} from "../modele.ts";
import type { Evenement, Invite } from "../modele.ts";
import { peut } from "../forfaits.ts";
import { Ouverture, styleOuverture } from "../ouvertures/index.tsx";
import type { Erreurs } from "../saisie.ts";
import { Carte, styleTheme } from "./carte.tsx";
import { Album } from "./galerie.tsx";
import { Champ, Html, Message } from "./page.tsx";

/** Masque imposé : départager les huit prend sept fois plus de calcul, et tous se lisent. Une bande par suite de cases noires. */
export function qrCode(contenu: string): string {
	const { data, size } = encode(contenu, { ecc: "M", border: 2, maskPattern: 0 });
	let trace = "";
	for (let y = 0; y < size; y++) {
		for (let x = 0; x < size; x++) {
			const debutBande = x;
			while (data[y][x]) {
				x++;
			}
			if (x > debutBande) {
				trace += `M${debutBande} ${y}h${x - debutBande}v1H${debutBande}z`;
			}
		}
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${size}v${size}H0z"/><path d="${trace}"/></svg>`;
}

export function Carton({
	e,
	invite: i,
	origine,
	retour,
	ouvert,
	direct,
	album = [],
	erreurs = {},
	valeurs = {},
}: {
	e: Evenement;
	invite: Invite | null;
	origine: string;
	/** Page de gestion de ce carton, proposée sur un brouillon à qui peut le voir. */
	retour: string;
	ouvert: boolean;
	direct: boolean;
	/** Adresses des photos de la galerie, quand les invités la voient. */
	album?: Array<string>;
	erreurs?: Erreurs;
	valeurs?: Record<string, string>;
}) {
	const etapes = programme(e),
		couleurs = couleursTheme(e),
		quand = debut(e);
	const reponse = valeurs["reponse"] ?? (i && i.reponse !== "attente" ? i.reponse : "");
	const presents = Number(valeurs["presents"] ?? (i?.presents || i?.places || 1));
	const ics = `/i/${e.code}/agenda.ics`,
		places = i?.places ?? 1;
	const hommage = ton(e) === "hommage",
		sobre = hommage || e.type === "professionnel";
	const resume = `${dateLongue(e.date)}, ${heureLongue(e.heure)}. ${e.lieu}.`;
	return (
		<Html
			titre={titreComplet(e)}
			corps={{
				class: "public",
				style: styleTheme(e.modele),
			}}
			tete={
				<>
					<link rel="stylesheet" href="/carton.css" />
					<meta name="robots" content="noindex" />
					<meta name="description" content={resume} />
					<meta property="og:title" content={titreComplet(e)} />
					<meta property="og:description" content={resume} />
					<meta
						property="og:image"
						content={`${origine}/i/${e.code}/apercu.jpg?v=${e.modifie_le}`}
					/>
					<meta property="og:type" content="website" />
					<noscript>
						<style>{".ouverture{display:none}"}</style>
					</noscript>
					{!direct && <style>{raw(styleOuverture(e.ouverture))}</style>}
					<script src="/js/carton.js" type="module" />
					{album.length > 0 && <script src="/js/visionneuse.js" type="module" />}
				</>
			}
		>
			{!direct && <Ouverture e={e} invite={i} />}
			{!e.publie && (
				<p class="bandeau">
					Brouillon : les invités ne voient pas encore cette page. <a href={retour}>Retour</a>
				</p>
			)}
			<main>
				<div class="scene">
					<Carte e={e} {...(i ? { invite: i.nom } : {})} />
					{i && aCouverture(e) && <p class="pour-invite">Pour {i.nom}</p>}
				</div>
				<div class="suite">
					{quand > Date.now() && !hommage && (
						<div class="compte" id="compte" data-debut={String(quand)} hidden>
							{[
								["j", "jours"],
								["h", "heures"],
								["m", "minutes"],
							].map(([k, n]) => (
								<p>
									<strong data-u={k} /> {n}
								</p>
							))}
						</div>
					)}
					{e.mot && <p class="mot">{e.mot}</p>}

					<section>
						<h2>Rendez-vous</h2>
						<p class="fort">
							{dateLongue(e.date)}, {heureLongue(e.heure)}
						</p>
						<p>
							{e.lieu}
							{e.adresse && (
								<>
									<br />
									{e.adresse}
								</>
							)}
						</p>
						<div class="boutons">
							{e.lien_carte && (
								<a href={e.lien_carte} target="_blank" rel="noopener noreferrer">
									Itinéraire
								</a>
							)}
							<a href={ics}>Ajouter à mon agenda</a>
							<button type="button" data-telecharger>
								Garder l'image
							</button>
						</div>
					</section>

					{etapes.length > 0 && (
						<section>
							<h2>Programme</h2>
							<ol class="programme">
								{etapes.map((x) => (
									<li>
										<time>{heureLongue(x.heure)}</time>
										<p>
											{x.titre}
											{x.lieu && <small>{x.lieu}</small>}
										</p>
									</li>
								))}
							</ol>
						</section>
					)}
					{(e.tenue || couleurs.length > 0) && (
						<section class="infos">
							<h2>Thème</h2>
							{e.tenue && <p class="fort">{e.tenue}</p>}
							{couleurs.length > 0 && (
								<ul class="tons">
									{couleurs.map((x) => (
										<li>
											<span style={`background:${x.teinte}`} />
											{x.nom}
										</li>
									))}
								</ul>
							)}
							<p>
								{sobre
									? "Si vous le pouvez, habillez-vous dans cet esprit."
									: "Habillez-vous dans l'esprit du thème, à votre façon."}
							</p>
						</section>
					)}
					{album.length > 0 && <Album e={e} photos={album} />}
					{e.contact && (
						<section class="infos">
							<h2>Contact</h2>
							<p>{e.contact}</p>
						</section>
					)}

					{(i || !!e.inscription_libre) && peut(e, "rsvp") && (
						<section id="reponse">
							<h2>Votre réponse</h2>
							<Message />
							{i?.reponse === "oui" && (
								<div class="passe">
									{peut(e, "qr_invites") && (
										<div class="qr">{raw(qrCode(`${origine}/entree/${e.code}/${i.jeton}`))}</div>
									)}
									<p>
										<span class="fort">{i.nom}</span>
										<br />
										{i.presents} personne{i.presents > 1 ? "s" : ""}
										{!!e.tables_visibles && i.numero_table && <>, {i.numero_table}</>}
									</p>
									<p>
										{peut(e, "qr_invites")
											? "Montrez ce code à l'entrée."
											: "Votre présence est confirmée."}
									</p>
								</div>
							)}
							{i?.reponse === "non" && <p>Vous avez répondu que vous ne pourrez pas venir.</p>}
							{ouvert ? (
								<details open={!i || i.reponse === "attente" || Object.keys(erreurs).length > 0}>
									<summary>
										{i && i.reponse !== "attente"
											? "Modifier ma réponse"
											: sobre
												? "Pourrez-vous venir ?"
												: "Serez-vous des nôtres ?"}
									</summary>
									<form method="post" action={`/i/${e.code}${i ? `/${i.jeton}` : ""}`}>
										{!i && (
											<Champ
												nom="nom"
												label="Votre nom"
												value={valeurs["nom"]}
												erreur={erreurs["nom"]}
												required
												maxlength={100}
												autocomplete="name"
											/>
										)}
										{!i && (
											<Champ
												nom="telephone"
												label="Téléphone (facultatif)"
												type="tel"
												value={valeurs["telephone"]}
												erreur={erreurs["telephone"]}
												maxlength={30}
												autocomplete="tel"
											/>
										)}
										<div class="choix">
											<label>
												<input
													type="radio"
													name="reponse"
													value="oui"
													required
													checked={reponse === "oui"}
												/>
												<span>{sobre ? "Oui, je viendrai" : "Oui, avec joie"}</span>
											</label>
											<label>
												<input
													type="radio"
													name="reponse"
													value="non"
													checked={reponse === "non"}
												/>
												<span>{sobre ? "Non, je ne pourrai pas" : "Non, hélas"}</span>
											</label>
										</div>
										{erreurs["reponse"] && <p class="erreur-champ">{erreurs["reponse"]}</p>}
										{places > 1 && (
											<Champ
												nom="presents"
												label="Combien serez-vous ?"
												erreur={erreurs["presents"]}
											>
												<select id="presents" name="presents">
													{Array.from({ length: places }, (_, n) => (
														<option value={n + 1} selected={n + 1 === presents}>
															{n + 1}
														</option>
													))}
												</select>
											</Champ>
										)}
										<Champ
											nom="message"
											label={`Un mot pour ${hommage ? "la famille" : "les hôtes"} (facultatif)`}
											erreur={erreurs["message"]}
										>
											<textarea id="message" name="message" rows={3} maxlength={500}>
												{valeurs["message"] ?? i?.message ?? ""}
											</textarea>
										</Champ>
										<button>Envoyer ma réponse</button>
										{e.limite_reponse && (
											<small>Merci de répondre avant le {dateLongue(e.limite_reponse)}.</small>
										)}
									</form>
								</details>
							) : (
								(!i || i.reponse === "attente") && (
									<p>Les réponses sont closes{e.contact && <>. Contact : {e.contact}</>}.</p>
								)
							)}
						</section>
					)}
				</div>
			</main>
		</Html>
	);
}
