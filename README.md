# Invitations digitales

L'organisateur compose un carton, importe ses invités, envoie à chacun son lien personnel par WhatsApp, suit les réponses et valide les entrées avec un QR code.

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

2. Déployer. Le premier déploiement crée aussi la base `invitations-digitales` :

   ```bash
   npm run deploy
   ```

3. Relever l'identifiant (`uuid`) de la base :

   ```bash
   npx cf d1 list
   ```

4. Créer les tables, en remplaçant `UUID` par cet identifiant :

   ```bash
   npx cf d1 migrations apply UUID
   ```

Ensuite, `npm run deploy` suffit. L'étape 4 n'est à refaire que si un fichier a été ajouté dans `migrations/`.

**Offre Cloudflare.** L'offre gratuite accorde 10 ms de calcul par requête. Chiffrer un mot de passe en demande environ 16 (mesure faite en local) : l'inscription et la connexion peuvent donc être interrompues. Prévoyez l'offre Workers payante, et redéployez après le changement d'offre pour que la nouvelle limite s'applique.

**E-mails de « Mot de passe oublié ».** Tant qu'ils ne sont pas réglés, la page indique que l'envoi n'est pas activé. Pour les activer :

- vérifier un domaine chez [Resend](https://resend.com) et y créer une clé ;
- indiquer l'expéditeur dans `EXPEDITEUR` (`cloudflare.config.ts`), par exemple `Carton <bonjour@exemple.fr>`, puis redéployer ;
- dans le tableau de bord Cloudflare, ouvrir l'application, puis **Settings > Variables and Secrets > Add**, et ajouter la clé avec le type **Secret** et le nom `RESEND_CLE`. Elle est conservée d'un déploiement à l'autre.

## Régler et administrer

- **Nom du site :** `NOM_SITE` dans `cloudflare.config.ts`.
- **Limites des formules :** `FORMULES` dans `src/modele.ts`.
- **Passer un compte en Pro :** il n'y a pas encore d'écran d'administration ni de paiement. Le changement se fait dans la base :

  ```bash
  npx cf d1 raw UUID --sql "UPDATE utilisateurs SET formule = 'pro' WHERE email = 'client@exemple.fr'"
  ```

## Organisation du code

| Fichier              | Contenu                                                     |
| -------------------- | ----------------------------------------------------------- |
| `src/index.tsx`      | Point d'entrée, en-têtes de sécurité, pages d'erreur        |
| `src/comptes.tsx`    | Inscription, connexion, mot de passe oublié                 |
| `src/evenements.tsx` | Espace de l'organisateur : cartons, invités, envois, entrée |
| `src/public.tsx`     | Pages vues par les invités : carton, réponse, agenda        |
| `src/modele.ts`      | Règles métier : formules, dates, fuseaux, numéros WhatsApp  |
| `src/saisie.ts`      | Lecture et contrôle des formulaires et des listes importées |
| `src/themes.ts`      | Les 6 décors et leurs couleurs                              |
| `src/vues/`          | Écrans                                                      |
| `public/`            | Styles, polices, décors et scripts du navigateur            |
| `migrations/`        | Structure de la base                                        |

## Décors et images

Les décors sont dessinés par un script. Pour les refaire après une modification (il faut Playwright avec Chromium, et Python avec Pillow) :

```bash
node outils/decors.cjs
```

L'image montrée quand on partage la page d'accueil est une photo de cette page. Pour la refaire, lancez le site, puis :

```bash
node outils/partage.cjs http://localhost:5173/
```

## Licences des polices

Les polices sont sous licence SIL Open Font License 1.1 : voir `public/polices/LICENCES.txt`.
