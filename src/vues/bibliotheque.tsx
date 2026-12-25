/** La bibliothèque de fichiers du propriétaire du site. */
import type { chercherFichiers, Range } from "../bibliotheque.tsx";
import { ESPACE } from "../fichiers.ts";
import { numero } from "../forfaits.ts";
import { dateLongue } from "../modele.ts";
import { Onglets } from "./admin.tsx";
import { Pages, s } from "./gestion.tsx";
import { Champ, Page } from "./page.tsx";

const ICI = "/admin/bibliotheque";
export const poids = (n: number) =>
	n >= 1_000_000
		? `${(n / 1_000_000).toFixed(1).replace(".", ",")} Mo`
		: `${Math.max(1, Math.round(n / 1000))} Ko`;
const leJour = (t: number) => dateLongue(new Date(t + 3_600_000).toISOString().slice(0, 10)); // heure de Douala

/** Une grille d'images. choix : la page les fait choisir au lieu d'ouvrir leur fiche. */
export const Vignettes = ({ fichiers }: { fichiers: Array<Range> }) => (
	<ul class="vignettes">
		{fichiers.map((f) => (
			<li>
				<a href={`${ICI}/${f.id}`}>
					<img src={`${ICI}/${f.id}/image?mini`} alt="" loading="lazy" decoding="async" />
					<b>{f.nom}</b>
					<small>
						{f.largeur} × {f.hauteur}, {poids(f.poids)}
						{f.commande && `, ${numero({ id: f.commande })}`}
					</small>
				</a>
			</li>
		))}
	</ul>
);

export const PageBibliotheque = ({
	fichiers,
	trouves,
	page,
	pages,
	dossiers,
	occupe,
	q,
	dossier,
	archives,
	poidsMax,
}: Awaited<ReturnType<typeof chercherFichiers>> & {
	q: string;
	dossier: string;
	archives: boolean;
	poidsMax: number;
}) => (
	<Page titre="Bibliothèque" scripts={["bibliotheque"]}>
		<section class="contenu pile">
			<Onglets actif="bibliotheque" />
			<div>
				<h1>Bibliothèque</h1>
				<p>
					Vos montages, couvertures et photos retouchées. Ils restent privés tant qu'aucun carton ne
					les montre.
				</p>
			</div>
			{!archives && (
				<form
					method="post"
					class="panneau pile"
					data-importer={ICI}
					data-max={poidsMax}
					enctype="multipart/form-data"
				>
					<label class="zone-depot">
						<svg viewBox="0 0 24 24" aria-hidden="true">
							<path d="M12 16V5M7.5 9.5 12 5l4.5 4.5M5 19h14" />
						</svg>
						<strong>Importer des images</strong>
						<small>
							Touchez ici, ou glissez vos fichiers. JPEG, PNG ou WebP, {poidsMax} Mo chacun au plus.
						</small>
						<input type="file" accept="image/jpeg,image/png,image/webp" multiple />
					</label>
					<div class="grille">
						<Champ
							nom="dossier"
							label="Ranger dans le dossier"
							value={dossier}
							maxlength={60}
							list="dossiers"
							placeholder="Mariage Awa et Junior"
						/>
						<Champ nom="commande" label="Rattacher à la commande" placeholder="CT-00012" />
					</div>
					<datalist id="dossiers">
						{dossiers.map((d) => (
							<option value={d.nom} />
						))}
					</datalist>
					<p class="etat-envoi" role="status" />
				</form>
			)}
			<form class="recherche" role="search">
				<input
					type="search"
					name="q"
					value={q}
					placeholder="Nom ou identifiant"
					aria-label="Chercher un fichier"
				/>
				{dossier && <input type="hidden" name="dossier" value={dossier} />}
				{archives && <input type="hidden" name="archives" value="" />}
				<button class="bouton petit second">Chercher</button>
			</form>
			<nav class="filtres" aria-label="Dossiers">
				<a href={ICI} aria-current={!dossier && !archives ? "page" : undefined}>
					Tous
				</a>
				{dossiers.map((d) => (
					<a
						href={`${ICI}?dossier=${encodeURIComponent(d.nom)}`}
						aria-current={d.nom === dossier ? "page" : undefined}
					>
						{d.nom} ({d.n})
					</a>
				))}
				<a href={`${ICI}?archives`} aria-current={archives ? "page" : undefined}>
					Archives
				</a>
			</nav>
			{fichiers.length ? (
				<>
					<small>
						{trouves} fichier{s(trouves)}
					</small>
					<Vignettes fichiers={fichiers} />
				</>
			) : (
				<p class="vide">
					{q || dossier
						? "Aucun fichier ne correspond."
						: archives
							? "Aucun fichier archivé."
							: "Importez votre premier montage : il sera prêt à poser sur un carton."}
				</p>
			)}
			<Pages page={page} pages={pages} q={q} {...(dossier ? { dossier } : {})} />
			<label class="jauge">
				<span>
					Espace utilisé par tout le site : {poids(occupe)} sur {poids(ESPACE).replace(",0", "")}
				</span>
				<progress value={occupe} max={ESPACE} />
			</label>
		</section>
	</Page>
);

