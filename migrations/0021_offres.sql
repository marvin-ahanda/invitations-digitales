-- Trois offres : Essentiel jusqu'à 60 invités, Premium jusqu'à 100, Prestige sans limite. Le forfait gratuit n'est plus
-- proposé : on compose son carton sans payer, et on prend un forfait pour le publier.
-- Rien n'est effacé, et les commandes passées gardent leur forfait, leur prix et leurs fonctions : elles en ont la copie.
-- Pour revenir en arrière : Administration > Tarifs, ou remettre les valeurs de 0008 et 0018.
UPDATE forfaits SET actif = 0, modifie_le = unixepoch() * 1000 WHERE code = 'decouverte';
UPDATE forfaits SET nom = 'Essentiel', min_invites = 1, max_invites = 60, prix = 7000, actif = 1, modifie_le = unixepoch() * 1000,
	contenu = '{"accroche":"Tout pour inviter avec élégance","points":["Votre photo en première page, détourée pour vous","Galerie de 4 photos sur le carton","Onze ouvertures, vos couleurs, votre écriture","Carton sans filigrane","Un lien au nom de chaque invité, prêt pour WhatsApp","Vos contacts du téléphone ajoutés à la liste","Réponses en direct, avec une alerte à chacune","QR code de l''événement, à imprimer"],"droits":["photo","galerie","sans_filigrane","liste","qr_evenement"],"photos":1,"corrections":1}'
	WHERE code = 'essentiel';
UPDATE forfaits SET nom = 'Premium', min_invites = 61, max_invites = 100, prix = 10000, actif = 1, modifie_le = unixepoch() * 1000,
	contenu = '{"accroche":"Tout pour organiser sans stress","points":["Tout le forfait Essentiel","Plan de table à composer du doigt","Couples et familles sur une même invitation","Tableau de suivi : qui a ouvert, qui a répondu","Filtres et relances de ceux qui tardent","Liste importée d''Excel, et exportée"],"droits":["photo","galerie","sans_filigrane","liste","qr_evenement","gestion_avancee","accompagnateurs","suivi_rsvp","import_export"],"photos":2,"corrections":2}'
	WHERE code = 'premium';
UPDATE forfaits SET nom = 'Prestige', min_invites = 101, max_invites = 100000, prix = 16500, actif = 1, modifie_le = unixepoch() * 1000,
	contenu = '{"accroche":"Tout pour recevoir en grand","points":["Tout le forfait Premium","Invités illimités, sans supplément","Un QR code personnel pour chaque invité","Contrôle des entrées à la porte, au téléphone","Arrivées suivies en direct le jour J","Tableau de bord avancé et statistiques","Assistance prioritaire"],"droits":["photo","galerie","sans_filigrane","liste","qr_evenement","gestion_avancee","accompagnateurs","suivi_rsvp","import_export","qr_invites","entree","statistiques","priorite"],"photos":2,"corrections":3}'
	WHERE code = 'ultra';
