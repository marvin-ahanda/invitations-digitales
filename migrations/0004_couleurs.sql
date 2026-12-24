-- Couleurs du thème, séparées par des virgules (clés de COULEURS, src/modele.ts).
ALTER TABLE evenements ADD COLUMN couleurs TEXT NOT NULL DEFAULT '';
