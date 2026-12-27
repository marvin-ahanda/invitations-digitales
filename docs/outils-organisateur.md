# Outils de l'organisateur

Ce que l'organisateur peut faire, et où le trouver. Chaque bouton est sur la page d'un carton (**Mes cartons**, puis le carton).

## Réponse des invités

Tous les cartons se terminent par « Serez-vous des nôtres ? ». Il n'y a rien à régler.

- L'invité répond oui ou non, dit combien ils seront, et laisse un message s'il le souhaite. Il peut changer d'avis.
- **Lien personnel :** la réponse va à son nom, dans la limite des places que vous lui avez données.
- **Lien commun :** l'invité écrit son nom, et s'ajoute à la liste. Chaque personne annoncée compte dans le forfait ; une absence ne prend aucune place.
- Tant que le carton est un brouillon, ou dans un aperçu, rien n'est enregistré.

## Notifications

La **cloche**, en haut de chaque page, compte les réponses pas encore lues. Elle ouvre la liste : qui a répondu, pour quel carton, avec son message.

- **Sur le téléphone ou l'ordinateur :** touchez **Activer les notifications**, puis acceptez la question du navigateur. Chaque appareil s'active à part. Les auxiliaires reçoivent aussi les réponses de leur carton.
- **Sur iPhone et iPad :** ajoutez d'abord le site à l'écran d'accueil (Partager, puis « Sur l'écran d'accueil »), ouvrez-le depuis cette icône, puis activez.
- **Par e-mail :** seulement si `RESEND_CLE` et `EXPEDITEUR` sont réglés.

## Mes contacts

Bouton **Mes contacts**, dans la partie Invités, dès le forfait Essentiel.

- **Android, avec Chrome :** le répertoire du téléphone s'ouvre, on coche.
- **iPhone, ordinateur et autres navigateurs :** on choisit un fichier de contacts (`.vcf` ou `.csv`), exporté depuis iCloud, Google Contacts ou le téléphone.

Le fichier est lu dans le navigateur : seuls les contacts cochés partent vers le site. Un contact déjà dans la liste n'est pas ajouté deux fois.

## Plan de table

Bouton **Plan de table**, dès le forfait Premium. On crée les tables, puis on y place les invités un par un (en les glissant, sur ordinateur) ou avec **Placer automatiquement**. Le plan s'imprime. Un invité qui vient lit sa table sur son carton, sauf si vous le désactivez.

## Personnaliser le style

Bouton **Personnaliser le style**, ouvert à tous les forfaits. L'aperçu suit chaque choix ; rien ne change pour les invités avant **Enregistrer**.

| Réglage          | Choix                                                                                |
| ---------------- | ------------------------------------------------------------------------------------ |
| Couleurs         | 18 palettes, ou trois couleurs libres                                                |
| Écriture         | 20 écritures, et des textes plus grands                                              |
| Animations       | Arrivée des rubriques, et ce qui flotte (pétales, cœurs, confettis…)                 |
| Place des photos | 6 dispositions et 6 cadres pour la galerie (forfait Essentiel ou plus)               |
| Rubriques        | Ordre, titres, affichage, présentation, et jusqu'à trois rubriques à écrire soi-même |

- Une couleur illisible sur son fond est ajustée.
- La première page et la suite prennent les couleurs et l'écriture choisies. Une couverture importée ne change pas. Sur une ancienne affiche, seuls les noms changent.
- La réponse de l'invité peut se déplacer, jamais se cacher.
- **Studio :** la même page existe pour l'administrateur, et enregistre dans le brouillon.

## Musique et vidéo

La page d'un carton mène à **Nos créations exclusives** : musique personnalisée, invitation vidéo ou Pack Immersion. Elles se commandent aussi sans carton. Guide complet : [creations-exclusives.md](creations-exclusives.md).

## Cartons en double

À la création, et quand on change le titre, la date, l'heure ou le lieu, le serveur compare le carton à tous ceux du même jour, dans tous les comptes. S'il décrit le même événement, il est refusé, et le client est invité à prendre le bon forfait. Deux événements qui se ressemblent sans être sûrement les mêmes sont créés, mais signalés.

**Administration > Doublons** montre chaque essai. **Autoriser ce carton** laisse ce client créer son carton : utile quand la ressemblance est un hasard. Les règles sont dans `src/doublons.ts`.

Cette protection compare ce que le client écrit : quelqu'un qui change la date ou les noms peut encore passer.

## Pour le développeur

| Migration                  | Contenu                                                       |
| -------------------------- | ------------------------------------------------------------- |
| `0012_doublons.sql`        | Essais refusés ou suspects                                    |
| `0013_alertes.sql`         | Appareils à prévenir et réponses lues                         |
| `0014_tables.sql`          | Tables d'un carton                                            |
| `0015_style.sql`           | Colonne `style` de `evenements`, en JSON, vide par défaut     |
| `0016_portrait.sql`        | Photo de la première page                                     |
| `0017_reponse_libre.sql`   | Réponses venues du lien commun                                |
| `0018_textes_forfaits.sql` | Textes des forfaits, sans montage à la main                   |
| `0019_extras.sql`          | Ancienne table des musiques et vidéos, gardée mais inutilisée |
| `0020_google.sql`          | Connexion avec un compte Google                               |
| `0021_offres.sql`          | Trois offres : Essentiel, Premium, Prestige                   |
| `0022_creations.sql`       | Musiques, vidéos et Packs Immersion                           |

Pour ajouter une palette ou une animation, inscrivez-la dans `src/style.ts` ; une écriture, dans `src/ecritures.ts` : elle apparaît dans la page, dans le Studio et chez les assistants. Un test contrôle la lisibilité de chaque palette.
