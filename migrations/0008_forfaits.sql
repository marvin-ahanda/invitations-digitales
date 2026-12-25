-- Un forfait par événement, payé une seule fois, selon le nombre d'invités. Rien d'existant n'est effacé :
-- les événements déjà créés gardent leurs limites et leurs fonctions, sans rien à payer.

-- La grille officielle, réglée dans Administration > Tarifs. contenu : { points, droits, photos, corrections }.
CREATE TABLE forfaits (
	id INTEGER PRIMARY KEY,
	code TEXT NOT NULL UNIQUE,
	nom TEXT NOT NULL,
	min_invites INTEGER NOT NULL CHECK (min_invites >= 1),
	max_invites INTEGER NOT NULL CHECK (max_invites >= min_invites),
	prix INTEGER NOT NULL CHECK (prix >= 0),
	contenu TEXT NOT NULL CHECK (json_valid(contenu)),
	actif INTEGER NOT NULL DEFAULT 1,
	ordre INTEGER NOT NULL,
	cree_le INTEGER NOT NULL,
	modifie_le INTEGER NOT NULL
);
INSERT INTO forfaits (code, nom, min_invites, max_invites, prix, ordre, cree_le, modifie_le, contenu) VALUES
('decouverte', 'Découverte', 1, 25, 0, 1, unixepoch() * 1000, unixepoch() * 1000, '{"points":["Tous les modèles standards","Vos textes, vos couleurs, votre ouverture","Partage par lien et WhatsApp","Un carton commun pour tous les invités"],"droits":[],"photos":0,"corrections":0}'),
('essentiel', 'Essentiel', 26, 80, 7000, 2, unixepoch() * 1000, unixepoch() * 1000, '{"points":["Tout le forfait Découverte","Votre photo sur le carton, montée par un graphiste","1 correction du montage","Carton sans filigrane","Liste des invités","Suivi simple des réponses"],"droits":["photo","sans_filigrane","liste","rsvp"],"photos":1,"corrections":1}'),
('premium', 'Premium', 81, 200, 16000, 3, unixepoch() * 1000, unixepoch() * 1000, '{"points":["Tout le forfait Essentiel","Personnalisation graphique avancée","Jusqu''à 2 photos sur le carton","2 corrections du montage","QR code de l''événement","Tables, filtres et relances","Import et export de la liste (CSV, Excel)","Tableau de suivi des réponses"],"droits":["photo","sans_filigrane","liste","rsvp","gestion_avancee","import_export","suivi_rsvp","qr_evenement"],"photos":2,"corrections":2}'),
('ultra', 'Ultra Premium', 201, 1000, 20000, 4, unixepoch() * 1000, unixepoch() * 1000, '{"points":["Tout le forfait Premium","Personnalisation graphique prioritaire","Jusqu''à 2 photos sur le carton","3 corrections du montage","Un QR code pour chaque invité","Gestion des accompagnateurs","Tableau de bord avancé","Contrôle des entrées par QR code","Export des données et des statistiques","Assistance prioritaire"],"droits":["photo","sans_filigrane","liste","rsvp","gestion_avancee","import_export","suivi_rsvp","qr_evenement","accompagnateurs","qr_invites","entree","statistiques","priorite"],"photos":2,"corrections":3}');

-- Une commande par événement. Elle lui survit : c'est la trace des paiements. Le forfait en vigueur y est copié
-- au moment de l'achat : changer la grille ne change rien à ce qui est déjà payé.
CREATE TABLE commandes (
	id INTEGER PRIMARY KEY,
	evenement_id INTEGER UNIQUE REFERENCES evenements (id) ON DELETE SET NULL,
	utilisateur_id INTEGER REFERENCES utilisateurs (id) ON DELETE SET NULL,
	titre TEXT NOT NULL DEFAULT '',
	-- Nombre annoncé par le client : il détermine le forfait à prendre.
	nombre_invites INTEGER NOT NULL CHECK (nombre_invites >= 1),
	forfait_id INTEGER REFERENCES forfaits (id),
	forfait_code TEXT NOT NULL,
	forfait_nom TEXT NOT NULL,
	capacite INTEGER NOT NULL,
	prix INTEGER NOT NULL,
	devise TEXT NOT NULL DEFAULT 'XAF',
	contenu TEXT NOT NULL,
	-- Reçu, moins ce qui a été remboursé.
	paye INTEGER NOT NULL DEFAULT 0,
	rembourse INTEGER NOT NULL DEFAULT 0,
	paiement TEXT NOT NULL DEFAULT 'unpaid'
		CHECK (paiement IN ('unpaid', 'pending', 'partially_paid', 'paid', 'failed', 'refunded', 'partially_refunded')),
	-- Le montage de la photo, sans lien avec le paiement.
	production TEXT NOT NULL DEFAULT ''
		CHECK (production IN ('', 'attente', 'recue', 'en_cours', 'termine', 'envoye', 'valide')),
	-- Corrections déjà demandées.
	corrections INTEGER NOT NULL DEFAULT 0,
	-- Au-delà de la grille : le forfait sur mesure proposé par le propriétaire du site.
	devis TEXT,
	cree_le INTEGER NOT NULL,
	modifie_le INTEGER NOT NULL
);
CREATE INDEX commandes_utilisateur ON commandes (utilisateur_id);

