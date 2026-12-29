/** Règles de confidentialité et conditions d'utilisation. Tout changement du site qui touche aux données se reporte ici. */
import { env } from "cloudflare:workers";
import { Page } from "./page.tsx";

/** Adresse publique, la même que sur l'écran de connexion Google. */
const CONTACT = "marvinahanda944@gmail.com";
const MISE_A_JOUR = "27 décembre 2026";
const Contact = () => <a href={`mailto:${CONTACT}`}>{CONTACT}</a>;

export const PageConfidentialite = () => (
	<Page titre="Règles de confidentialité">
		<article class="etroit texte-legal">
			<h1>Règles de confidentialité</h1>
			<p>
				Dernière mise à jour : {MISE_A_JOUR}. {env.NOM_SITE} est un service d'invitations digitales
				proposé au Cameroun. Cette page dit quelles informations le site reçoit, à quoi elles
				servent et comment les faire effacer.
			</p>
			<p>
				<strong>
					Nous ne vendons aucune donnée, et nous n'affichons ni publicité ni outil de suivi
					publicitaire.
				</strong>
			</p>

			<h2>Les informations que nous recevons</h2>
			<ul>
				<li>
					<strong>Votre compte :</strong> prénom, adresse e-mail et numéro WhatsApp. Votre mot de
					passe n'est jamais gardé en clair.
				</li>
				<li>
					<strong>Vos cartons :</strong> les textes, dates, lieux et photos que vous ajoutez.
				</li>
				<li>
					<strong>Vos invités :</strong> le nom, le numéro de téléphone si vous l'indiquez, le
					nombre de places et la table.
				</li>
				<li>
					<strong>Les réponses des invités :</strong> présence, nombre de personnes, message, et les
					dates d'ouverture du carton, de réponse et d'arrivée.
				</li>
				<li>
					<strong>Vos auxiliaires :</strong> leur nom, leur numéro si vous l'indiquez, et les
					actions faites sur le carton.
				</li>
				<li>
					<strong>Vos demandes de musique ou de vidéo :</strong> l'événement, vos coordonnées, votre
					ville, ce que vous souhaitez, vos messages et vos avis. Les photos, vidéos et musiques
					passent par WhatsApp, pas par le site.
				</li>
				<li>
					<strong>Vos commandes :</strong> forfait, montants, dates et état du paiement. Le site ne
					reçoit ni numéro de carte bancaire, ni code mobile money.
				</li>
				<li>
					<strong>Votre code promo,</strong> si vous en créez un : les paiements faits avec lui et
					les sommes versées. Vous voyez le forfait pris, jamais le nom de qui l'a pris.
				</li>
				<li>
					<strong>Le livre d'or :</strong> le mot et la signature qu'un invité laisse après
					l'événement.
				</li>
				<li>
					<strong>Des données techniques :</strong> l'adresse IP et les journaux de fonctionnement,
					pour protéger le site et corriger les pannes.
				</li>
			</ul>

			<h2>Si vous continuez avec Google</h2>
			<p>
				Google nous transmet votre nom, votre adresse e-mail et l'identifiant de votre compte
				Google. Ils servent uniquement à créer votre compte {env.NOM_SITE} et à vous reconnaître
				quand vous vous connectez.
			</p>
			<p>
				Nous n'avons pas accès à vos e-mails, à vos contacts, à vos photos ou à vos fichiers Google,
				et nous ne gardons aucune clé d'accès à votre compte Google. Ces informations ne servent pas
				à la publicité. Vous pouvez retirer l'accès à tout moment dans les réglages de votre compte
				Google.
			</p>

			<h2>À quoi elles servent</h2>
			<ul>
				<li>créer, afficher et envoyer vos invitations ;</li>
				<li>vous montrer les réponses et contrôler les entrées ;</li>
				<li>suivre vos commandes et vous répondre, notamment sur WhatsApp ;</li>
				<li>protéger les comptes et éviter les abus.</li>
			</ul>

			<h2>Qui peut les voir</h2>
			<ul>
				<li>
					<strong>Vos invités</strong> voient le carton que vous publiez. Toute personne qui a le
					lien peut l'ouvrir : ne le partagez qu'avec les personnes concernées.
				</li>
				<li>
					<strong>Vous et vos auxiliaires</strong> voyez la liste des invités, leurs réponses et les
					mots du livre d'or. Vous pouvez en montrer certains sur le carton : tous ceux qui
					l'ouvrent les lisent alors.
				</li>
				<li>
					<strong>L'administrateur du site</strong> peut consulter les comptes, les cartons et les
					commandes, pour vous aider et faire fonctionner le service. Il peut s'aider d'un assistant
					d'intelligence artificielle, comme Claude (Anthropic) ou Grok (xAI), qui traite alors les
					informations utiles à la demande.
				</li>
			</ul>

			<h2>Les services que nous utilisons</h2>
			<ul>
				<li>
					<strong>Cloudflare</strong> héberge le site et sa base de données, et détache la personne
					du fond de sa photo.
				</li>
				<li>
					<strong>Google</strong> gère la connexion avec Google, si vous la choisissez, et les
					cartes et itinéraires.
				</li>
				<li>
					<strong>WhatsApp</strong> sert à envoyer les invitations et à échanger avec nous.
				</li>
				<li>
					<strong>SasPay</strong> traite les paiements en ligne lorsqu'ils sont proposés. Il reçoit
					alors votre prénom, votre adresse e-mail et le montant.
				</li>
				<li>
					<strong>Resend</strong> envoie les e-mails du site, comme « Mot de passe oublié ».
				</li>
				<li>
					<strong>Votre navigateur</strong> transmet les notifications, seulement si vous les
					activez.
				</li>
			</ul>
			<p>
				Ces services peuvent traiter les données hors du Cameroun, notamment en Europe et aux
				États-Unis, selon leurs propres règles. Nous pouvons aussi communiquer des informations si
				la loi nous y oblige.
			</p>

			<h2>Combien de temps nous les gardons</h2>
			<ul>
				<li>
					<strong>Compte et cartons :</strong> tant que vous ne demandez pas leur suppression.
				</li>
				<li>
					<strong>Carton supprimé par son créateur :</strong> le carton, ses photos, ses invités,
					leurs réponses et le livre d'or sont effacés de la base du site.
				</li>
				<li>
					<strong>Mot du livre d'or :</strong> son auteur peut le retirer pendant les 60 jours où le
					livre est ouvert. Ensuite, il le demande à l'organisateur, ou à nous.
				</li>
				<li>
					<strong>Commandes et paiements :</strong> gardés après la suppression du carton, avec son
					titre, comme trace comptable.
				</li>
			</ul>

			<h2>Cookies</h2>
			<p>
				Le site utilise seulement les cookies nécessaires à son fonctionnement : rester connecté (30
				jours), reconnaître l'appareil d'un auxiliaire (180 jours), se connecter avec Google (15
				minutes), retrouver l'heure où un visiteur a ouvert son invitation (30 jours) et afficher un
				message de confirmation (une minute). Votre navigateur retient aussi le choix du mode clair
				ou sombre et, si vous composez une invitation sans compte, ses textes et ses photos : ils ne
				rejoignent le site qu'une fois votre compte ouvert. La photo choisie y passe seulement pour
				être détachée de son fond, sans y être gardée.
			</p>

			<h2>Vos droits</h2>
			<p>
				Vous pouvez corriger votre prénom et votre numéro dans « Mon compte », et supprimer vos
				cartons vous-même. Pour obtenir une copie de vos données, corriger votre adresse e-mail ou
				faire supprimer votre compte, écrivez à <Contact />.
			</p>
			<p>
				Vous êtes invité et vous voulez faire corriger ou retirer votre nom ? Adressez-vous à la
				personne qui vous a invité, ou écrivez-nous.
			</p>

			<h2>Sécurité</h2>
			<p>
				Les échanges avec le site sont chiffrés et les mots de passe protégés. Aucun système n'est
				infaillible : gardez pour vous votre mot de passe et les liens personnels de vos
				auxiliaires.
			</p>

			<h2>Changements et contact</h2>
			<p>
				Si ces règles changent, la nouvelle version est publiée ici, avec sa date. Pour toute
				question : <Contact />.
			</p>
			<p>
				<a href="/conditions">Lire les conditions d'utilisation</a>
			</p>
		</article>
	</Page>
);

