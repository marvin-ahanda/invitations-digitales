-- Le propriétaire du site. Aucune page ne donne ce droit : il se pose dans la base (voir le README).
ALTER TABLE utilisateurs ADD COLUMN admin INTEGER NOT NULL DEFAULT 0;

-- Pour chercher sans tenir compte des accents ni des majuscules, comme dans les invités.
ALTER TABLE utilisateurs ADD COLUMN cherche TEXT NOT NULL DEFAULT ''; -- prénom et adresse
ALTER TABLE evenements ADD COLUMN cherche TEXT NOT NULL DEFAULT ''; -- titre et lieu
UPDATE utilisateurs SET cherche = lower(prenom || ' ' || email);
UPDATE evenements SET cherche = lower(titre || ' ' || lieu);
