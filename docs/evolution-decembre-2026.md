# Compte rendu : galerie, Studio et assistants (décembre 2026)

La suite (notifications, contacts, plan de table, style, doublons) est dans [outils-organisateur.md](outils-organisateur.md).

## Architecture

Le site n'utilise pas Supabase, mais Cloudflare Workers et une base D1. Les règles d'accès (RLS) que Supabase met dans la base sont donc dans le code : chaque page lit le carton par une fonction qui vérifie à qui il appartient, et un test parcourt toutes les routes pour le prouver.

- **Images :** dans la base D1, réduites à 900 Ko au plus, avec une miniature. Aucun service payant.
- **Versions :** un carton a une version publique et, à côté, des versions de travail. Publier recopie la version acceptée.
- **Assistants :** un serveur MCP à `/mcp`, avec le SDK officiel, et une connexion OAuth 2.1 sur le même site.

| Entité demandée                                | Dans la base                                                                         |
| ---------------------------------------------- | ------------------------------------------------------------------------------------ |
| invitation_galleries                           | colonnes `galerie_titre` et `galerie_active` de `evenements`                         |
| invitation_gallery_photos                      | `galerie_photos` (places 1 à 4, une photo par place)                                 |
| invitation_versions, invitation_version_assets | `versions` (le contenu cite les fichiers)                                            |
| admin_asset_library                            | `fichiers`, avec l'origine `admin`                                                   |
| production_tasks, production_history           | colonne `production` de `commandes`, et `historique`                                 |
| mcp_connections, mcp_action_logs               | `mcp_connexions` et `mcp_journal`, plus `mcp_clients`, `mcp_codes` et `mcp_demandes` |

## Migrations

| Fichier               | Contenu                                                                |
| --------------------- | ---------------------------------------------------------------------- |
| `0009_galerie.sql`    | Fichiers, galerie et réglage de taille                                 |
| `0010_versions.sql`   | Versions, couverture importée et étapes de production                  |
| `0011_assistants.sql` | Connexions, journal et demandes des assistants ; comptes désactivables |

Aucune n'efface de donnée. Chaque fichier dit en tête comment revenir en arrière. Ce retour se fait à la main et n'a pas été essayé ; D1 permet aussi de remonter la base à un instant passé (Time Travel).

## Variables

| Nom                                          | Type          | Rôle                         | Obligatoire |
| -------------------------------------------- | ------------- | ---------------------------- | ----------- |
| `NOM_SITE`                                   | texte         | Nom affiché                  | oui         |
| `WHATSAPP`                                   | secret        | Numéro qui reçoit les photos | oui         |
| `EXPEDITEUR`, `RESEND_CLE`                   | texte, secret | Envoi des e-mails            | non         |
| `SASPAY_SECRET_KEY`, `SASPAY_WEBHOOK_SECRET` | secrets       | Paiement en ligne            | non         |

Les assistants n'ont besoin d'aucune variable. `LIMITE` et `LIMITE_MCP` sont des limites de fréquence, déjà déclarées dans `cloudflare.config.ts`.

## Fichiers

**Créés :** `docs/assistants-ia.md`, `docs/evolution-decembre-2026.md`, `docs/studio-et-galerie.md`, `migrations/0009_galerie.sql`, `migrations/0010_versions.sql`, `migrations/0011_assistants.sql`, `public/js/bibliotheque.js`, `public/js/cadres.js`, `public/js/photos.js`, `public/js/studio.js`, `public/js/visionneuse.js`, `src/assistants.tsx`, `src/avis.ts`, `src/bibliotheque.tsx`, `src/courriel.ts`, `src/exportations.tsx`, `src/fichiers.ts`, `src/galerie.tsx`, `src/images.ts`, `src/invites.ts`, `src/mcp/actions.ts`, `src/mcp/cartons.ts`, `src/mcp/clients.ts`, `src/mcp/commun.ts`, `src/mcp/invites.ts`, `src/mcp/serveur.ts`, `src/oauth.tsx`, `src/studio.tsx`, `src/validation.tsx`, `src/versions.ts`, `src/vues/assistants.tsx`, `src/vues/bibliotheque.tsx`, `src/vues/galerie.tsx`, `src/vues/studio.tsx`, `src/vues/validation.tsx`, `test/bibliotheque.test.ts`, `test/galerie.test.ts`, `test/images.ts`, `test/mcp.test.ts`, `test/securite.test.ts`, `test/studio.test.ts`.

**Modifiés :** `README.md`, `cloudflare.config.ts`, `package-lock.json`, `package.json`, `public/app.css`, `public/carte.css`, `public/carton.css`, `public/js/image.js`, `public/js/pose.js`, `src/acces.ts`, `src/admin-commandes.tsx`, `src/admin.tsx`, `src/commandes.ts`, `src/comptes.tsx`, `src/evenements.tsx`, `src/forfait.tsx`, `src/forfaits.ts`, `src/index.tsx`, `src/modele.ts`, `src/public.tsx`, `src/reglages.ts`, `src/vues/admin.tsx`, `src/vues/auxiliaires.tsx`, `src/vues/carte.tsx`, `src/vues/carton.tsx`, `src/vues/commandes.tsx`, `src/vues/compte.tsx`, `src/vues/editeur.tsx`, `src/vues/forfait.tsx`, `src/vues/gestion.tsx`, `src/vues/photo.tsx`, `test/forfaits.test.ts`, `test/photo.test.ts`.

## Tests

`npm test` lance 443 tests dans le moteur de Cloudflare, avec une vraie base. Les nouveaux :

- `galerie.test.ts` : forfaits, limite de quatre, couverture à part, ordre, remplacement, photos privées ;
- `bibliotheque.test.ts` et `studio.test.ts` : recherche, import, aperçu, versions, restauration, validation, publication ;
- `mcp.test.ts` : connexion de Claude et de Grok, refus des autres comptes, chaque famille d'outils, accords, journal, coupure, erreurs réseau ;
- `securite.test.ts` : toutes les routes de l'administration et des cartons, essayées sans compte puis avec un autre client ; formulaires venus d'un autre site ; faux fichiers.

Le parcours complet a aussi été joué dans un navigateur, sur téléphone et ordinateur, en clair et en sombre, avec le client MCP officiel.

## Limites connues

- **Grok :** la connexion depuis l'application elle-même n'a pas été essayée. Celle de Claude fonctionne, vérifiée avec une lecture des tarifs.
- **E-mails :** inactifs tant qu'un domaine n'est pas vérifié chez Resend. L'annonce dans l'espace du client et le message WhatsApp marchent sans.
- **WhatsApp :** le message est prêt, mais c'est vous qui l'envoyez.
- **Paiement en ligne :** inactif tant que les deux secrets SasPay ne sont pas posés.
- **N'existent pas :** codes promotionnels, suppression de compte, remboursement automatique, connexion avec Google.
- **Place :** la base gratuite est limitée à 500 Mo, images comprises. Avec cinq photos par carton, comptez quelques centaines de cartons, et supprimez les anciens.