export const FicheFichier = ({ f }: { f: Range }) => (
	<Page titre={f.nom} scripts={["gestion"]}>
		<section class="contenu fichier">
			<div class="large">
				<Onglets actif="bibliotheque" />
			</div>
			<figure>
				<a href={`${ICI}/${f.id}/image`} target="_blank">
					<img src={`${ICI}/${f.id}/image`} alt={f.nom} width={f.largeur} height={f.hauteur} />
				</a>
			</figure>
			<div class="pile">
				<div>
					<p class="retour">
						<a href={ICI}>Bibliothèque</a>
					</p>
					<h1>{f.nom}</h1>
					<p>
						{f.largeur} × {f.hauteur}, {poids(f.poids)}, ajouté le {leJour(f.cree_le)} par{" "}
						{f.auteur}.{f.archive_le && " Archivé."}
					</p>
					<button type="button" class="lien" data-copier={f.id}>
						Copier l'identifiant
					</button>
				</div>
				<form method="post" class="panneau pile">
					<Champ nom="nom" label="Nom" value={f.nom} maxlength={120} required />
					<Champ nom="dossier" label="Dossier" value={f.dossier} maxlength={60} />
					<Champ
						nom="commande"
						label="Commande"
						value={f.commande ? numero({ id: f.commande }) : ""}
						placeholder="CT-00012"
						aide="Son numéro, ou la référence du carton. Vide, le fichier est libre."
					/>
					<div>
						<button class="bouton">Enregistrer</button>
					</div>
				</form>
				{f.code && (
					<p>
						Rattaché à <a href={`/admin/studio/${f.code}`}>{f.titre}</a>.
					</p>
				)}
				{f.code && !f.archive_le && (
					<form method="post" action={`/admin/studio/${f.code}/poser`} class="actions">
						<button class="bouton second petit" name="couverture" value={f.id}>
							Utiliser en couverture
						</button>
						<button class="bouton second petit" name="galerie" value={f.id}>
							Ajouter à la galerie
						</button>
					</form>
				)}
				<form method="post" class="outils">
					<button class="lien" name="suite" value={f.archive_le ? "ressortir" : "archiver"}>
						{f.archive_le ? "Sortir des archives" : "Archiver"}
					</button>
				</form>
				{f.usages ? (
					<small>
						Un carton ou l'une de ses versions s'en sert : il ne peut pas être supprimé, seulement
						archivé.
					</small>
				) : (
					<details>
						<summary>Supprimer</summary>
						<form method="post" class="pile">
							<p>Le fichier sera effacé pour de bon.</p>
							<div>
								<button class="bouton petit danger" name="suite" value="effacer">
									Supprimer définitivement
								</button>
							</div>
						</form>
					</details>
				)}
			</div>
		</section>
	</Page>
);
