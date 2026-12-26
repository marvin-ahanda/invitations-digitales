-- La photo que le client choisit lui-même pour la première page de son carton.
-- Rien n'est effacé. Pour revenir en arrière : supprimer les quatre colonnes et l'index.

-- Sa photo, la silhouette de la personne, et où elle se trouve sur l'image, en JSON (src/premiere/cadrage.ts).
ALTER TABLE evenements ADD COLUMN portrait_id TEXT REFERENCES fichiers (id);
ALTER TABLE evenements ADD COLUMN silhouette_id TEXT REFERENCES fichiers (id);
ALTER TABLE evenements ADD COLUMN cadrage TEXT NOT NULL DEFAULT '';
-- Une photo choisie avant que le carton soit enregistré appartient à son compte. Ensuite, elle suit le carton.
ALTER TABLE fichiers ADD COLUMN utilisateur_id INTEGER REFERENCES utilisateurs (id) ON DELETE CASCADE;
CREATE INDEX fichiers_en_attente ON fichiers (utilisateur_id) WHERE utilisateur_id IS NOT NULL;
