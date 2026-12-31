# Invitations digitales

L'organisateur compose un carton avec sa photo, importe ses invités, envoie à chacun son lien personnel par WhatsApp, suit les réponses et valide les entrées avec un QR code.

Il fait tout lui-même : il choisit une photo, le site détache la personne du fond et compose la première page, puis il écrit ses noms, la date et le lieu. Il voit son carton en entier sans payer, puis prend un forfait pour le publier : Essentiel jusqu'à 60 invités, Premium jusqu'à 100, Prestige sans limite. Il paie une seule fois par événement.

Il peut confier son carton à des auxiliaires : chacun reçoit un lien personnel et gère le carton comme lui, sans compte ni mot de passe.

S'il le veut, il ajoute jusqu'à quatre photos dans la galerie, directement dans le même formulaire. Chaque carton se termine par la même question, « Serez-vous des nôtres ? », avec le nombre de personnes et un message.

Le propriétaire du site garde un Studio pour les demandes particulières : il importe un montage, prépare une version, la fait valider par le client, puis la publie. Il peut aussi piloter l'administration avec Claude ou Grok.

- [Outils de l'organisateur](docs/outils-organisateur.md)
- [Photos, galerie et Studio de production](docs/studio-et-galerie.md)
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

5. Écrire cet identifiant dans `BASE` (`cloudflare.config.ts`), puis déployer :

   ```bash
   npm run deploy -- --secrets-file .env.secrets
   ```

Juste après le tout premier déploiement, certaines visites peuvent afficher « error code: 1042 » pendant une à deux minutes, le temps que le site se propage chez Cloudflare.

Le dépôt est aussi relié à Cloudflare (**Settings > Builds**) : un envoi sur sa branche principale met le site en ligne.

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

Ils partent de `ne-pas-repondre@carton237.com` par [Resend](https://resend.com), dont l'offre gratuite permet 100 e-mails par jour et 3 000 par mois, pour tous les domaines du compte. Les réponses d'invités n'en prennent que 50 par jour au plus (`COURRIELS_REPONSES` dans `src/alertes.tsx`) : le reste attend sur le site et par notification, et un mot de passe oublié trouve toujours de la place.

Sans clé ou sans expéditeur, la page indique que l'envoi n'est pas activé. Pour les régler de nouveau :

- vérifier un domaine chez [Resend](https://resend.com) et y créer une clé ;
- indiquer l'expéditeur dans `EXPEDITEUR` (`cloudflare.config.ts`), par exemple `Carton237 <ne-pas-repondre@carton237.com>`, puis redéployer ;
- dans le tableau de bord Cloudflare, ouvrir l'application, puis **Settings > Variables and Secrets > Add**, et ajouter la clé avec le type **Secret** et le nom `RESEND_CLE`. Elle est conservée d'un déploiement à l'autre.

### Connexion avec Google

Tant que les deux clés manquent, aucun bouton Google n'apparaît. Pour l'activer :

- dans [Google Cloud](https://console.cloud.google.com/auth/clients), créer un identifiant client OAuth de type **Application Web**, avec l'URI de redirection `https://<adresse du site>/compte/google/retour`, puis passer l'application en production (**Audience**) ;
- dans Cloudflare, **Settings > Variables and Secrets > Add**, ajouter deux variables de type **Secret** : `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET`.

Le site ne reçoit que le nom, l'adresse et l'identifiant Google, et ne garde aucun jeton. Une adresse déjà inscrite ne se relie qu'avec son mot de passe ; s'il est oublié, une adresse gérée par Google peut le remplacer, ce qui déconnecte les autres appareils (`src/google.tsx`). Si l'adresse du site change, ajouter la nouvelle URI de redirection dans Google.

## Régler et administrer

- **Nom du site :** `NOM_SITE` dans `cloudflare.config.ts`.
- **Adresse du site :** `ADRESSE` dans `src/adresse.ts`. « www » et l'ancienne adresse en workers.dev y mènent ; les invitations déjà envoyées s'ouvrent toujours à l'ancienne. Le domaine se rattache dans Cloudflare, onglet **Domains** de l'application.
- **Référencement :** `src/referencement.tsx` tient la liste des pages à retenir, avec leur titre et leur résumé, `/robots.txt`, `/sitemap.xml`, la fiche schema.org de l'accueil et `/llms.txt` pour les assistants IA. Toute autre page demande à ne pas être indexée, les invitations des clients d'abord.
- **Pages par événement :** `src/fetes.ts` contient les textes de `/invitations/mariage`, `/invitations/dot`, etc. Ajouter une entrée crée la page et l'inscrit au plan du site. Leurs cartons d'exemple viennent de `outils/rendre.mjs` et `outils/exemples.mjs`.
- **Forfaits, prix et contenu :** dans **Administration > Tarifs**. Les commandes déjà payées gardent leur prix et leur contenu.
- **Prix de départ de la musique, de la vidéo et du Pack Immersion :** dans **Administration > Créations exclusives > Prix et exemples**.
- **Part de l'acompte et moyen de paiement hors ligne :** dans **Administration > Réglages**.
- **Nombre d'événements à venir sans forfait payé :** `FORMULES` dans `src/modele.ts`.

### Écran d'administration

À l'adresse `/admin`, le propriétaire du site voit les événements et les comptes de tous ses clients. Il y retrouve un événement par sa référence, ou en collant le message WhatsApp du client, et lit tout ce que le client a saisi, même sur un brouillon. C'est aussi là qu'il passe un compte en Pro ou en Découverte. Les invités n'y sont nommés que dans les exports et pour les assistants.

**La photo du client** ne passe pas par vous : il la choisit dans le formulaire, et le site compose la première page. Pour une demande particulière, un montage fait ailleurs s'importe dans **Administration > Studio**, puis s'envoie au client pour validation : voir [docs/studio-et-galerie.md](docs/studio-et-galerie.md).

Au départ, personne n'a accès à cet écran, et aucune page ne donne ce droit : l'adresse e-mail n'est pas vérifiée à l'inscription, elle ne prouve donc pas qui a créé un compte. Créez votre compte sur le site, assurez-vous de pouvoir vous y connecter, puis posez le droit dans la base, en remplaçant `UUID` et l'adresse :

```bash
npx cf d1 raw UUID --sql "UPDATE utilisateurs SET admin = 1 WHERE email = 'vous@exemple.fr'"
```

Le lien « Administration » apparaît alors en haut du site. Avec `admin = 0`, la même commande retire le droit.

**Le numéro WhatsApp de chaque client** est obligatoire à l'inscription. Le site le garde au format international et le montre dans **Administration > Clients**, avec un bouton pour écrire au client. Un compte ouvert avant cette règle le donne sur « Mes cartons ». Chacun change le sien dans « Mon compte » (`/compte`).

**Accès offerts** (`src/offerts.tsx`) donne le compte Pro à des adresses e-mail, déjà inscrites ou non : le forfait le plus complet est offert à tous leurs cartons, sans limite, avec leur code promo. Le compte le reste jusqu'à ce que vous retiriez l'accès ; les cartons déjà offerts sont gardés.

## Forfaits et paiement

Une commande par événement, créée avec lui (`migrations/0008_forfaits.sql`) :

| Table          | Contenu                                                                             |
| -------------- | ----------------------------------------------------------------------------------- |
| `forfaits`     | La grille : bornes, prix, contenu, actif ou non                                     |
| `commandes`    | Nombre d'invités, copie du forfait acheté, état du paiement et, à part, du montage  |
| `transactions` | Chaque acompte, solde ou complément, en XAF                                         |
| `historique`   | Paiements, changements de nombre ou de forfait, étapes du montage et notes internes |

- **Calcul :** `forfaitPour` (`src/forfaits.ts`) prend le forfait actif dont les bornes contiennent le nombre d'invités. Sans forfait pour ce nombre, c'est un devis. Le serveur recalcule tout montant ; celui du navigateur sert seulement à vérifier que le client a vu le bon.
- **Avant le forfait :** un carton naît en « Aperçu » (`APERCU`, dans `src/forfaits.ts`). Son auteur est seul à le voir, avec le filigrane, et ne peut ni le publier ni y ajouter d'invités. Un remboursement complet l'y ramène.
- **Forfait gratuit :** Découverte n'est plus en vente depuis `migrations/0021_offres.sql`. Remis en vente dans l'administration, il redevient le point de départ des nouveaux cartons ; donnez-lui d'abord une tranche d'invités libre.
- **Sans limite :** un forfait qui monte à 100 000 invités (`NOMBRE_MAX`) s'affiche « Invités illimités ».
- **Droits :** `reserve(c, e, droit)` ferme une page au forfait qui ne la comprend pas. Le nombre de personnes est contrôlé dans la requête d'ajout elle-même.
- **Complément :** prix du nouveau forfait moins ce qui est déjà versé. Rien n'est remboursé d'office quand le nombre baisse.
- **Acompte :** il ouvre le forfait. Le filigrane part avec le solde.
- **Musique et vidéo :** elles ont leurs propres commandes et paiements, indépendants des cartons : voir [docs/creations-exclusives.md](docs/creations-exclusives.md). La table `extras` et la colonne `extras` de `transactions` viennent de l'ancien système et ne servent plus.

### Codes promo

Un client crée son code sur `/code-promo` (`src/promos.tsx`, `migrations/0024_promos.sql`) s'il a payé un forfait, si son accès est offert, ou si son compte existait avant `migrations/0025_offerts.sql`. Les autres voient la page, qui leur dit de prendre un forfait.

- **Qui l'utilise** le saisit sur la page de son forfait, avant son premier paiement. `bilan()` calcule alors tous les montants avec la réduction, compléments compris.
- **Qui l'a partagé** gagne une part de chaque paiement reçu. La vue `promo_gains` la calcule sur la somme réellement gardée : un remboursement la réduit ou l'annule.
- **Les taux** (15 % et 15 % au départ) sont dans **Administration > Réglages**. Ils sont copiés sur la commande, puis sur chaque paiement : les changer ne touche pas ce qui est commencé.
- **Les versements** se font hors du site, puis se notent dans **Administration > Codes promo**, jamais au-delà de ce qui est dû.
- **Refusés :** son propre code, celui d'un compte au même numéro WhatsApp, un code suspendu, et celui d'un compte qui n'y a plus droit.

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

## Composer sans compte

« Créer mon carton » demande d'abord quel événement on prépare (`src/vues/choix.tsx`), puis ouvre le formulaire réglé pour lui, à tout le monde. Un carton commencé se reprend par `/evenements/nouveau?reprendre`.

1. Le visiteur compose son carton. Ses textes et ses photos restent dans son navigateur 30 jours (`public/js/brouillon.js`). Seul le détourage passe par le site, sans rien y garder : 20 photos par minute et par adresse IP, 100 par jour pour tous les visiteurs (`DETOURAGES_PAR_JOUR`, `src/portrait.ts`).
2. « Enregistrer et voir mon invitation » montre le vrai carton (`src/decouverte.tsx`). Quand il touche l'ouverture, le serveur compte dix secondes (`DUREE`), sans rien afficher, puis la fenêtre de connexion apparaît et ne se ferme plus. Recharger la page n'en rend pas, corriger le carton si. « Partager sur WhatsApp » ouvre la fenêtre tout de suite.
3. Une fois connecté, `/evenements/nouveau?finir` envoie les photos et crée le carton (`public/js/finir.js`).
4. Le client regarde son invitation sans limite. « Partager sur WhatsApp » lui propose les trois forfaits.

Le formulaire d'un nouveau carton ne parle ni de forfait, ni de nombre d'invités. La commande part du plus petit forfait, ou de celui choisi sur la page des tarifs (`?invites=`, gardé dans un champ caché), jusqu'au choix fait au moment du partage.

Le carton est dans le navigateur du visiteur : la fenêtre donne envie, elle ne protège rien. Ce qui protège, c'est que le carton n'a pas d'adresse à partager avant la connexion, et que ses invités ne le voient pas avant le forfait.

## Notifications, contacts, plan de table, style et doublons

Le guide est dans [docs/outils-organisateur.md](docs/outils-organisateur.md).

## Livre d'or

Droit `livre_or`, compris dans Prestige (`migrations/0026_livre_or.sql`, `src/livre.tsx`, `src/vues/livre.tsx`).

- **Quand :** le livre s'ouvre seul le lendemain de l'événement à 8 h, heure du lieu, et se ferme 60 jours après. L'organisateur peut l'ouvrir plus tôt, une fois l'événement commencé. Aucune tâche planifiée : l'état se calcule à chaque lecture (`etatLivre`).
- **Qui écrit :** les invités qui ont répondu oui ou dont l'entrée est enregistrée, par leur lien personnel, un mot par personne venue.
- **Qui lit :** l'organisateur et ses auxiliaires. Douze mots au plus se montrent sur le carton, au choix de l'organisateur.
- **Alertes :** une notification à chaque mot, un seul e-mail par événement et par jour, à cause du quota gratuit.
- **Le livre imprimé :** `/evenements/<code>/livre-d-or/imprimer`, en volumes de 200 mots. Le PDF est fait par le navigateur.

## Créations exclusives

Musique personnalisée, invitation vidéo et Pack Immersion : le guide est dans [docs/creations-exclusives.md](docs/creations-exclusives.md).

## Organisation du code

| Fichier                          | Contenu                                                           |
| -------------------------------- | ----------------------------------------------------------------- |
| `src/index.tsx`                  | Point d'entrée, en-têtes de sécurité, pages d'erreur              |
| `src/comptes.tsx`                | Inscription, connexion, « Mon compte », mot de passe oublié       |
| `src/evenements.tsx`             | Espace de l'organisateur : cartons, invités, envois, entrée       |
| `src/acces.ts`                   | Qui gère un carton, et le suivi de ce que chacun a fait           |
| `src/auxiliaires.tsx`            | Les auxiliaires d'un carton et leur lien personnel                |
| `src/public.tsx`                 | Pages vues par les invités : carton, réponse, agenda              |
| `src/admin.tsx`                  | Administration : événements, comptes et réglages                  |
| `src/studio.tsx`                 | Studio : productions, montages et envoi au client                 |
| `src/versions.ts`                | Versions d'un carton : brouillon, validation, publication         |
| `src/validation.tsx`             | Réponse du client à une version                                   |
| `src/galerie.tsx`                | Galerie photos du client                                          |
| `src/bibliotheque.tsx`           | Fichiers du propriétaire du site                                  |
| `src/images.ts`                  | Reconnaît une image à son contenu                                 |
| `src/alertes.tsx`, `src/push.ts` | Notifications à chaque réponse                                    |
| `src/tables.tsx`                 | Plan de table                                                     |
| `src/livre.tsx`                  | Livre d'or : règles, mots des invités, remerciements, impression  |
| `src/style.ts`                   | Style d'un carton : tous les choix possibles                      |
| `src/personnaliser.tsx`          | Page « Personnaliser » et son aperçu                              |
| `src/doublons.ts`                | Refuse un second carton pour un même événement                    |
| `src/invites.ts`                 | Ajout, doublons, réponses et export des invités                   |
| `src/oauth.tsx`                  | Connexion des assistants                                          |
| `src/mcp/`                       | Serveur MCP et ses outils                                         |
| `src/assistants.tsx`             | Administration : assistants, accords et journal                   |
| `src/forfait.tsx`                | Forfait et paiement, côté client                                  |
| `src/forfaits.ts`                | Grille, droits et calcul du forfait                               |
| `src/commandes.ts`               | Commandes, transactions, remboursements et historique             |
| `src/saspay.ts`                  | Paiement en ligne et notifications SasPay                         |
| `src/payer.ts`                   | Lance un paiement, en ligne ou sur WhatsApp                       |
| `src/creations/`                 | Musique, vidéo et Pack Immersion : règles, devis, paiement, pages |
| `src/admin-commandes.tsx`        | Administration : commandes et tarifs                              |
| `src/modele.ts`                  | Règles métier : formules, dates, fuseaux, numéros WhatsApp        |
| `src/saisie.ts`                  | Lecture et contrôle des formulaires et des listes importées       |
| `src/premiere/modeles/`          | Les 60 modèles de première page : catalogue, mots et dessins      |
| `src/premiere/`                  | La première page : photo, anciennes mises en page, sans photo     |
| `src/portrait.ts`                | La photo de la première page, et la personne détachée             |
| `src/ecritures.ts`               | Les écritures au choix                                            |
| `src/themes.ts`                  | Les premières pages, et les anciens décors avec leurs teintes     |
| `src/affiches/`                  | Le dessin des anciennes affiches, et la mesure des textes         |
| `src/exemples.ts`                | Les quatre exemples de cartons de l'accueil                       |
| `src/ouvertures/`                | Les 11 ouvertures : ce que l'invité touche                        |
| `src/vues/legal.tsx`             | Règles de confidentialité et conditions d'utilisation             |
| `src/vues/`                      | Écrans                                                            |
| `public/`                        | Styles, polices, décors et scripts du navigateur                  |
| `migrations/`                    | Structure de la base                                              |

## Ouvertures

Chaque ouverture a deux fichiers dans `src/ouvertures/` : son dessin (`porte.tsx`) et son style, animations comprises (`porte.css`). Elles prennent leurs couleurs dans le décor du carton, et une page d'invité ne reçoit que le style de la sienne.

Pour en ajouter une, créez ces deux fichiers et inscrivez-la dans `OUVERTURES` (`src/ouvertures/index.tsx`) : elle apparaît d'elle-même dans le formulaire. Pour la montrer sur l'accueil, donnez-la à un exemple de `src/exemples.ts`. Le dessin suit quelques règles :

- tout se mesure en `em` : 1 `em` vaut un dixième de la largeur du carton, sur un téléphone comme dans une vignette ;
- `.depart` marque la place du carton dans l'objet, et `.sortie` reçoit sa copie. Celle-ci part de `translate(var(--dx), var(--dy)) scale(var(--k))` et finit sans transformation, à la place exacte du vrai carton ;
- sans `.sortie`, le carton est derrière la scène dès le départ, comme pour la porte et le rideau. Il reçoit la classe `arrive-` suivie du nom de l'ouverture ;
- la scène reçoit la classe `ouverte` au toucher, et disparaît quand toutes ses animations sont finies.

## Charte graphique

Tout le site partage le même habit sombre et menthe. `public/charte.css` contient ce qui est commun : couleurs, polices, en-tête, menu et cartons qui défilent. `public/accueil.css` habille la page d'accueil, `public/app.css` l'espace du client et l'administration.

- **Polices :** les titres sont en Afacad Flux, les chiffres en Lexend et les textes en Figtree. Pour changer celle des titres, remplacez les deux premiers `@font-face` de `public/charte.css` ; `size-adjust` y règle la hauteur des lettres sans toucher aux tailles.
- **Mode clair ou sombre :** les couleurs sont des variables, définies deux fois : dans `:root` pour le mode sombre, dans `:root.mode-clair` pour le clair. Le bouton soleil ou lune de l'en-tête (`public/js/mode.js`) pose la classe `mode-clair` et retient le choix dans le navigateur. Sans choix, le site est sombre.
- **Page des invités :** elle ne suit pas cette charte, mais les couleurs du carton (`public/carton.css`).

## Page d'accueil

- **Exemples de cartons :** quatre cartons entiers, dans `src/exemples.ts`, à l'adresse `/exemples/CLÉ`. Ils se regardent, ils ne se recopient pas : le bouton mène à la création d'un carton, avec sa propre photo. Les noms, les dates et les lieux sont imaginaires, et l'accueil le dit.
- **Exemple de vidéo :** le « save the date » de Mathieu et Julie (`public/films/`, couverture dans `public/images/`), sur l'accueil et sur `/creations/video`. Il ne se télécharge que si l'on touche « Lire » : en AV1 si le téléphone sait le lire, sinon en H.264. `src/films.ts` le sert par morceaux, ce que l'hébergement des fichiers ne fait pas et qu'un iPhone exige. Les textes et l'instant de chaque chapitre sont dans `src/vues/film.tsx` ; si le film ou sa couverture change, augmentez-y `VERSION`, sinon les navigateurs montrent l'ancien pendant plusieurs jours.
- **Témoignages :** ce sont des textes d'exemple, signalés comme tels sur la page. Remplacez-les dans `TEMOIGNAGES` (`src/vues/accueil.tsx`) par de vrais avis, avec l'accord de leurs auteurs, puis retirez la mention « Exemple ».

## Première page

C'est un dessin SVG de 1080 × 1920, fait par le serveur : la photo, le nom et l'essentiel. Le programme, le thème, le plan et la réponse viennent après, dans la page.

- **Mises en page :** cinq avec une photo, dans `src/premiere/index.tsx`, et une sans photo, qui montre les initiales. Leurs noms et leurs conseils sont dans `PREMIERES` (`src/themes.ts`).
- **Photo :** le navigateur la réduit (`public/js/portrait.js`), puis Cloudflare Images détache la personne du fond (`src/portrait.ts`). C'est gratuit jusqu'à 5 000 photos par mois ; au-delà, ou si la personne n'est pas reconnue, la photo s'affiche entière. Rien n'est jamais facturé.
- **Placement :** `src/premiere/cadrage.ts` trouve la tête et place la personne. Le client peut la déplacer et l'agrandir.
- **Textes :** `src/affiches/texte.ts` mesure chaque ligne, puis la réduit pour qu'elle tienne. Les largeurs des lettres sont dans `src/affiches/chasses.ts` : une nouvelle police doit y être inscrite.
- **Avant le paiement :** le client voit tout son carton, photo et galerie comprises. Lui seul.
- **Modèles :** chacun a une fiche dans `src/premiere/modeles/catalogue.ts` (nom, fêtes, une ou deux photos, carré montré par WhatsApp, couleurs), un dessin dans `unions.tsx`, `fetes.tsx`, `fetes2.tsx` ou `hommages.tsx`, et ses images dans `public/modeles/`. Le formulaire ne montre que ceux de la fête choisie.
- **Titre :** « Save the Date », « Happy Birthday »… en anglais ou en français (`src/premiere/modeles/mots.ts`), ou le grand titre qu'écrit le client. « Qui invite » et la phrase d'invitation se lisent sous la première page.
- **Textes du client :** sur la première page, il réécrit, retire ou remet chaque texte (`src/affiches/retouches.ts`). Chaque texte d'un modèle passe donc par `Texte`, `Bloc`, `Cercle`… de `moteur.tsx`, et un fond de pastille par `Support`, qui disparaît avec ses textes. L'interface est dans `src/vues/retouches.tsx` et `public/js/retouches.js`.
- **Polices :** une par information, parmi celles de `src/polices.ts`. Pour en ajouter une : son fichier dans `public/polices/`, sa règle dans `public/carte.css`, ses largeurs dans `chasses.ts` et son nom dans `src/polices.ts`.
- **Témoignages :** sur un hommage seulement, chacun signé d'un nom et d'un lien avec la personne honorée. Comme les textes et les polices, ils sont rangés dans la colonne `style` du carton.
- **Anciens modèles :** les mises en page, les affiches et les décors d'avant ne se choisissent plus. Leur dessin reste dans `src/premiere/index.tsx`, `src/affiches/` et `public/decors/` pour les cartons déjà créés avec eux. Ne les supprimez pas.

Pour changer la photo d'un exemple, préparez-la avec sa découpe, puis recopiez dans `src/exemples.ts` le cadrage affiché :

```bash
node outils/premieres.mjs eden photo.jpg photo-detouree.png
```

Après une modification d'une première page ou d'un exemple, refaites les vignettes du formulaire et les images de l'accueil. Il faut Node 22.18 ou plus, Playwright avec Chromium, et Python avec Pillow 11.3 ou plus :

```bash
node outils/modeles.mjs
```

```bash
node outils/exemples.mjs
```

```bash
node outils/bandes.mjs
```

## Carrousel et autres images

Le carrousel en haut de l'accueil montre deux lignes de huit images, une par thème : mariages et anniversaires. Une troisième image, `vignettes`, sert aux boutons des fêtes. Elles mêlent les exemples et les visuels de `outils/affiches`. Pour ajouter, déplacer ou retirer un visuel :

1. Enregistrez-le dans `outils/affiches`, en WebP, haut de 400 px. Effacez d'abord les numéros de téléphone et les adresses privées, car ce dossier et le site sont publics.
2. Écrivez son nom, sans `.webp`, à la place voulue dans la bonne ligne de `BANDES` (`outils/bandes.mjs`).
3. Relancez `node outils/bandes.mjs`.

Chaque ligne est une seule image, à la taille exacte des cadres : un visiteur en télécharge environ 150 Kio en tout. La version `.webp`, plus légère, ne sert qu'aux navigateurs anciens qui ne lisent pas l'AVIF.

L'image montrée quand on partage la page d'accueil est une photo de cette page. Pour la refaire, lancez le site, puis :

```bash
node outils/partage.cjs http://localhost:5173/
```

## Licences des polices

Les polices sont sous licence SIL Open Font License 1.1 : voir `public/polices/LICENCES.txt`. Certaines sont réduites aux lettres du français.
