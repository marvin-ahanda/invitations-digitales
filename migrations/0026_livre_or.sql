-- Le livre d'or : après la fête, les invités qui sont venus laissent un mot. Compris dans le forfait Prestige.
-- Rien d'existant n'est effacé. Retour en arrière : supprimer livre_or, les deux colonnes et le droit « livre_or ».

CREATE TABLE livre_or (
	id INTEGER PRIMARY KEY,
	evenement_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	-- Le mot reste dans le livre même si l'invité est retiré de la liste.
	invite_id INTEGER REFERENCES invites (id) ON DELETE SET NULL,
	signature TEXT NOT NULL,
	texte TEXT NOT NULL,
	-- 1 : l'organisateur l'a écarté du livre.
	masque INTEGER NOT NULL DEFAULT 0,
	-- 1 : l'organisateur le montre à tous sur le carton.
	montre INTEGER NOT NULL DEFAULT 0,
	cree_le INTEGER NOT NULL
);
CREATE INDEX livre_or_evenement ON livre_or (evenement_id, id);
CREATE INDEX livre_or_invite ON livre_or (invite_id);

-- L'organisateur a ouvert le livre sans attendre le lendemain.
ALTER TABLE evenements ADD COLUMN livre_ouvert_le INTEGER;
-- Le remerciement est parti vers cet invité.
ALTER TABLE invites ADD COLUMN merci_le INTEGER;

-- Le forfait le plus complet le comprend, sans supplément. Ceux qui l'ont déjà en profitent aussi.
UPDATE forfaits SET contenu = json_insert(contenu, '$.droits[#]', 'livre_or')
	WHERE contenu -> '$.droits' LIKE '%"statistiques"%' AND contenu -> '$.droits' NOT LIKE '%"livre_or"%';
UPDATE forfaits SET contenu = json_insert(contenu, '$.points[#]', 'Livre d''or : les mots de vos invités après la fête, à garder et à imprimer') WHERE code = 'ultra';
UPDATE commandes SET contenu = json_insert(contenu, '$.droits[#]', 'livre_or')
	WHERE contenu -> '$.droits' LIKE '%"statistiques"%' AND contenu -> '$.droits' NOT LIKE '%"livre_or"%';
UPDATE evenements SET droits = json_insert(droits, '$[#]', 'livre_or')
	WHERE droits LIKE '%"statistiques"%' AND droits NOT LIKE '%"livre_or"%';
