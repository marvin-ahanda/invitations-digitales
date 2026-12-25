-- Le style propre à un carton (src/style.ts), en JSON. Vide : celui du modèle.
-- Pour revenir en arrière : supprimer cette colonne, les cartons reprennent le style de leur modèle.
ALTER TABLE evenements ADD COLUMN style TEXT NOT NULL DEFAULT '';
