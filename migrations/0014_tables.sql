-- Plan de table. L'invité garde le nom de sa table dans invites.numero_table, comme avant : listes, export et cartons
-- continuent de le lire. Pour revenir en arrière : supprimer la table plan_tables et la colonne tables_visibles.
CREATE TABLE plan_tables (
	id INTEGER PRIMARY KEY,
	evenement_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	nom TEXT NOT NULL COLLATE NOCASE,
	places INTEGER NOT NULL,
	-- 1 : le placement automatique ne la remplit pas (table d'honneur).
	reservee INTEGER NOT NULL DEFAULT 0,
	UNIQUE (evenement_id, nom)
);
-- 1 : chaque invité présent lit sa table sur son carton.
ALTER TABLE evenements ADD COLUMN tables_visibles INTEGER NOT NULL DEFAULT 1;
