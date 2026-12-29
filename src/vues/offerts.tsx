/** Administration des accès offerts. */
import { lienWhatsapp, numeroWhatsapp } from "../modele.ts";
import { Onglets } from "./admin.tsx";
import { Champ, Page } from "./page.tsx";

export interface LigneOfferte {
	email: string;
	le: number;
	/** Le compte, s'il est déjà ouvert. */
	id: number | null;
	prenom: string | null;
	telephone: string | null;
	code: string | null;
	cartons: number;
	/** Forfaits pris avec son code. */
	clients: number;
}

export const PageOfferts = ({
	lignes,
	max,
	courriel,
	message,
}: {
	lignes: Array<LigneOfferte>;
	max: number;
	courriel: boolean;
	message: (l: LigneOfferte) => string;
}) => (
	<Page titre="Accès offerts" tete={<link rel="stylesheet" href="/promos.css" />}>
		<section class="contenu pile">
			<Onglets actif="offerts" />
			<div>
				<h1>Accès offerts</h1>
				<p>
					Pour vos influenceurs : ils créent autant de cartons qu'ils veulent sans payer, et
					partagent leur code promo.
				</p>
			</div>
			<form method="post" class="panneau pile">
				<Champ
					nom="emails"
					label="Adresses e-mail"
					aide={`Une ou plusieurs, ${max} à la fois. Avec ou sans compte : l'accès s'active à l'inscription.`}
				>
					<textarea
						id="emails"
						name="emails"
						rows={3}
						required
						placeholder={"influenceur@exemple.com\nautre@exemple.com"}
					/>
				</Champ>
				{courriel && (
					<label class="prevenir">
						<input type="checkbox" name="prevenir" value="oui" checked /> Les prévenir par e-mail
					</label>
				)}
				<button class="bouton">Offrir l'accès gratuit</button>
			</form>
			{!lignes.length && <p class="vide">Vous n'avez encore offert aucun accès.</p>}
			<ul class="codes">
				{lignes.map((l) => (
					<li class="panneau">
						<h2 class="adresse">{l.id ? l.prenom : l.email}</h2>
						<p>
							{l.id ? (
								<>
									<a href={`/admin/clients/${l.id}`}>{l.email}</a>
									<br />
									{l.cartons} carton{l.cartons > 1 ? "s" : ""}.{" "}
									{l.code ? (
										<>
											Code <strong>{l.code}</strong>, utilisé pour {l.clients} forfait
											{l.clients > 1 ? "s" : ""}.
										</>
									) : (
										"Pas encore de code promo."
									)}
								</>
							) : (
								"Pas encore de compte. L'accès l'attend à cette adresse."
							)}
						</p>
						<div class="outils">
							<a
								class="bouton petit whatsapp"
								href={lienWhatsapp(numeroWhatsapp(l.telephone ?? "", ""), message(l))}
								target="_blank"
								rel="noopener"
							>
								Prévenir sur WhatsApp
							</a>
							<form method="post" action="/admin/offerts/retirer">
								<button class="lien" name="email" value={l.email}>
									Retirer l'accès
								</button>
							</form>
						</div>
					</li>
				))}
			</ul>
		</section>
	</Page>
);
