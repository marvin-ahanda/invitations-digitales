-- Âge ou nombre d'années, que les affiches montrent en grand (« 30 ans »). 0 quand le client ne le dit pas.
ALTER TABLE evenements ADD COLUMN age INTEGER NOT NULL DEFAULT 0;

-- La photo du client sur une affiche, option payante : demandée, payée, puis posée par le propriétaire du site.
ALTER TABLE evenements ADD COLUMN photo_demandee_le INTEGER;
ALTER TABLE evenements ADD COLUMN photo_payee_le INTEGER;
ALTER TABLE evenements ADD COLUMN photo_posee_le INTEGER;
-- L'affiche pour laquelle elle a été cadrée : sur une autre, elle ne tomberait pas au bon endroit.
ALTER TABLE evenements ADD COLUMN photo_modele TEXT NOT NULL DEFAULT '';

-- Un calque transparent à la taille du carton, en base64 comme les aperçus.
CREATE TABLE photos (
	evenement_id INTEGER PRIMARY KEY REFERENCES evenements (id) ON DELETE CASCADE,
	donnees TEXT NOT NULL
);

-- Ce que le propriétaire du site règle depuis l'administration : prix de la photo, moyens de paiement.
CREATE TABLE reglages (
	cle TEXT PRIMARY KEY,
	valeur TEXT NOT NULL
);
