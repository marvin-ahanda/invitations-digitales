/** Une page par type d'événement, pour qui cherche une invitation sur Google ou auprès d'une IA : /invitations/<clé>. */
export interface Fete {
	nom: string;
	/** Type choisi d'avance dans le formulaire (TYPES de src/modele.ts). */
	type: string;
	/** Image de public/exemples. Noms imaginaires. */
	image: string;
	legende: string;
	titre: string;
	resume: string;
	h1: string;
	intro: string;
	/** Titre de la liste des choses à écrire. */
	quoi: string;
	conseils: ReadonlyArray<readonly [titre: string, texte: string]>;
	textes: ReadonlyArray<readonly [ton: string, texte: string]>;
	questions: ReadonlyArray<readonly [question: string, reponse: string]>;
	/** Ni bouton joyeux ni ton de fête. */
	sobre?: boolean;
}

export const FETES: Record<string, Fete> = {
	mariage: {
		nom: "Mariage",
		type: "mariage",
		image: "clarisse-et-boris",
		legende: "Carton d'exemple : Clarisse et Boris",
		titre: "Invitation de mariage digitale au Cameroun",
		resume:
			"Créez votre invitation de mariage digitale avec votre photo de couple, envoyez-la sur WhatsApp et suivez les réponses. Conseils et exemples de textes.",
		h1: "Votre invitation de mariage, digitale et à votre image",
		intro:
			"Votre photo de couple en première page, vos deux prénoms, et tout le programme sur un seul carton : mairie, bénédiction, soirée. Chaque invité reçoit le sien sur WhatsApp et vous dit s'il vient.",
		quoi: "Que mettre sur une invitation de mariage",
		conseils: [
			[
				"Qui invite",
				"Les deux familles, ou les mariés eux-mêmes. Écrivez les noms comme les familles souhaitent les lire, et faites-les relire avant l'envoi.",
			],
			[
				"Chaque étape, avec son heure et son lieu",
				"Mairie, cérémonie religieuse, vin d'honneur, soirée : le programme donne un lieu à chaque étape, et le plan mène à l'adresse principale.",
			],
			[
				"Le nombre de places",
				"Une invitation pour un couple ou une famille compte plusieurs places, à partir du forfait Premium. Chacun confirme ensuite à combien il vient.",
			],
			[
				"Les couleurs du jour",
				"Si vous avez choisi un thème ou un pagne, indiquez les couleurs : elles s'affichent sur le carton.",
			],
		],
		textes: [
			[
				"Au nom des familles",
				"Les familles Ekambi et Fotso ont la joie de vous convier au mariage de leurs enfants, Clarisse et Boris. Votre présence à leurs côtés sera leur plus beau cadeau.",
			],
			[
				"Par les mariés",
				"Nous nous disons oui, et nous voulons vous avoir près de nous ce jour-là. Venez partager la cérémonie, le repas et la piste de danse !",
			],
		],
		questions: [
			[
				"Quand envoyer une invitation de mariage digitale ?",
				"Environ deux mois avant, c'est confortable. Si des proches viennent de l'étranger, prévenez-les plus tôt : vous pouvez envoyer le carton dès que la date et la ville sont sûres, puis compléter le programme. Les liens déjà envoyés montrent la nouvelle version.",
			],
			[
				"Comment gérer la mairie, la cérémonie et la soirée sur un même carton ?",
				"Ajoutez une étape au programme pour chacune, avec son heure et son lieu. Vos invités voient toute la journée dans l'ordre.",
			],
			[
				"Peut-on aussi imprimer des cartons ?",
				"Oui. Rien n'empêche de remettre un carton papier aux aînés et d'envoyer la version digitale aux autres. L'invitation porte aussi un QR code que vous pouvez imprimer.",
			],
		],
	},
	dot: {
		nom: "Dot, mariage coutumier",
		type: "dot",
		image: "fete-dot",
		legende: "Carton d'exemple : Aïcha et Samuel",
		titre: "Invitation de dot et mariage coutumier au Cameroun",
		resume:
			"Créez votre invitation de dot : noms des familles, programme, couleurs du pagne. Envoi sur WhatsApp et réponses en direct. Conseils et exemples de textes.",
		h1: "Une invitation de dot qui honore les deux familles",
		intro:
			"La dot réunit deux familles avant de réunir deux personnes. Votre carton met leurs noms à l'honneur, annonce le lieu et les couleurs, et vous dit combien de personnes accueillir.",
		quoi: "Que mettre sur une invitation de dot",
		conseils: [
			[
				"Les noms des deux familles",
				"Commencez par la famille qui reçoit, puis celle qui vient demander la main, selon l'usage chez vous. Demandez aux aînés l'ordre et les titres à respecter.",
			],
			[
				"Le lieu exact",
				"La cérémonie se tient souvent au domicile familial. Donnez le quartier et un repère connu : le plan s'ouvre dans le téléphone de l'invité.",
			],
			[
				"L'heure d'accueil",
				"Indiquez l'heure à laquelle les invités sont attendus, puis celle du début de la cérémonie, pour que chacun soit installé à temps.",
			],
			[
				"Le pagne ou les couleurs",
				"Si chaque famille porte ses couleurs, écrivez-le clairement sur le carton.",
			],
		],
		textes: [
			[
				"Au nom des familles",
				"Les familles Mballa et Diop vous invitent à la dot de leurs enfants, Aïcha et Samuel. Venez être témoins de l'union de nos deux maisons.",
			],
			[
				"Plus simple",
				"Nos familles se rencontrent, et nous tenons à ce que vous soyez là. Rejoignez-nous pour la cérémonie de notre mariage coutumier.",
			],
		],
		questions: [
			[
				"Quelle différence entre une invitation de dot et une invitation de mariage ?",
				"La dot est la cérémonie coutumière entre les familles : ce sont donc souvent elles qui invitent, et leurs noms passent en premier. L'invitation de mariage annonce plutôt la mairie, la cérémonie religieuse et la soirée.",
			],
			[
				"Peut-on annoncer la dot et le mariage sur le même carton ?",
				"Oui, si ce sont les mêmes invités : ajoutez chaque cérémonie au programme, avec son heure et son lieu. Si la dot reste en petit comité, faites deux cartons, un pour chaque liste d'invités.",
			],
			[
				"Comment inviter les aînés qui n'utilisent pas WhatsApp ?",
				"Un proche peut leur montrer le carton sur son téléphone, et vous notez vous-même leur réponse dans votre liste. Une visite ou un appel reste une belle marque de respect.",
			],
		],
	},
	fiancailles: {
		nom: "Fiançailles",
		type: "autre",
		image: "fete-fiancailles",
		legende: "Carton d'exemple : Naomi et Patrick",
		titre: "Invitation de fiançailles digitale au Cameroun",
		resume:
			"Annoncez vos fiançailles avec une invitation digitale à votre image, envoyée sur WhatsApp. Conseils et exemples de textes pour inviter vos proches.",
		h1: "Annoncez vos fiançailles avec une invitation à votre image",
		intro:
			"C'est la première fois que vous invitez à deux. Un carton léger, votre plus belle photo, et vos proches apprennent la nouvelle en ouvrant l'enveloppe.",
		quoi: "Que mettre sur une invitation de fiançailles",
		conseils: [
			[
				"Vos deux prénoms",
				"Ils suffisent souvent. Ajoutez les noms des parents si la soirée est organisée par les familles.",
			],
			[
				"Le ton de la soirée",
				"Dîner assis, cocktail ou réunion de famille : dites-le, vos invités sauront comment s'habiller et à quoi s'attendre.",
			],
			[
				"La surprise, s'il y en a une",
				"Si l'un de vous deux ne sait rien encore, écrivez dans le mot d'accueil que c'est un secret.",
			],
			[
				"La suite",
				"La date du mariage n'est pas fixée ? Ne l'annoncez pas. Vous enverrez un autre carton le moment venu.",
			],
		],
		textes: [
			[
				"À deux",
				"Nous avons dit oui à l'idée de nous dire oui ! Venez fêter nos fiançailles autour d'un dîner, avant le grand jour.",
			],
			[
				"Au nom des parents",
				"C'est avec bonheur que nous vous convions aux fiançailles de nos enfants, Naomi et Patrick.",
			],
		],
		questions: [
			[
				"Comment créer un carton de fiançailles sur Carton237 ?",
				"Dans le formulaire, choisissez « Autre » comme type d'événement et écrivez « Fiançailles ». Le mot est repris partout sur l'invitation.",
			],
			[
				"Combien de temps avant faut-il inviter ?",
				"Trois à quatre semaines suffisent en général pour une soirée en petit comité.",
			],
			[
				"Pourrons-nous garder le même style pour le mariage ?",
				"Oui. Depuis votre compte, « Réutiliser pour un autre événement » reprend vos couleurs, votre écriture et vos textes pour le nouvel événement.",
			],
		],
	},
	bapteme: {
		nom: "Baptême",
		type: "bapteme",
		image: "fete-bapteme",
		legende: "Carton d'exemple : Nathan",
		titre: "Invitation de baptême digitale au Cameroun",
		resume:
			"Créez l'invitation de baptême de votre enfant avec sa photo : église, heure, réception. Envoi sur WhatsApp et réponses en direct. Exemples de textes.",
		h1: "Une invitation de baptême douce comme ce jour-là",
		intro:
			"Le prénom de votre enfant en grand, sa photo, l'église et la réception. Parrain, marraine et famille reçoivent leur carton sur WhatsApp et confirment en un geste.",
		quoi: "Que mettre sur une invitation de baptême",
		conseils: [
			[
				"Le prénom de l'enfant",
				"C'est lui qu'on fête : il s'affiche en grand sur la première page.",
			],
			[
				"L'église et l'heure de la célébration",
				"Donnez le nom complet de la paroisse et le quartier. Demandez aux invités d'arriver un peu avant l'heure.",
			],
			[
				"Le parrain et la marraine",
				"Les nommer dans le mot d'accueil est une jolie façon de les remercier.",
			],
			[
				"La réception",
				"Si le repas a lieu ailleurs, ajoutez-le au programme avec son propre lieu.",
			],
		],
		textes: [
			[
				"Par les parents",
				"Nous serions heureux de vous compter parmi nous pour le baptême de notre fils Nathan. La célébration sera suivie d'un repas en famille.",
			],
			[
				"Avec les mots de l'enfant",
				"Je m'appelle Nathan, je suis encore petit, mais ce jour-là sera grand. Venez entourer mes parents, mon parrain et ma marraine !",
			],
		],
		questions: [
			[
				"Peut-on inviter certaines personnes seulement à la réception ?",
				"Le programme est le même pour tous les invités d'un carton. Pour deux listes différentes, précisez-le dans le message WhatsApp de chacun, que vous pouvez modifier.",
			],
			[
				"Le carton convient-il aussi pour une première communion ?",
				"Oui. Choisissez « Autre » et écrivez « Première communion » : l'invitation reprend ce nom partout.",
			],
			[
				"Et si l'heure de la messe change ?",
				"Modifiez-la dans votre carton. Les liens déjà envoyés montrent aussitôt la nouvelle heure ; un petit message aux invités reste utile.",
			],
		],
	},
	naissance: {
		nom: "Naissance",
		type: "naissance",
		image: "fete-naissance",
		legende: "Carton d'exemple : Noah",
		titre: "Faire-part de naissance et invitation digitale au Cameroun",
		resume:
			"Annoncez l'arrivée de bébé et invitez vos proches à le rencontrer, avec un carton digital envoyé sur WhatsApp. Conseils et exemples de textes.",
		h1: "Bébé est là : présentez-le à ceux que vous aimez",
		intro:
			"Une photo, un prénom, une date. Votre carton annonce la naissance et invite vos proches à venir voir bébé, sans avoir à écrire à chacun entre deux tétées.",
		quoi: "Que mettre sur un carton de naissance",
		conseils: [
			[
				"Le prénom et la date de naissance",
				"La date de naissance va dans le mot d'accueil : celle du carton est le jour où vous recevez.",
			],
			[
				"Un horaire de visite clair",
				"Donnez une heure de début et de fin dans le programme : la maman et le bébé pourront se reposer.",
			],
			["Les prénoms des frères et sœurs", "Ils sont fiers d'annoncer la nouvelle eux aussi."],
			[
				"Le quartier seulement",
				"Le carton peut circuler. Si l'adresse est celle de la maison, vous pouvez n'écrire que le quartier et guider vos invités par téléphone.",
			],
		],
		textes: [
			[
				"Par les parents",
				"Maéva est arrivée, et notre maison n'a jamais été aussi pleine de joie. Venez fêter avec nous l'arrivée de notre fille.",
			],
			[
				"Par la grande sœur",
				"Ça y est, je suis grande sœur ! Venez voir ma petite Maéva. Promis, je vous laisserai la regarder.",
			],
		],
		questions: [
			[
				"Peut-on créer le carton avant la naissance ?",
				"Oui. Préparez-le tranquillement, puis ajoutez le prénom, la date et la photo le moment venu, avant de l'envoyer.",
			],
			[
				"Le carton convient-il pour une baby shower ?",
				"Oui. Choisissez « Autre » et écrivez « Baby shower », puis changez les couleurs selon votre thème.",
			],
			[
				"Qui peut voir la photo de mon bébé ?",
				"Les personnes qui ont le lien. L'invitation demande aux moteurs de recherche de ne pas l'afficher dans leurs résultats.",
			],
		],
	},
	anniversaire: {
		nom: "Anniversaire",
		type: "anniversaire",
		image: "ornella",
		legende: "Carton d'exemple : les 30 ans d'Ornella",
		titre: "Invitation d'anniversaire digitale au Cameroun",
		resume:
			"Invitation d'anniversaire digitale pour enfant ou adulte, avec votre photo et votre âge en grand. Envoi sur WhatsApp. Idées et exemples de textes.",
		h1: "Une invitation d'anniversaire qui met déjà dans l'ambiance",
		intro:
			"Premier anniversaire, seize ans, trente ans ou jubilé : votre photo et votre prénom prennent toute la place, et vos invités défont un ruban ou écartent des ballons pour découvrir le carton.",
		quoi: "Que mettre sur une invitation d'anniversaire",
		conseils: [
			[
				"L'âge, ou pas",
				"Il peut s'afficher en grand sur la première page. Si vous préférez le garder pour vous, laissez la case vide.",
			],
			["L'heure du gâteau", "Mettez-la au programme : les retardataires feront un effort."],
			[
				"Le thème et les couleurs",
				"Tout le monde en blanc, soirée afro, années 80 : annoncez-le tôt, vos invités ont besoin de temps pour se préparer.",
			],
			["Pour un enfant, l'heure de fin", "Les parents sauront à quelle heure revenir le chercher."],
		],
		textes: [
			[
				"Pour un adulte",
				"Trente ans, et toujours la première sur la piste ! J'ai réservé la salle et le DJ. Il ne manque plus que toi.",
			],
			[
				"Pour un enfant",
				"Il y a un an, il tenait dans nos deux mains. Aujourd'hui il rit et il court presque. Venez souffler sa première bougie avec nous !",
			],
		],
		questions: [
			[
				"Comment organiser un anniversaire surprise ?",
				"Écrivez « Chut, c'est une surprise » dans le mot d'accueil et donnez une heure d'arrivée avant celle de la personne fêtée. Vous seul, et vos auxiliaires, voyez les réponses.",
			],
			[
				"Puis-je utiliser une photo prise avec mon téléphone ?",
				"Oui. Choisissez une photo nette, avec le visage bien éclairé : le site détache la personne du fond et accorde les couleurs.",
			],
			[
				"Combien de temps avant faut-il envoyer l'invitation ?",
				"Deux à trois semaines pour une fête simple, un à deux mois pour une grande soirée ou un jubilé.",
			],
		],
	},
	diplome: {
		nom: "Remise de diplôme",
		type: "diplome",
		image: "fete-diplome",
		legende: "Carton d'exemple : Cédric",
		titre: "Invitation de remise de diplôme et soutenance au Cameroun",
		resume:
			"Invitez vos proches à votre remise de diplôme ou à votre soutenance avec un carton digital envoyé sur WhatsApp. Conseils et exemples de textes.",
		h1: "Votre diplôme mérite une belle invitation",
		intro:
			"Des années de travail, et un jour pour les fêter. Votre photo en toge ou en tenue de ville, le nom de votre diplôme, et vos proches qui confirment leur venue.",
		quoi: "Que mettre sur une invitation de remise de diplôme",
		conseils: [
			[
				"Le diplôme et l'établissement",
				"Écrivez-les en toutes lettres : la famille éloignée ne connaît pas toujours les sigles.",
			],
			[
				"Le nombre de places",
				"Beaucoup d'établissements limitent les accompagnateurs. Dites-le dans le mot d'accueil. À partir du forfait Premium, vous fixez les places de chaque invité.",
			],
			[
				"La cérémonie, puis la fête",
				"Ce sont souvent deux lieux : le programme les montre l'un après l'autre.",
			],
			[
				"Un remerciement",
				"Le mot d'accueil est l'endroit parfait pour remercier ceux qui vous ont soutenu.",
			],
		],
		textes: [
			[
				"À la famille",
				"Ce diplôme porte mon nom, mais il est aussi le vôtre. Venez célébrer avec moi la fin d'un long chemin et le début d'un autre.",
			],
			[
				"Pour une soutenance",
				"J'ai l'honneur de vous convier à la soutenance de mon mémoire. Un cocktail suivra la délibération du jury.",
			],
		],
		questions: [
			[
				"Le carton convient-il pour une soutenance ?",
				"Oui. Choisissez « Remise de diplôme », ou « Autre » en écrivant « Soutenance », puis mettez le sujet dans le mot d'accueil.",
			],
			[
				"Une école peut-elle inviter pour toute une promotion ?",
				"Oui, avec un seul carton et sa liste d'invités. Le forfait se choisit selon leur nombre.",
			],
			[
				"Comment savoir combien de chaises prévoir ?",
				"Chaque invité indique s'il vient. Le total s'affiche sur la page de votre carton.",
			],
		],
	},
	soiree: {
		nom: "Soirée, gala",
		type: "soiree",
		image: "fete-soiree",
		legende: "Carton d'exemple : Nuit blanche",
		titre: "Invitation de soirée et de gala digitale au Cameroun",
		resume:
			"Invitation digitale pour soirée, gala ou fête privée : carton élégant sur WhatsApp, réponses en direct et QR code pour l'entrée. Conseils et textes.",
		h1: "Une invitation de gala, du téléphone à l'entrée",
		intro:
			"Le rideau s'ouvre, le nom de votre soirée apparaît. Vos invités confirment, et le jour venu vous savez qui est attendu à la porte.",
		quoi: "Que mettre sur une invitation de soirée ou de gala",
		conseils: [
			[
				"Le nom de la soirée",
				"Court et facile à retenir : c'est lui qui s'affiche en grand et que l'on répète autour de soi.",
			],
			[
				"La tenue attendue",
				"Tenue de soirée, tout en blanc, chic africain : une ligne suffit pour éviter les hésitations.",
			],
			["L'heure des portes", "Annoncez l'ouverture des portes et l'heure du premier temps fort."],
			[
				"La date limite de réponse",
				"Vous aurez le temps de confirmer le traiteur et de composer les tables.",
			],
		],
		textes: [
			[
				"Gala",
				"Une nuit, une seule, pour célébrer ensemble. Nous avons l'honneur de vous convier à notre soirée de gala. Tenue de soirée exigée.",
			],
			[
				"Soirée privée",
				"Portes à 20 heures, première danse à 21 heures. Tout en blanc, et de bonne humeur. Votre nom est sur la liste.",
			],
		],
		questions: [
			[
				"Comment contrôler les entrées ?",
				"Le forfait Prestige donne à chaque invité son QR code personnel. À la porte, un téléphone suffit pour le scanner et voir le nom, la table et les places.",
			],
			[
				"Peut-on vendre des billets avec ce carton ?",
				"Non. Carton237 sert à inviter des personnes et à suivre leurs réponses, il ne vend pas de billets.",
			],
			[
				"Peut-on composer les tables ?",
				"Oui, à partir du forfait Premium : vous placez vos invités du doigt sur le plan de table.",
			],
		],
	},
	conference: {
		nom: "Conférence, événement professionnel",
		type: "professionnel",
		image: "fete-conference",
		legende: "Carton d'exemple : Rencontres du numérique",
		titre: "Invitation professionnelle digitale : conférence, inauguration",
		resume:
			"Invitation digitale pour conférence, inauguration, séminaire ou lancement au Cameroun : programme clair, envoi sur WhatsApp et liste des présents.",
		h1: "Des invitations professionnelles, sans courir après les réponses",
		intro:
			"Conférence, inauguration, séminaire ou lancement de produit : un carton sobre, un programme lisible sur téléphone, et la liste des présents qui se remplit toute seule.",
		quoi: "Que mettre sur une invitation professionnelle",
		conseils: [
			[
				"L'organisateur",
				"Le nom de l'entreprise ou de l'association doit se lire dès la première page.",
			],
			[
				"Le sujet en une phrase",
				"Dites ce que l'invité y gagne : apprendre, rencontrer, découvrir en avant-première.",
			],
			[
				"Le programme, heure par heure",
				"Accueil, interventions, pause, cocktail. Vos invités bloquent ainsi le bon créneau.",
			],
			[
				"L'accès",
				"Le plan s'ouvre dans le téléphone. Précisez l'étage, le parking ou l'entrée à prendre.",
			],
		],
		textes: [
			[
				"Conférence",
				"Nous avons le plaisir de vous convier à notre conférence. Trois interventions, une heure d'échanges, puis un cocktail pour prolonger la discussion.",
			],
			[
				"Inauguration",
				"Nos nouveaux locaux ouvrent leurs portes, et nous serions honorés de vous y accueillir. Coupure du ruban à 11 heures.",
			],
		],
		questions: [
			[
				"Peut-on importer une liste d'invités depuis Excel ?",
				"Oui, à partir du forfait Premium. La liste s'exporte aussi, pour l'accueil ou pour votre compte rendu.",
			],
			[
				"Plusieurs collègues peuvent-ils gérer les réponses ?",
				"Oui. Ajoutez-les comme auxiliaires : chacun reçoit son lien et travaille sur le même carton, sans créer de compte.",
			],
			[
				"Et au-delà de cent invités ?",
				"Le forfait Prestige ne limite pas le nombre d'invités, et comprend le contrôle des entrées par QR code et le livre d'or, où vos invités donnent leurs impressions après l'événement.",
			],
		],
	},
	hommage: {
		nom: "Hommage, obsèques",
		type: "hommage",
		image: "fete-hommage",
		legende: "Carton d'exemple : Papa Emmanuel",
		titre: "Faire-part d'obsèques et hommage digital au Cameroun",
		resume:
			"Faire-part d'obsèques digital, sobre et digne : programme de la veillée à l'inhumation, envoyé sur WhatsApp à la famille au pays et à l'étranger.",
		h1: "Annoncer un hommage avec dignité",
		intro:
			"Dans ces moments, prévenir tout le monde est une charge de plus. Un seul carton, sobre, réunit la photo du défunt, le programme et les lieux. La famille au pays et à l'étranger le reçoit en même temps.",
		quoi: "Que mettre sur un faire-part d'obsèques",
		conseils: [
			[
				"Le nom complet du défunt",
				"Avec le nom par lequel on l'appelait, s'il était plus connu ainsi. Les dates peuvent figurer dans le mot d'accueil.",
			],
			["Les familles qui annoncent", "Faites relire l'ordre des noms par un aîné avant l'envoi."],
			[
				"Le programme, lieu par lieu",
				"Levée de corps, veillée, office, inhumation : chaque étape a son heure et son lieu, y compris au village.",
			],
			[
				"Un contact pour la famille",
				"Indiquez dans le mot d'accueil le prénom et le numéro de la personne à appeler, avec son accord.",
			],
		],
		textes: [
			[
				"Au nom de la famille",
				"La famille Tchoumi, profondément touchée par vos marques de sympathie, vous invite à vous joindre à elle pour rendre un dernier hommage à Papa Emmanuel.",
			],
			[
				"Messe de souvenir",
				"Un an déjà. Nous nous réunirons pour prier et nous souvenir de lui. Votre présence nous sera d'un grand réconfort.",
			],
		],
		questions: [
			[
				"Le carton reste-t-il sobre ?",
				"Oui. Pour un hommage, il n'y a ni confettis ni compte à rebours, et les couleurs proposées sont discrètes.",
			],
			[
				"Peut-on changer le programme après l'envoi ?",
				"Oui, à tout moment. Les liens déjà envoyés montrent aussitôt le nouveau programme.",
			],
			[
				"Quelqu'un peut-il s'en occuper à notre place ?",
				"Oui. Ajoutez un proche comme auxiliaire : il reçoit un lien personnel et gère le carton avec vous, ou à votre place.",
			],
		],
		sobre: true,
	},
};
export const lireFete = (cle: string): Fete | undefined =>
	Object.hasOwn(FETES, cle) ? FETES[cle] : undefined;
