# Invitations digitales

L'organisateur compose un carton, importe ses invités, envoie à chacun son lien personnel par WhatsApp, suit les réponses et valide les entrées avec un QR code.

Il part d'un des onze cartons complets de l'accueil et n'a que ses informations à écrire. Le forfait suit le nombre d'invités : gratuit jusqu'à 25, puis payé une seule fois par événement. Les forfaits payants comprennent la photo du client, montée à la main.

Il peut confier son carton à des auxiliaires : chacun reçoit un lien personnel et gère le carton comme lui, sans compte ni mot de passe.

Le client dépose lui-même jusqu'à quatre photos dans la galerie de son carton, dès le forfait Essentiel. Les photos à monter sur le carton s'envoient sur WhatsApp, avec un message déjà écrit qui désigne son événement.

Le propriétaire du site travaille dans un Studio : il importe ses montages, prépare une version, la fait valider par le client, puis la publie. Il peut aussi piloter l'administration avec Claude ou Grok.

- [Studio de production et galerie photos](docs/studio-et-galerie.md)
- [Piloter le site avec Claude ou Grok](docs/assistants-ia.md)
- [Compte rendu de l'évolution de décembre 2026](docs/evolution-decembre-2026.md)

L'application est écrite en TypeScript avec [Hono](https://hono.dev). Elle tourne sur Cloudflare Workers, avec une base Cloudflare D1. Les pages sont rendues par le serveur, avec très peu de JavaScript dans le navigateur.

## Travailler en local

Il faut Node 22.19, 24.11 ou 26 (ou une version plus récente de l'une de ces lignées).

```bash
npm install
```

```bash
npm run dev
```

La base locale est créée au premier lancement et le site s'ouvre sur <http://localhost:5173>. En local, le lien de « Mot de passe oublié » s'affiche dans le terminal.

| Commande         | Rôle                                                              |
| ---------------- | ----------------------------------------------------------------- |
| `npm run check`  | Contrôle les types, le style et la mise en forme                  |
| `npm test`       | Lance les tests dans le moteur de Cloudflare, avec une vraie base |
| `npm run format` | Remet le code en forme                                            |
| `npm run build`  | Construit la version de production                                |

## Mettre en ligne

1. Se connecter à Cloudflare :

   ```bash
   npx cf auth login
   ```

2. Créer la base en Europe de l'Ouest, l'emplacement proposé le plus proche de l'Afrique centrale, et relever son identifiant (`uuid`) :

   ```bash
   npx cf d1 create --name invitations-digitales --primary-location-hint weur
   ```

3. Créer les tables, en remplaçant `UUID` par cet identifiant :

   ```bash
   npx cf d1 migrations apply UUID
   ```

4. Indiquer le numéro WhatsApp qui reçoit les fichiers des clients, au format international et sans le `+`. Le fichier `.env.secrets` reste sur votre ordinateur : git l'ignore.

   ```bash
   echo "WHATSAPP=237600000000" > .env.secrets
   ```

5. Déployer. La base est retrouvée par son nom :

   ```bash
   npm run deploy -- --secrets-file .env.secrets
   ```

Juste après le tout premier déploiement, certaines visites peuvent afficher « error code: 1042 » pendant une à deux minutes, le temps que le site se propage chez Cloudflare.

Ensuite, `npm run deploy` suffit : Cloudflare garde le numéro. Pour en changer, refaites les étapes 4 et 5. Si un fichier a été ajouté dans `migrations/`, refaites l'étape 3 avant de déployer.

### Si l'envoi des fichiers est refusé

`cf deploy` envoie les images, styles et polices avec une clé temporaire. Certains réseaux d'entreprise la remplacent, et l'envoi échoue avec une erreur 401 sur `assets/upload`. Le site peut alors contenir lui-même ses fichiers, à partir du dernier commit :

```bash
node outils/embarquer.cjs
```

```bash
cd dist/embarque && npx cf deploy
```

Le site est identique, mais chaque fichier compte dans les 100 000 requêtes par jour : environ 14 requêtes par invité, donc 7 000 invités par jour. Un `npm run deploy` ordinaire suffit pour revenir aux fichiers gratuits.

### Tenir dans l'offre gratuite

L'application est conçue pour l'offre gratuite de Cloudflare. Ses limites :

| Limite                          | Ce que cela permet                                                                                               |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| 100 000 requêtes par jour       | Environ 20 000 invités par jour, à 5 requêtes chacun (images et styles à part)                                   |
| 10 ms de calcul par requête     | Voir les mesures ci-dessous                                                                                      |
| 100 000 lignes écrites par jour | Largement plus que les réponses de 20 000 invités                                                                |
| 500 Mo par base                 | Environ 3 700 événements sans photo, à 135 Ko l'image montrée par WhatsApp ; quelques centaines avec cinq photos |

Au-delà d'une limite quotidienne, le site affiche une erreur jusqu'à minuit (heure UTC). Rien n'est facturé et aucune donnée n'est perdue.

Mesuré sur Cloudflare, une page demande en général de 1 à 5 ms de calcul. Les dépassements sont rares, et Cloudflare les tolère : une liste de 2 000 invités monte parfois à 14 ms, l'export de 2 000 invités demande de 11 à 20 ms et l'import de 1 770 invités 28 ms. Pour rester sous la limite :

- le mot de passe est transformé en clé par le navigateur (`public/js/compte.js`), un calcul trop long pour le serveur ;
- la base cherche, trie et découpe la liste des invités, et l'événement arrive dans le même aller-retour ;
- le QR code a un masque fixe (`src/vues/carton.tsx`) : comparer les huit possibles coûtait plus que toute la page ;
- `src/index.tsx` affiche les écrans courants au démarrage, pour préparer les dates et l'affichage avant la première visite.

### E-mails de « Mot de passe oublié »

Tant qu'ils ne sont pas réglés, la page indique que l'envoi n'est pas activé. Pour les activer :

- vérifier un domaine chez [Resend](https://resend.com) et y créer une clé ;
- indiquer l'expéditeur dans `EXPEDITEUR` (`cloudflare.config.ts`), par exemple `Carton <bonjour@exemple.fr>`, puis redéployer ;
- dans le tableau de bord Cloudflare, ouvrir l'application, puis **Settings > Variables and Secrets > Add**, et ajouter la clé avec le type **Secret** et le nom `RESEND_CLE`. Elle est conservée d'un déploiement à l'autre.

## Régler et administrer

- **Nom du site :** `NOM_SITE` dans `cloudflare.config.ts`.
- **Forfaits, prix et contenu :** dans **Administration > Tarifs**. Les commandes déjà payées gardent leur prix et leur contenu.
- **Part de l'acompte et moyen de paiement hors ligne :** dans **Administration > Réglages**.
- **Nombre d'événements à venir sans forfait payé :** `FORMULES` dans `src/modele.ts`.

### Écran d'administration

À l'adresse `/admin`, le propriétaire du site voit les événements et les comptes de tous ses clients. Il y retrouve un événement par sa référence, ou en collant le message WhatsApp du client, et lit tout ce que le client a saisi, même sur un brouillon. C'est aussi là qu'il passe un compte en Pro ou en Découverte. Les invités n'y sont nommés que dans les exports et pour les assistants.

**La photo d'un client**, étape par étape :

1. Le client dont le forfait comprend la photo touche « Envoyer ma photo sur WhatsApp ». Sa commande apparaît dans **Administration > Studio**, et WhatsApp s'ouvre avec son numéro de commande.
2. Ouvrez sa commande dans le Studio. Importez une couverture entière faite ailleurs, ou posez la photo détourée (PNG transparent) dans le modèle.
3. Regardez l'aperçu, puis envoyez-le au client. Il accepte, ou demande une correction dans la limite de son forfait.
4. Publiez la version acceptée. Le carton est à jour pour tous les invités.

Le détail est dans [docs/studio-et-galerie.md](docs/studio-et-galerie.md).

Au départ, personne n'a accès à cet écran, et aucune page ne donne ce droit : l'adresse e-mail n'est pas vérifiée à l'inscription, elle ne prouve donc pas qui a créé un compte. Créez votre compte sur le site, assurez-vous de pouvoir vous y connecter, puis posez le droit dans la base, en remplaçant `UUID` et l'adresse :

```bash
npx cf d1 raw UUID --sql "UPDATE utilisateurs SET admin = 1 WHERE email = 'vous@exemple.fr'"
```

Le lien « Administration » apparaît alors en haut du site. Avec `admin = 0`, la même commande retire le droit.

Un compte passé en Pro le reste jusqu'à ce que vous le changiez : le forfait le plus complet est offert à ses nouveaux événements.

## Forfaits et paiement

Une commande par événement, créée avec lui (`migrations/0008_forfaits.sql`) :

| Table          | Contenu                                                                             |
| -------------- | ----------------------------------------------------------------------------------- |
| `forfaits`     | La grille : bornes, prix, contenu, actif ou non                                     |
| `commandes`    | Nombre d'invités, copie du forfait acheté, état du paiement et, à part, du montage  |
| `transactions` | Chaque acompte, solde ou complément, en XAF                                         |
| `historique`   | Paiements, changements de nombre ou de forfait, étapes du montage et notes internes |

- **Calcul :** `forfaitPour` (`src/forfaits.ts`) prend le forfait actif dont les bornes contiennent le nombre d'invités. Sans forfait pour ce nombre, c'est un devis. Le serveur recalcule tout montant ; celui du navigateur sert seulement à vérifier que le client a vu le bon.
- **Droits :** `reserve(c, e, droit)` ferme une page au forfait qui ne la comprend pas. Le nombre de personnes est contrôlé dans la requête d'ajout elle-même.
- **Complément :** prix du nouveau forfait moins ce qui est déjà versé. Rien n'est remboursé d'office quand le nombre baisse.
- **Acompte :** il ouvre le forfait. Le filigrane part avec le solde.

### Paiement en ligne SasPay

Sans clé, le client règle avec vous sur WhatsApp, et vous touchez « Paiement reçu » dans **Administration > Commandes**. Pour encaisser en ligne :

1. dans le [tableau de bord SasPay](https://app.saspay.me), créer une clé API réelle (`sk_live_`), de portée **PAYIN** : elle encaisse, sans pouvoir envoyer d'argent. Une clé `sk_test_` est refusée par le site, car SasPay débite aussi de l'argent réel avec elle ;
2. au même endroit, **Développeur > Webhooks**, créer un point de réception vers `https://VOTRE-SITE/paiements/saspay`, que **Administration > Réglages** permet de copier, abonné à `transaction.success`, `transaction.failed` et `transaction.cancelled` ;
3. dans Cloudflare, **Settings > Variables and Secrets > Add**, ajouter deux variables de type **Secret** : `SASPAY_SECRET_KEY`, la clé, et `SASPAY_WEBHOOK_SECRET`, le secret de signature du point de réception. SasPay ne montre chacun qu'une seule fois.

Une commande n'est payée qu'après vérification auprès de l'API de SasPay : ni le retour du navigateur, ni le contenu de la notification ne suffisent. Un remboursement se fait chez SasPay, puis se note sur la commande.

## Auxiliaires

Sur la page de son carton, le créateur touche « Ajouter un auxiliaire », écrit un nom et envoie le lien obtenu par WhatsApp. L'auxiliaire touche « Ouvrir le carton » et gère tout : le carton, les invités, les envois, les réponses et l'entrée.

- **Le lien vaut un mot de passe.** Il n'ouvre que ce carton, sur cinq appareils au plus et pour six mois sur chacun ; il peut ensuite être rouvert. Le créateur le change ou retire l'accès quand il veut, et l'effet est immédiat.
- **Sa première page ne donne aucun accès :** c'est son bouton qui ouvre le carton. Les robots qui préparent l'aperçu d'un lien dans WhatsApp n'entrent donc pas.
- **Le créateur garde deux choses :** le choix de ses auxiliaires et la duplication, qui crée un événement dans son compte. Un événement supprimé par un auxiliaire n'est pas effacé : son créateur le restaure ou le supprime pour de bon.
- **« Qui a fait quoi »** compte les actions de chacun, jour par jour, dès le premier auxiliaire.
- **À plusieurs en même temps :** si quelqu'un d'autre a enregistré le carton entre-temps, le formulaire prévient avant d'écraser son travail. La réponse qu'un invité donne pendant qu'on corrige sa fiche est conservée.
- **Les limites** sont celles du forfait de l'événement. Dix auxiliaires au plus par carton (`MAX_AUXILIAIRES`, dans `src/auxiliaires.tsx`).

Toute page de gestion lit l'événement par `lireGere` ou `monCarton` (`src/acces.ts`), qui vérifient les droits. Une nouvelle page doit faire de même, et une nouvelle action se noter avec `noter`.

## Notifications, contacts, plan de table, style et doublons

Le guide est dans [docs/outils-organisateur.md](docs/outils-organisateur.md).

## Organisation du code

| Fichier                          | Contenu                                                      |
| -------------------------------- | ------------------------------------------------------------ |
| `src/index.tsx`                  | Point d'entrée, en-têtes de sécurité, pages d'erreur         |
| `src/comptes.tsx`                | Inscription, connexion, mot de passe oublié                  |
| `src/evenements.tsx`             | Espace de l'organisateur : cartons, invités, envois, entrée  |
| `src/acces.ts`                   | Qui gère un carton, et le suivi de ce que chacun a fait      |
| `src/auxiliaires.tsx`            | Les auxiliaires d'un carton et leur lien personnel           |
| `src/public.tsx`                 | Pages vues par les invités : carton, réponse, agenda         |
| `src/admin.tsx`                  | Administration : événements, comptes et réglages             |
| `src/studio.tsx`                 | Studio : productions, montages et envoi au client            |
| `src/versions.ts`                | Versions d'un carton : brouillon, validation, publication    |
| `src/validation.tsx`             | Réponse du client à une version                              |
| `src/galerie.tsx`                | Galerie photos du client                                     |
| `src/bibliotheque.tsx`           | Fichiers du propriétaire du site                             |
| `src/images.ts`                  | Reconnaît une image à son contenu                            |
| `src/alertes.tsx`, `src/push.ts` | Notifications à chaque réponse                               |
| `src/tables.tsx`                 | Plan de table                                                |
| `src/style.ts`                   | Style d'un carton : tous les choix possibles                 |
| `src/personnaliser.tsx`          | Page « Personnaliser » et son aperçu                         |
| `src/doublons.ts`                | Refuse un second carton pour un même événement               |
| `src/invites.ts`                 | Ajout, doublons, réponses et export des invités              |
| `src/oauth.tsx`                  | Connexion des assistants                                     |
| `src/mcp/`                       | Serveur MCP et ses outils                                    |
| `src/assistants.tsx`             | Administration : assistants, accords et journal              |
| `src/forfait.tsx`                | Forfait et paiement, côté client                             |
| `src/forfaits.ts`                | Grille, droits et calcul du forfait                          |
| `src/commandes.ts`               | Commandes, transactions, remboursements et historique        |
| `src/saspay.ts`                  | Paiement en ligne et notifications SasPay                    |
| `src/admin-commandes.tsx`        | Administration : commandes et tarifs                         |
| `src/modele.ts`                  | Règles métier : formules, dates, fuseaux, numéros WhatsApp   |
| `src/saisie.ts`                  | Lecture et contrôle des formulaires et des listes importées  |
| `src/themes.ts`                  | Les 11 affiches et les 10 décors libres, avec leurs couleurs |
| `src/affiches/`                  | Le dessin des 11 affiches, qui sont des cartons complets     |
| `src/exemples.ts`                | Les 11 modèles de l'accueil, à recréer                       |
| `src/ouvertures/`                | Les 11 ouvertures : ce que l'invité touche                   |
| `src/vues/`                      | Écrans                                                       |
| `public/`                        | Styles, polices, décors et scripts du navigateur             |
| `migrations/`                    | Structure de la base                                         |

## Ouvertures

Chaque ouverture a deux fichiers dans `src/ouvertures/` : son dessin (`porte.tsx`) et son style, animations comprises (`porte.css`). Elles prennent leurs couleurs dans le décor du carton, et une page d'invité ne reçoit que le style de la sienne.

Pour en ajouter une, créez ces deux fichiers et inscrivez-la dans `OUVERTURES` (`src/ouvertures/index.tsx`) : elle apparaît d'elle-même dans le formulaire. Pour la montrer sur l'accueil, donnez-la à un modèle de `src/exemples.ts`. Le dessin suit quelques règles :

- tout se mesure en `em` : 1 `em` vaut un dixième de la largeur du carton, sur un téléphone comme dans une vignette ;
- `.depart` marque la place du carton dans l'objet, et `.sortie` reçoit sa copie. Celle-ci part de `translate(var(--dx), var(--dy)) scale(var(--k))` et finit sans transformation, à la place exacte du vrai carton ;
- sans `.sortie`, le carton est derrière la scène dès le départ, comme pour la porte et le rideau. Il reçoit la classe `arrive-` suivie du nom de l'ouverture ;
- la scène reçoit la classe `ouverte` au toucher, et disparaît quand toutes ses animations sont finies.

## Charte graphique

Tout le site partage le même habit sombre et menthe. `public/charte.css` contient ce qui est commun : couleurs, polices, en-tête, menu et cartons qui défilent. `public/accueil.css` habille la page d'accueil, `public/app.css` l'espace du client et l'administration.

- **Polices :** les titres sont en Afacad Flux, les chiffres en Lexend et les textes en Figtree. Pour changer celle des titres, remplacez les deux premiers `@font-face` de `public/charte.css` ; `size-adjust` y règle la hauteur des lettres sans toucher aux tailles.
- **Mode clair ou sombre :** les couleurs sont des variables, définies deux fois : dans `:root` pour le mode sombre, dans `:root.mode-clair` pour le clair. Le bouton soleil ou lune de l'en-tête (`public/js/mode.js`) pose la classe `mode-clair` et retient le choix dans le navigateur. Sans choix, le site est sombre.
- **Page des invités :** elle ne suit pas cette charte, mais les couleurs du décor choisi (`public/carton.css`).

## Page d'accueil

- **Modèles à recréer :** ils sont dans `src/exemples.ts`. « Recréer » ouvre le formulaire avec l'affiche, l'ouverture, la phrase, le thème et le programme du modèle ; le client n'a plus qu'à écrire ses noms, sa date et son lieu. Un visiteur sans compte en crée un d'abord, puis retrouve son modèle.
- **Exemple de vidéo :** c'est une animation dessinée par le navigateur (`src/vues/film.tsx`, `public/js/film.js`). Pour montrer un vrai film, remplacez `.scene` par une balise `<video>`.
- **Témoignages :** ce sont des textes d'exemple, signalés comme tels sur la page. Remplacez-les dans `TEMOIGNAGES` (`src/vues/accueil.tsx`) par de vrais avis, avec l'accord de leurs auteurs, puis retirez la mention « Exemple ».

## Affiches

Une affiche est un carton complet : titre, noms, date, lieu, programme, thème et marque du site. C'est un dessin SVG de 1080 × 1920, fait par le serveur avec les textes du client. Chacune a son fichier dans `src/affiches/`, et `src/affiches/pieces.tsx` contient ce qu'elles partagent.

- **Images :** `public/affiches/` contient les fonds, sans aucun texte. Les gros titres, comme « Save the date », sont des tracés.
- **Textes :** `src/affiches/texte.ts` mesure chaque ligne, puis la réduit ou la coupe pour qu'elle tienne. Les largeurs des lettres sont dans `src/affiches/chasses.ts`.
- **Photo :** une silhouette tient la place de la personne tant que la photo du client n'est pas posée. Sa place est `personne`, dans `AFFICHES` (`src/themes.ts`).
- **Exemples :** les noms, dates et lieux montrés sur l'accueil sont imaginaires. Ils sont dans `src/exemples.ts`, et les photos des exemples dans `outils/affiches/cartons`.

Après une modification d'affiche ou d'exemple, refaites les images de l'accueil. Il faut Node 22.18 ou plus, Playwright avec Chromium, et Python avec Pillow 11.3 ou plus :

```bash
node outils/modeles.mjs
```

```bash
node outils/bandes.mjs
```

## Carrousel et autres images

Le carrousel en haut de l'accueil montre deux lignes, une par thème : mariages et anniversaires. La troisième, « autres », ne sert plus qu'aux petites vignettes des boutons. Elles mêlent les onze affiches et les visuels de `outils/affiches`. Pour ajouter, déplacer ou retirer un visuel :

1. Enregistrez-le dans `outils/affiches`, en WebP, haut de 400 px. Effacez d'abord les numéros de téléphone et les adresses privées, car ce dossier et le site sont publics.
2. Écrivez son nom, sans `.webp`, à la place voulue dans la bonne ligne de `BANDES` (`outils/bandes.mjs`).
3. Relancez `node outils/bandes.mjs`.

Chaque ligne est une seule image, à la taille exacte des cadres : un visiteur en télécharge environ 150 Kio en tout. La version `.webp`, plus légère, ne sert qu'aux navigateurs anciens qui ne lisent pas l'AVIF.

Les dix décors libres, pour un carton sans affiche, sont dessinés par un script :

```bash
node outils/decors.cjs            # tous
```

```bash
node outils/decors.cjs roses deco # quelques styles seulement
```

L'image montrée quand on partage la page d'accueil est une photo de cette page. Pour la refaire, lancez le site, puis :

```bash
node outils/partage.cjs http://localhost:5173/
```

## Licences des polices

Les polices sont sous licence SIL Open Font License 1.1 : voir `public/polices/LICENCES.txt`. Celles des affiches sont réduites aux lettres du français.
