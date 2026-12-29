-- Accès offerts par le propriétaire du site à des adresses e-mail, avec ou sans compte : le forfait le plus complet pour
-- chacun de leurs cartons, et leur code promo. Une adresse sans compte le reçoit à son inscription.
CREATE TABLE offerts (
	email TEXT PRIMARY KEY,
	auteur TEXT NOT NULL,
	le INTEGER NOT NULL
);
INSERT INTO offerts SELECT email, '', unixepoch() * 1000 FROM utilisateurs WHERE formule = 'pro';

-- Les comptes déjà ouverts ce jour-là créent leur code promo sans avoir payé de forfait.
ALTER TABLE utilisateurs ADD COLUMN promo_permis INTEGER NOT NULL DEFAULT 0;
UPDATE utilisateurs SET promo_permis = 1;
