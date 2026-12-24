-- Ce que l'invité touche pour découvrir son carton (clé de src/ouvertures).
ALTER TABLE evenements ADD COLUMN ouverture TEXT NOT NULL DEFAULT 'enveloppe';
