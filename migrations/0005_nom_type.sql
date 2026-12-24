-- Nom donné par le client à son événement, quand il choisit « Autre » (« Départ à la retraite »).
ALTER TABLE evenements ADD COLUMN nom_type TEXT NOT NULL DEFAULT '';
