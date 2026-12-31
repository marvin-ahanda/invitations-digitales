# Piloter le site avec Claude ou Grok

Un assistant relié peut chercher une commande, préparer un carton, poser une couverture ou faire vos comptes. Seul le compte administrateur principal peut le relier. L'écran **Administration > Assistants IA** réunit l'adresse à copier, les connexions, les demandes à approuver et le journal.

Adresse du serveur : `https://VOTRE-SITE/mcp`

## Relier Claude

1. Connectez-vous d'abord au site avec votre compte administrateur.
2. Ouvrez [les connecteurs de Claude](https://claude.ai/customize/connectors), touchez **Add**, puis **Add custom connector**.
3. Collez l'adresse, donnez un nom, puis validez.
4. Touchez **Connect**. Le site s'ouvre : touchez **Autoriser Claude**.
5. Dans une conversation, activez le connecteur.

Il n'y a aucune clé à copier. L'offre gratuite de Claude accepte un seul connecteur personnalisé. Aide officielle : [ajouter un connecteur](https://claude.com/docs/connectors/custom/remote-mcp).

## Relier Grok

1. Connectez-vous au site avec votre compte administrateur.
2. Ouvrez [les connecteurs de Grok](https://grok.com/connectors), puis **New Connector** et **Custom**.
3. Collez l'adresse. Si Grok demande un « OAuth Client ID », écrivez `carton` et laissez le secret vide.
4. Le site s'ouvre : touchez **Autoriser Grok**.

Les connecteurs personnalisés peuvent dépendre de votre abonnement Grok. Aide officielle : [connecteurs de Grok](https://docs.grok.com/grok/connectors).

Si le site répond que l'adresse de retour n'est pas permise, l'assistant passe par un site inconnu. N'ajoutez ce site dans **Assistants IA > Un assistant est refusé ?** que si vous le reconnaissez.

## Exemples de demandes

- « Quelles productions sont à faire aujourd'hui ? »
- « Montre-moi la commande CT-00012 et ce qui lui manque. »
- « Prends le dernier fichier importé et pose-le en couverture de CT-00012. »
- « Ajoute les photos Awa 1 à Awa 4 à la galerie de CT-00012, dans cet ordre. »
- « Remets la couverture d'avant. »
- « Change le lieu de CT-00012 pour le Palais des Congrès, puis envoie-le au client pour validation. »
- « Prépare le message WhatsApp à envoyer à ce client. »
- « Quels clients ont demandé une correction, et laquelle ? »
- « Importe ces vingt invités dans CT-00012. »
- « Combien ai-je encaissé ce mois-ci, par forfait ? »
- « Mets CT-00012 en vert sauge, écriture Plume, avec des pétales. »
- « Remonte la galerie juste après le mot aux invités. »
- « Qui n'a pas encore de table au mariage CT-00012 ? »
- « Y a-t-il des essais de cartons en double cette semaine ? »
- « Quelles musiques et vidéos sont à faire, et que veulent les clients ? »
- « J'ai envoyé la chanson d'Awa sur WhatsApp en MP3, note la livraison. »
- « Prépare un devis de 10 000 FCFA pour la vidéo CR-7KM4QX, avec deux corrections. » Vous approuvez ensuite sur le site.
- « Note que CT-00012 a payé 7 000 FCFA. » Vous approuvez ensuite sur le site.

### Donner une image à l'assistant

Passez par **Administration > Bibliothèque** : importez l'image, donnez-lui un nom clair, puis citez ce nom. L'assistant peut aussi prendre une image à une adresse https publique, si elle pèse moins de 900 Ko. Une image jointe dans la conversation ne lui est pas toujours transmise en entier.

## Ce qui demande votre accord

L'assistant prépare l'opération et vous donne un lien. Rien n'est fait tant que vous n'avez pas touché **Approuver** sur le site. L'assistant ne peut pas approuver à votre place. Une demande s'éteint après 24 heures, ou si la situation a changé entre-temps.

- supprimer un invité ou un fichier ;
- désactiver un compte client ;
- noter un paiement ou un remboursement, offrir un forfait, proposer un devis ;
- pour une musique ou une vidéo : envoyer un devis, noter un aperçu ou une livraison, répondre à une correction, annuler, noter un paiement ou un remboursement ;
- changer un tarif ou un réglage ;
- permettre à un client de créer un carton refusé comme doublon ;
- publier sur un carton déjà partagé, ou sans la réponse du client sur le site.

Tout changement de carton va d'abord dans un brouillon. Les limites des forfaits s'appliquent aussi à l'assistant.

## Les 73 outils

L = lecture, M = modification directe, A = votre accord est demandé.

### Clients, commandes, ventes et tarifs

| Outil                     | Rôle                                                |     |
| ------------------------- | --------------------------------------------------- | --- |
| `search_clients`          | Chercher un client                                  | L   |
| `get_client`              | Profil d'un client                                  | L   |
| `get_client_history`      | Historique d'un client                              | L   |
| `update_client`           | Modifier un client                                  | M   |
| `set_client_access`       | Désactiver ou réactiver un compte                   | A   |
| `search_orders`           | Chercher des commandes                              | L   |
| `get_order`               | Consulter une commande                              | L   |
| `get_order_history`       | Historique d'une commande                           | L   |
| `update_order`            | Changer le nombre d'invités                         | M   |
| `set_order_status`        | Changer l'étape de production                       | M   |
| `add_internal_note`       | Ajouter une note interne                            | M   |
| `prepare_client_message`  | Préparer un message pour le client                  | L   |
| `list_payments`           | Consulter les paiements                             | L   |
| `record_payment`          | Noter un paiement reçu                              | A   |
| `refund_payment`          | Noter un remboursement                              | A   |
| `offer_plan`              | Offrir un forfait                                   | A   |
| `propose_quote`           | Proposer un devis                                   | A   |
| `list_media_orders`       | Musiques et vidéos commandées                       | L   |
| `get_media_order`         | Consulter une musique ou une vidéo                  | L   |
| `send_media_quote`        | Envoyer un devis de musique ou de vidéo             | A   |
| `update_media_order`      | Faire avancer une musique ou une vidéo              | A   |
| `record_media_delivery`   | Noter un aperçu ou une livraison                    | A   |
| `answer_media_correction` | Répondre à une demande de correction                | A   |
| `add_media_note`          | Note interne sur une musique ou une vidéo           | M   |
| `record_media_payment`    | Noter le paiement d'une musique ou d'une vidéo      | A   |
| `refund_media_payment`    | Noter le remboursement d'une musique ou d'une vidéo | A   |
| `get_sales_report`        | Rapport des ventes et statistiques                  | L   |
| `export_csv`              | Préparer un export CSV                              | L   |
| `list_plans`              | Consulter les tarifs                                | L   |
| `update_plan`             | Modifier un tarif                                   | A   |
| `get_settings`            | Consulter les réglages                              | L   |
| `update_settings`         | Modifier les réglages                               | A   |
| `list_duplicate_attempts` | Voir les cartons en double                          | L   |
| `resolve_duplicate`       | Trancher un carton en double                        | A   |

### Cartons, couvertures, galeries, fichiers et production

| Outil                      | Rôle                                     |     |
| -------------------------- | ---------------------------------------- | --- |
| `search_invitations`       | Chercher un carton                       | L   |
| `get_invitation`           | Consulter un carton                      | L   |
| `list_invitation_options`  | Pages, ouvertures et styles              | L   |
| `update_invitation`        | Modifier un carton                       | M   |
| `update_invitation_style`  | Style, polices, grand titre, témoignages | M   |
| `create_draft`             | Créer une version de travail             | M   |
| `preview_invitation`       | Prévisualiser un carton                  | L   |
| `list_versions`            | Versions d'un carton                     | L   |
| `restore_version`          | Reprendre une ancienne version           | M   |
| `discard_draft`            | Abandonner le brouillon                  | M   |
| `send_for_validation`      | Envoyer au client pour validation        | M   |
| `publish_version`          | Publier la version présentée             | A   |
| `get_invitation_cover`     | Consulter la couverture                  | L   |
| `replace_invitation_cover` | Remplacer la couverture                  | M   |
| `restore_invitation_cover` | Remettre une ancienne couverture         | M   |
| `get_invitation_gallery`   | Consulter la galerie                     | L   |
| `add_gallery_photo`        | Ajouter des photos à la galerie          | M   |
| `replace_gallery_photo`    | Remplacer une photo de galerie           | M   |
| `remove_gallery_photo`     | Retirer une photo de galerie             | M   |
| `reorder_gallery_photos`   | Changer l'ordre de la galerie            | M   |
| `update_gallery_title`     | Titre et affichage de la galerie         | M   |
| `search_admin_assets`      | Chercher un fichier                      | L   |
| `get_admin_asset`          | Consulter un fichier                     | L   |
| `upload_admin_asset`       | Ajouter un fichier                       | M   |
| `update_admin_asset`       | Ranger un fichier                        | M   |
| `delete_admin_asset`       | Supprimer un fichier                     | A   |
| `get_received_files`       | Fichiers d'une commande                  | L   |
| `list_correction_requests` | Demandes de correction                   | L   |

### Invités

| Outil                | Rôle                          |     |
| -------------------- | ----------------------------- | --- |
| `search_guests`      | Chercher des invités          | L   |
| `get_rsvp_summary`   | Suivi des réponses            | L   |
| `get_seating_plan`   | Consulter le plan de table    | L   |
| `add_guest`          | Ajouter un invité             | M   |
| `update_guest`       | Modifier un invité            | M   |
| `delete_guest`       | Supprimer un invité           | A   |
| `import_guests`      | Importer une liste d'invités  | M   |
| `export_guests`      | Exporter la liste des invités | L   |
| `get_guest_qr_codes` | QR codes des invités          | L   |

### Suivi

| Outil                | Rôle                        |     |
| -------------------- | --------------------------- | --- |
| `get_confirmation`   | Suivre une demande d'accord | L   |
| `list_assistant_log` | Journal des assistants      | L   |

`publish_version`, `set_client_access`, `resolve_duplicate`, `send_media_quote` et `update_media_order` ne demandent votre accord que dans les cas cités plus haut.

**Ce qui n'existe pas :** codes promotionnels, suppression d'un compte client, envoi automatique de messages WhatsApp, envoi d'une musique ou d'une vidéo (l'administrateur l'envoie lui-même), remboursement chez SasPay (il se fait chez SasPay, puis se note ici). Les rôles d'administrateur ne se changent jamais par un assistant.

## Sécurité

- **Connexion :** OAuth 2.1 avec PKCE. Le jeton dure une heure et se renouvelle pendant 60 jours. La base n'en garde qu'une empreinte.
- **Contrôle à chaque appel :** jeton valable, connexion non coupée, compte toujours administrateur principal.
- **Couper :** le bouton **Couper** agit tout de suite et annule les demandes en attente.
- **Vol :** un code ou un ancien jeton présenté deux fois ferme la connexion.
- **Journal :** outil, paramètres, commande, date, résultat, risque et accord. Les coordonnées, les listes d'invités et les contenus de fichiers y sont masqués.
- **Limite :** 120 appels par minute et par connexion.
- **Vie privée :** ce que l'assistant lit est transmis à son fournisseur (Anthropic ou xAI). Les téléphones des invités ne sont donnés que sur demande expresse.

## Pour le développeur

`src/mcp/serveur.ts` est la porte, `src/mcp/actions.ts` contrôle, demande l'accord et note. Les outils sont dans `clients.ts`, `cartons.ts` et `invites.ts`. Ils appellent les mêmes fonctions que les écrans du site, jamais du SQL libre. Pour ajouter un outil, écrivez-le avec `outil(...)` ; s'il est sensible, `confirmer` rend la phrase à approuver. Ajoutez-le aussi à la liste ci-dessus : un test le vérifie.
