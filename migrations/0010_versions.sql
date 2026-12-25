-- Le Studio de production : versions d'un carton, couverture importée, et dix étapes de production.
-- Rien n'est effacé. Pour revenir en arrière : supprimer versions, les colonnes ajoutées et commandes.production, puis
-- rendre son nom à commandes.production_avant.

CREATE TABLE versions (
	id INTEGER PRIMARY KEY,
	evenement_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	-- Son numéro dans l'histoire de ce carton : 1, 2, 3…
	numero INTEGER NOT NULL,
	statut TEXT NOT NULL
		CHECK (statut IN ('brouillon', 'envoyee', 'correction', 'acceptee', 'publiee', 'remplacee', 'abandonnee')),
	-- Textes, modèle, couleurs, couverture et galerie, en JSON (src/versions.ts).
	contenu TEXT NOT NULL,
	-- Le carton public au moment où la version a été commencée : ce que le client change ensuite n'est pas écrasé.
	base TEXT NOT NULL,
	auteur TEXT NOT NULL,
	motif TEXT NOT NULL DEFAULT '',
	-- Ce que le client a répondu.
	reponse TEXT NOT NULL DEFAULT '',
	-- Chaque changement : date, auteur, champ, image d'avant et d'après.
	etapes TEXT NOT NULL DEFAULT '[]',
	cree_le INTEGER NOT NULL,
	modifie_le INTEGER NOT NULL,
	envoye_le INTEGER,
	repondu_le INTEGER,
	publie_le INTEGER,
	UNIQUE (evenement_id, numero)
);
-- Un seul brouillon, une seule version devant le client et une seule en vigueur par carton.
CREATE UNIQUE INDEX versions_brouillon ON versions (evenement_id) WHERE statut = 'brouillon';
CREATE UNIQUE INDEX versions_presentee ON versions (evenement_id) WHERE statut IN ('envoyee', 'acceptee');
CREATE UNIQUE INDEX versions_publiee ON versions (evenement_id) WHERE statut = 'publiee';

-- Une image complète qui remplace la première page du carton, et sa taille (« 1080x1920 »).
ALTER TABLE evenements ADD COLUMN couverture_id TEXT REFERENCES fichiers (id);
ALTER TABLE evenements ADD COLUMN couverture_taille TEXT NOT NULL DEFAULT '';
-- La photo du client, découpée et posée dans un modèle. Elle remplace la table photos et photo_posee_le, gardées telles quelles.
ALTER TABLE evenements ADD COLUMN calque_id TEXT REFERENCES fichiers (id);
INSERT INTO fichiers (id, evenement_id, origine, auteur, nom, dossier, cherche, type, largeur, hauteur, poids, cree_le, mini, donnees)
	SELECT 'calque' || printf('%010d', evenement_id), evenement_id, 'admin', '', 'Photo posée', 'Photos posées', 'photo posee photos posees',
		iif(donnees LIKE 'iVBOR%', 'image/png', 'image/webp'), 1080, 1920, length(donnees) * 3 / 4, coalesce(photo_posee_le, 0), '', donnees
	FROM photos JOIN evenements e ON e.id = evenement_id;
UPDATE evenements SET calque_id = 'calque' || printf('%010d', id) WHERE id IN (SELECT evenement_id FROM photos);

-- Facultatif : sert à prévenir le client sur WhatsApp et à le retrouver.
ALTER TABLE utilisateurs ADD COLUMN telephone TEXT NOT NULL DEFAULT '';

ALTER TABLE commandes RENAME COLUMN production TO production_avant;
ALTER TABLE commandes ADD COLUMN production TEXT NOT NULL DEFAULT 'received'
	CHECK (production IN ('received', 'awaiting_assets', 'assets_received', 'in_production', 'draft_ready',
		'awaiting_client_approval', 'revision_requested', 'approved', 'published', 'completed'));
UPDATE commandes SET production = CASE production_avant WHEN 'attente' THEN 'awaiting_assets' WHEN 'recue' THEN 'assets_received'
	WHEN 'en_cours' THEN 'in_production' WHEN 'termine' THEN 'draft_ready' WHEN 'envoye' THEN 'draft_ready'
	WHEN 'valide' THEN 'published' ELSE 'received' END;
