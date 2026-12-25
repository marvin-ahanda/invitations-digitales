-- Des images dans la base : les photos de galerie des clients et, plus tard, les fichiers du propriétaire du site.
-- Rien d'existant n'est effacé. Retour en arrière : supprimer galerie_photos, fichiers et les deux colonnes galerie_*.

CREATE TABLE fichiers (
	-- Tiré au hasard : il sert d'adresse, et ne change jamais.
	id TEXT PRIMARY KEY,
	-- Le carton auquel ce fichier est rattaché. Rien pour un fichier libre de la bibliothèque.
	evenement_id INTEGER REFERENCES evenements (id) ON DELETE SET NULL,
	-- client : photo déposée par l'organisateur. admin : fichier du propriétaire du site.
	origine TEXT NOT NULL CHECK (origine IN ('client', 'admin')),
	auteur TEXT NOT NULL,
	nom TEXT NOT NULL,
	dossier TEXT NOT NULL DEFAULT '',
	-- Nom sans accents, pour la recherche.
	cherche TEXT NOT NULL,
	type TEXT NOT NULL CHECK (type IN ('image/jpeg', 'image/png', 'image/webp')),
	largeur INTEGER NOT NULL,
	hauteur INTEGER NOT NULL,
	-- En octets.
	poids INTEGER NOT NULL,
	cree_le INTEGER NOT NULL,
	archive_le INTEGER,
	-- En base64 : D1 rend un BLOB octet par octet, trop coûteux. La miniature est toujours légère.
	mini TEXT NOT NULL,
	donnees TEXT NOT NULL
);
CREATE INDEX fichiers_evenement ON fichiers (evenement_id);
CREATE INDEX fichiers_bibliotheque ON fichiers (origine, archive_le, cree_le);

-- Quatre places, pas une de plus : la base elle-même refuse la cinquième. La couverture n'en fait pas partie.
CREATE TABLE galerie_photos (
	evenement_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	position INTEGER NOT NULL CHECK (position BETWEEN 1 AND 4),
	fichier_id TEXT NOT NULL REFERENCES fichiers (id),
	PRIMARY KEY (evenement_id, position)
) WITHOUT ROWID;
CREATE INDEX galerie_photos_fichier ON galerie_photos (fichier_id);

ALTER TABLE evenements ADD COLUMN galerie_titre TEXT NOT NULL DEFAULT 'Notre galerie';
-- 1 quand le client la montre à ses invités.
ALTER TABLE evenements ADD COLUMN galerie_active INTEGER NOT NULL DEFAULT 0;

-- La galerie est comprise dans tous les forfaits qui comprennent la photo, donc dans les trois forfaits payants,
-- sans supplément. Les commandes déjà passées en profitent aussi.
UPDATE forfaits SET contenu = json_insert(contenu, '$.droits[#]', 'galerie')
	WHERE contenu -> '$.droits' LIKE '%"photo"%' AND contenu -> '$.droits' NOT LIKE '%"galerie"%';
UPDATE forfaits SET contenu = json_insert(contenu, '$.points[#]', 'Galerie de 4 photos sur le carton') WHERE code = 'essentiel';
UPDATE commandes SET contenu = json_insert(contenu, '$.droits[#]', 'galerie')
	WHERE contenu -> '$.droits' LIKE '%"photo"%' AND contenu -> '$.droits' NOT LIKE '%"galerie"%';
UPDATE evenements SET droits = json_insert(droits, '$[#]', 'galerie')
	WHERE droits LIKE '%"photo"%' AND droits NOT LIKE '%"galerie"%';
