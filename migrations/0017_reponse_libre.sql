-- « Serez-vous des nôtres ? » est maintenant sur tous les cartons.
-- Vaut 1 pour une personne qui a répondu par le lien commun : elle dit elle-même combien elle sera, dans la limite du forfait.
-- Rien n'est effacé. Pour revenir en arrière : supprimer la colonne.
ALTER TABLE invites ADD COLUMN libre INTEGER NOT NULL DEFAULT 0;
