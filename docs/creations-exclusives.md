# Créations exclusives : musique, vidéo et Pack Immersion

Trois prestations réalisées à la main par l'administrateur, avec ses propres outils. Elles se commandent **avec ou sans carton**.

**Aucun fichier audio ou vidéo ne passe par le site.** Le client envoie ses photos et vidéos sur WhatsApp, et y reçoit l'aperçu puis la version finale. Le site garde la demande, le devis, le paiement, l'avancement et les échanges.

## Côté client

1. **La rubrique** « Nos créations exclusives » est sur l'accueil et à l'adresse `/creations`. Chaque prestation a sa page.
2. **Le formulaire** se remplit par étapes et se garde tout seul sur l'appareil. Envoyer une demande n'engage à rien et demande un compte.
3. **Mes créations** (`/mes-creations`) montre chaque commande : devis à accepter ou refuser, paiement, reçu, avancement, avis sur l'aperçu, corrections et messages.

Le **Pack Immersion** crée une seule commande, avec deux demandes et deux productions qui avancent chacune à son rythme.

## Côté administrateur

**Administration > Créations exclusives** : trois vues (musique, vidéo, packs), les indicateurs, le chiffre d'affaires de chaque prestation, les filtres et un export CSV.

La fiche d'une commande mène toute la production :

- **Devis.** Une ligne par élément, le nombre de corrections comprises, un commentaire et une date. Un devis accepté ne change plus : une révision ne le remplace que si le client l'accepte à son tour.
- **Paiement.** En ligne quand SasPay est branché, sinon noté à la main. Une commande n'est jamais payée sur la seule foi du navigateur.
- **Production.** Étapes, état des fichiers du client et notes internes, que le client ne voit jamais.
- **Aperçus et livraison.** Envoyez le fichier sur WhatsApp avec le message préparé, puis notez l'envoi (V1, V2…) sur la fiche. La version finale demande un format et une commande entièrement payée.
- **Corrections.** Celles du devis sont prises d'office. Au-delà : acceptées sans supplément, renvoyées vers un devis révisé, ou non retenues.
- **Remboursement.** Faites-le d'abord, puis notez-le. Rendue en entier avant la livraison, la commande s'arrête.

**Prix et exemples** règle les prix de départ, ce qui est proposé, les images des styles et les exemples de réalisations. Un exemple est un **lien** : une vidéo YouTube se joue sur le site, un autre lien s'ouvre dans son application. Sans exemple, la page n'en montre pas.

## Pour le développeur

| Fichier                      | Contenu                                                      |
| ---------------------------- | ------------------------------------------------------------ |
| `src/creations/offres.ts`    | Les prestations, les questions, les étapes et les prix       |
| `src/creations/base.ts`      | Toutes les règles : devis, paiement, production, corrections |
| `src/creations/brief.ts`     | Lit et contrôle une demande                                  |
| `src/creations/paiement.ts`  | Paiement et confirmation SasPay                              |
| `src/creations/avis.ts`      | Notifications, e-mails et messages WhatsApp préparés         |
| `src/creations/catalogue.ts` | Exemples et images de style                                  |
| `src/creations/liste.ts`     | Liste, filtres, indicateurs et ventes                        |
| `src/creations/public.tsx`   | Pages publiques et formulaires                               |
| `src/creations/client.tsx`   | « Mes créations »                                            |
| `src/creations/admin.tsx`    | Administration                                               |
| `src/mcp/creations.ts`       | Outils des assistants                                        |

Tables, dans `migrations/0022_creations.sql` : `creations` (la commande et la copie du prix accepté), `creation_taches` (une production par prestation), `creation_devis`, `creation_paiements`, `creation_versions`, `creation_corrections`, `creation_journal`, `creation_exemples` et `creation_styles`.

L'état du paiement et l'étape de production sont deux colonnes indépendantes. Chaque changement passe par `src/creations/base.ts`, qui le note dans le journal.