export const PageConditions = () => (
	<Page titre="Conditions d'utilisation">
		<article class="etroit texte-legal">
			<h1>Conditions d'utilisation</h1>
			<p>
				Dernière mise à jour : {MISE_A_JOUR}. En créant un compte ou en utilisant {env.NOM_SITE},
				vous acceptez ces conditions.
			</p>

			<h2>Le service</h2>
			<p>
				{env.NOM_SITE} permet de créer une invitation digitale, de l'envoyer à ses invités et de
				suivre leurs réponses. Une connexion internet est nécessaire. Vous envoyez vous-même les
				invitations, par WhatsApp ou par lien.
			</p>

			<h2>Votre compte</h2>
			<ul>
				<li>Donnez des informations exactes et un numéro WhatsApp où nous pouvons vous joindre.</li>
				<li>Gardez votre mot de passe pour vous. Prévenez-nous si quelqu'un d'autre l'utilise.</li>
				<li>Si vous êtes mineur, utilisez le service avec l'accord d'un parent ou d'un tuteur.</li>
				<li>
					Un auxiliaire peut gérer votre carton avec vous : ne confiez son lien qu'à une personne de
					confiance.
				</li>
			</ul>

			<h2>Prix et paiement</h2>
			<ul>
				<li>
					Vous créez et découvrez votre carton sans payer. Un forfait est nécessaire pour le publier
					et l'envoyer.
				</li>
				<li>
					Les prix sont en francs CFA, sur la page <a href="/tarifs">Tarifs</a>. Le paiement est
					unique, pour un événement, sans abonnement.
				</li>
				<li>
					Si les prix changent, un forfait déjà payé garde son prix et son contenu. Dépasser le
					nombre d'invités prévu demande de payer la différence avec le forfait supérieur.
				</li>
				<li>
					<strong>Codes promo :</strong> un client qui a pris un forfait, ou à qui nous offrons
					l'accès, peut créer un code et le partager. Qui l'utilise avant son premier paiement
					obtient la réduction affichée ; son propriétaire reçoit une part de ce qui est payé,
					affichée sur sa page « Code promo ». On ne peut pas utiliser son propre code. Un paiement
					remboursé n'ouvre droit à aucune part, et un code utilisé de façon trompeuse peut être
					suspendu.
				</li>
				<li>
					La musique et la vidéo personnalisées se commandent à part, sur devis :{" "}
					<a href="#creations">voir les créations exclusives</a>.
				</li>
			</ul>

			<h2 id="creations">Musique, vidéo et Pack Immersion</h2>
			<ul>
				<li>
					Ces créations sont réalisées à la main, à votre demande. Vous pouvez les commander sans
					avoir de carton.
				</li>
				<li>
					Les prix affichés sont des prix de départ. Envoyer une demande ne vous engage à rien :
					vous recevez un devis, que vous acceptez ou refusez.
				</li>
				<li>
					La création commence après votre paiement. Un devis accepté ne change que si vous acceptez
					sa révision.
				</li>
				<li>
					Le devis indique le nombre de corrections comprises. Au-delà, ou pour une demande qui sort
					du projet accepté, nous pouvons proposer un nouveau devis.
				</li>
				<li>
					Les fichiers s'échangent sur WhatsApp : vous y envoyez vos photos et vidéos, et vous y
					recevez l'aperçu, puis la version finale. Le site ne garde aucun de ces fichiers :
					conservez les vôtres.
				</li>
				<li>
					Vous confirmez avoir le droit d'utiliser les photos, vidéos, textes et musiques que vous
					nous confiez.
				</li>
			</ul>

			<h2>Annulation et remboursement</h2>
			<p>
				Supprimer un événement ou diminuer le nombre d'invités ne donne pas lieu à un remboursement,
				et un forfait payé ne se reporte pas sur un autre événement. En cas de paiement en double,
				d'erreur ou de panne de notre part, écrivez-nous : nous examinons chaque demande. Ces règles
				ne retirent aucun droit que la loi vous donne.
			</p>

			<h2>Vos textes, vos photos et vos invités</h2>
			<p>
				Vos contenus restent à vous. Vous nous autorisez seulement à les enregistrer, les adapter et
				les afficher pour faire fonctionner votre carton. Vous confirmez :
			</p>
			<ul>
				<li>
					avoir le droit d'utiliser les photos et les textes, et l'accord des personnes visibles, ou
					de leurs parents pour les enfants ;
				</li>
				<li>
					pouvoir nous confier le nom et le numéro de vos invités pour organiser votre événement.
				</li>
			</ul>

			<h2>Ce qui est interdit</h2>
			<ul>
				<li>créer un faux événement, se faire passer pour quelqu'un ou tromper les invités ;</li>
				<li>publier un contenu illégal, haineux, violent, sexuel ou qui harcèle une personne ;</li>
				<li>envoyer des messages en masse à des personnes sans lien avec l'événement ;</li>
				<li>tenter d'accéder aux données des autres ou de perturber le site.</li>
			</ul>
			<p>
				Nous pouvons retirer un carton ou fermer un compte qui ne respecte pas ces règles. Sauf
				urgence, nous vous prévenons d'abord.
			</p>

			<h2>Fonctionnement et responsabilité</h2>
			<p>
				Nous faisons de notre mieux pour que le site reste disponible, sans pouvoir garantir
				l'absence de panne, y compris chez nos prestataires. Vérifiez votre carton avant de
				l'envoyer et gardez une copie de votre liste d'invités. L'organisation de l'événement et
				l'exactitude des informations du carton restent sous votre responsabilité.
			</p>

			<h2>Vos données</h2>
			<p>
				Elles sont traitées selon nos <a href="/confidentialite">règles de confidentialité</a>.
			</p>

			<h2>Changements, droit applicable et contact</h2>
			<p>
				Ces conditions peuvent évoluer : la version en vigueur est toujours sur cette page, avec sa
				date. Elles suivent le droit camerounais. En cas de désaccord, écrivez-nous d'abord pour
				chercher une solution à l'amiable : <Contact />.
			</p>
		</article>
	</Page>
);

/** Sous les formulaires qui créent un compte. */
export const AccordLegal = () => (
	<small>
		En créant un compte, vous acceptez les <a href="/conditions">conditions d'utilisation</a> et les{" "}
		<a href="/confidentialite">règles de confidentialité</a>.
	</small>
);