CREATE TABLE transactions (
	id INTEGER PRIMARY KEY,
	reference TEXT NOT NULL UNIQUE,
	commande_id INTEGER NOT NULL REFERENCES commandes (id),
	nature TEXT NOT NULL CHECK (nature IN ('acompte', 'total', 'solde', 'complement')),
	montant INTEGER NOT NULL CHECK (montant > 0),
	devise TEXT NOT NULL DEFAULT 'XAF',
	statut TEXT NOT NULL DEFAULT 'pending'
		CHECK (statut IN ('pending', 'paid', 'failed', 'refunded', 'partially_refunded')),
	rembourse INTEGER NOT NULL DEFAULT 0,
	-- saspay, ou manuel quand le propriétaire du site confirme lui-même.
	prestataire TEXT NOT NULL,
	session TEXT NOT NULL DEFAULT '',
	adresse TEXT NOT NULL DEFAULT '',
	transaction_externe TEXT NOT NULL DEFAULT '',
	-- Le forfait acheté, copié à l'ouverture du paiement. Vide pour un solde.
	forfait TEXT,
	cree_le INTEGER NOT NULL,
	confirme_le INTEGER
);
CREATE INDEX transactions_commande ON transactions (commande_id);
CREATE INDEX transactions_attente ON transactions (cree_le) WHERE statut = 'pending';

-- Paiements, changements de forfait, étapes du montage, corrections demandées et notes du propriétaire du site.
CREATE TABLE historique (
	id INTEGER PRIMARY KEY,
	commande_id INTEGER NOT NULL REFERENCES commandes (id),
	auteur TEXT NOT NULL,
	action TEXT NOT NULL,
	detail TEXT NOT NULL DEFAULT '',
	-- Jamais montrée au client.
	note TEXT NOT NULL DEFAULT '',
	le INTEGER NOT NULL
);
CREATE INDEX historique_commande ON historique (commande_id);

-- Copie de la commande, pour que chaque page connaisse ses droits et ses limites sans autre lecture.
ALTER TABLE evenements ADD COLUMN capacite INTEGER NOT NULL DEFAULT 25;
ALTER TABLE evenements ADD COLUMN droits TEXT NOT NULL DEFAULT '[]';

-- Les événements d'avant la grille : 2 000 invités en formule Pro, 50 sinon, comme promis à leur création.
INSERT INTO commandes (evenement_id, utilisateur_id, titre, nombre_invites, forfait_code, forfait_nom, capacite, prix, contenu, paiement, production, cree_le, modifie_le)
SELECT e.id, u.id, e.titre, MAX(1, (SELECT COALESCE(SUM(places), 0) FROM invites WHERE evenement_id = e.id)),
	'acquis', iif(formule = 'pro', 'Pro', 'Ancienne formule'), iif(formule = 'pro', 2000, 50), 0,
	iif(formule = 'pro' OR photo_payee_le IS NOT NULL OR photo_posee_le IS NOT NULL, f.contenu,
		json_set(f.contenu, '$.photos', 0, '$.corrections', 0, '$.droits',
			json('["liste","rsvp","gestion_avancee","import_export","suivi_rsvp","qr_evenement","accompagnateurs","qr_invites","entree","statistiques"]'))),
	'paid', CASE WHEN photo_posee_le IS NOT NULL THEN 'valide' WHEN photo_demandee_le IS NOT NULL OR photo_payee_le IS NOT NULL THEN 'attente' ELSE '' END,
	unixepoch() * 1000, unixepoch() * 1000
FROM evenements e JOIN utilisateurs u ON u.id = e.utilisateur_id JOIN forfaits f ON f.code = 'ultra';
UPDATE evenements SET capacite = (SELECT capacite FROM commandes WHERE evenement_id = evenements.id),
	droits = (SELECT contenu -> '$.droits' FROM commandes WHERE evenement_id = evenements.id);

-- Pour reconnaître une personne déjà dans la liste : son nom sans accents, son numéro au format international.
ALTER TABLE invites ADD COLUMN cle_nom TEXT NOT NULL DEFAULT '';
ALTER TABLE invites ADD COLUMN cle_tel TEXT NOT NULL DEFAULT '';
UPDATE invites SET
	cle_nom = trim(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(replace(lower(nom),
		'é', 'e'), 'è', 'e'), 'ê', 'e'), 'ë', 'e'), 'à', 'a'), 'â', 'a'), 'ç', 'c'), 'ï', 'i'), 'î', 'i'), 'ô', 'o'), 'ö', 'o'), 'É', 'e'), 'ù', 'u'), 'û', 'u')),
	cle_tel = replace(replace(replace(replace(replace(replace(telephone, ' ', ''), '.', ''), '-', ''), '(', ''), ')', ''), '+', '');
UPDATE invites SET cle_tel = (SELECT indicatif FROM evenements WHERE id = evenement_id) || cle_tel
	WHERE cle_tel <> '' AND telephone NOT LIKE '+%' AND length(cle_tel) <= 9;
