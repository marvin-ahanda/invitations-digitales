-- Un événement n'a qu'un carton : les essais refusés, ceux qui se ressemblent sans certitude, et les exceptions
-- accordées par le propriétaire du site. Rien d'existant n'est touché, et les cartons déjà créés restent.
-- Pour revenir en arrière : supprimer la table doublons et l'index evenements_date.
CREATE TABLE doublons (
	id INTEGER PRIMARY KEY,
	-- Le compte qui a essayé, et le carton qui existait déjà.
	utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
	autre_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	-- Ce qui a été saisi.
	titre TEXT NOT NULL,
	date TEXT NOT NULL,
	heure TEXT NOT NULL,
	lieu TEXT NOT NULL,
	raison TEXT NOT NULL,
	-- suspect : le carton a été créé, mais il ressemble à un autre. autorise : ce compte peut le créer.
	statut TEXT NOT NULL CHECK (statut IN ('refuse', 'suspect', 'autorise', 'vu')),
	essais INTEGER NOT NULL DEFAULT 1,
	le INTEGER NOT NULL,
	UNIQUE (utilisateur_id, autre_id)
);
CREATE INDEX doublons_le ON doublons (le);
CREATE INDEX evenements_date ON evenements (date);
