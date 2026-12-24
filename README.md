# Invitations digitales

L'organisateur compose un carton, importe ses invités, envoie à chacun son lien personnel par WhatsApp, suit les réponses et valide les entrées avec un QR code.

Aucun fichier de client ne passe par le site : une fois le formulaire rempli, l'organisateur est invité à envoyer sur WhatsApp les photos et les vidéos qui serviront à créer son carton, avec un message déjà écrit qui désigne son événement. Des exemples adaptés au type d'événement l'aident à choisir.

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

| Limite                          | Ce que cela permet                                                             |
| ------------------------------- | ------------------------------------------------------------------------------ |
| 100 000 requêtes par jour       | Environ 20 000 invités par jour, à 5 requêtes chacun (images et styles à part) |
| 10 ms de calcul par requête     | Voir les mesures ci-dessous                                                    |
| 100 000 lignes écrites par jour | Largement plus que les réponses de 20 000 invités                              |
| 500 Mo par base                 | Environ 3 700 événements, à 135 Ko l'image montrée par WhatsApp                |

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
- **Limites des formules :** `FORMULES` dans `src/modele.ts`.

### Écran d'administration

À l'adresse `/admin`, le propriétaire du site voit les événements et les comptes de tous ses clients. Il y retrouve un événement par sa référence, ou en collant le message WhatsApp du client, et lit tout ce que le client a saisi, même sur un brouillon. C'est aussi là qu'il passe un compte en Pro ou en Découverte. Les invités y sont comptés, jamais nommés.

Au départ, personne n'y a accès, et aucune page ne donne ce droit : l'adresse e-mail n'est pas vérifiée à l'inscription, elle ne prouve donc pas qui a créé un compte. Créez votre compte sur le site, assurez-vous de pouvoir vous y connecter, puis posez le droit dans la base, en remplaçant `UUID` et l'adresse :

```bash
npx cf d1 raw UUID --sql "UPDATE utilisateurs SET admin = 1 WHERE email = 'vous@exemple.fr'"
```

Le lien « Administration » apparaît alors en haut du site. Avec `admin = 0`, la même commande retire le droit.

Il n'y a pas encore de paiement : un compte passé en Pro le reste jusqu'à ce que vous le changiez.

## Organisation du code

| Fichier              | Contenu                                                     |
| -------------------- | ----------------------------------------------------------- |
| `src/index.tsx`      | Point d'entrée, en-têtes de sécurité, pages d'erreur        |
| `src/comptes.tsx`    | Inscription, connexion, mot de passe oublié                 |
| `src/evenements.tsx` | Espace de l'organisateur : cartons, invités, envois, entrée |
| `src/public.tsx`     | Pages vues par les invités : carton, réponse, agenda        |
| `src/admin.tsx`      | Administration : événements et comptes de tous les clients  |
| `src/modele.ts`      | Règles métier : formules, dates, fuseaux, numéros WhatsApp  |
| `src/saisie.ts`      | Lecture et contrôle des formulaires et des listes importées |
| `src/themes.ts`      | Les 33 décors (14 styles) et leurs couleurs                 |
| `src/exemples.ts`    | Les 10 modèles de l'accueil, à recréer                      |
| `src/ouvertures/`    | Les 10 ouvertures : ce que l'invité touche                  |
| `src/vues/`          | Écrans                                                      |
| `public/`            | Styles, polices, décors et scripts du navigateur            |
| `migrations/`        | Structure de la base                                        |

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

- **Modèles à recréer :** ils sont dans `src/exemples.ts`. « Recréer » ouvre le formulaire avec le décor, l'ouverture, la phrase et le thème du modèle ; le client n'a plus qu'à écrire ses noms, sa date et son lieu. Un visiteur sans compte en crée un d'abord, puis retrouve son modèle.
- **Exemple de vidéo :** c'est une animation dessinée par le navigateur (`src/vues/film.tsx`, `public/js/film.js`). Pour montrer un vrai film, remplacez `.scene` par une balise `<video>`.
- **Témoignages :** ce sont des textes d'exemple, signalés comme tels sur la page. Remplacez-les dans `TEMOIGNAGES` (`src/vues/accueil.tsx`) par de vrais avis, avec l'accord de leurs auteurs, puis retirez la mention « Exemple ».

## Décors et images

Les décors sont dessinés par un script. Pour les refaire après une modification (il faut Playwright avec Chromium, et Python avec Pillow) :

```bash
node outils/decors.cjs            # tous
node outils/decors.cjs roses deco # quelques styles seulement
```

Le carrousel en haut de l'accueil compte trois lignes, une par thème : mariages, anniversaires, autres fêtes. Il mêle les affiches de `outils/affiches` et des cartons du site. Pour ajouter, déplacer ou retirer une affiche :

1. Enregistrez-la dans `outils/affiches`, en WebP, haute de 400 px. Effacez d'abord les numéros de téléphone et les adresses privées, car ce dossier et le site sont publics.
2. Écrivez son nom, sans `.webp`, à la place voulue dans la bonne ligne de `BANDES` (`outils/bandes.mjs`).
3. Refaites les trois lignes (il faut aussi Pillow 11.3 ou plus) :

```bash
node outils/bandes.mjs
```

Chaque ligne est une seule image, à la taille exacte des cadres : un visiteur en télécharge environ 170 Kio en tout. La version `.webp`, plus légère, ne sert qu'aux navigateurs anciens qui ne lisent pas l'AVIF.

L'image montrée quand on partage la page d'accueil est une photo de cette page. Pour la refaire, lancez le site, puis :

```bash
node outils/partage.cjs http://localhost:5173/
```

## Licences des polices

Les polices sont sous licence SIL Open Font License 1.1 : voir `public/polices/LICENCES.txt`.
