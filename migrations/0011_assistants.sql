-- Les assistants (Claude, Grok) reliés au compte administrateur : connexions OAuth, journal et demandes de confirmation.
-- Rien d'existant n'est touché. Pour revenir en arrière : supprimer les tables mcp_* et utilisateurs.desactive_le.
-- Aucun jeton n'est gardé, seulement son empreinte.

-- Les applications qui se sont présentées. Une application ne peut rien tant que l'administrateur ne l'a pas autorisée.
CREATE TABLE mcp_clients (
	id TEXT PRIMARY KEY,
	nom TEXT NOT NULL,
	-- Ses adresses de retour permises, en JSON.
	retours TEXT NOT NULL,
	cree_le INTEGER NOT NULL
);
CREATE TABLE mcp_codes (
	empreinte TEXT PRIMARY KEY,
	client_id TEXT NOT NULL,
	nom TEXT NOT NULL,
	fournisseur TEXT NOT NULL,
	utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
	retour TEXT NOT NULL,
	defi TEXT NOT NULL,
	expire_le INTEGER NOT NULL,
	utilise_le INTEGER
);
CREATE TABLE mcp_connexions (
	id INTEGER PRIMARY KEY,
	client_id TEXT NOT NULL,
	nom TEXT NOT NULL,
	-- Déduit de l'adresse de retour, que l'application ne peut pas inventer.
	fournisseur TEXT NOT NULL,
	utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
	code TEXT NOT NULL,
	acces TEXT NOT NULL UNIQUE,
	acces_expire_le INTEGER NOT NULL,
	suite TEXT NOT NULL UNIQUE,
	suite_expire_le INTEGER NOT NULL,
	-- Le jeton de renouvellement précédent : le revoir plus tard trahit une copie.
	suite_avant TEXT NOT NULL DEFAULT '',
	suite_avant_le INTEGER NOT NULL DEFAULT 0,
	cree_le INTEGER NOT NULL,
	utilise_le INTEGER,
	revoque_le INTEGER
);
CREATE INDEX mcp_connexions_avant ON mcp_connexions (suite_avant) WHERE suite_avant <> '';

CREATE TABLE mcp_journal (
	id INTEGER PRIMARY KEY,
	connexion_id INTEGER REFERENCES mcp_connexions (id) ON DELETE SET NULL,
	fournisseur TEXT NOT NULL,
	auteur TEXT NOT NULL,
	outil TEXT NOT NULL,
	-- Sans contenu de fichier, numéro ni adresse e-mail.
	parametres TEXT NOT NULL,
	ressource TEXT NOT NULL DEFAULT '',
	risque TEXT NOT NULL CHECK (risque IN ('lecture', 'modification', 'sensible')),
	resultat TEXT NOT NULL CHECK (resultat IN ('fait', 'refus', 'erreur', 'a_confirmer')),
	erreur TEXT NOT NULL DEFAULT '',
	confirmation TEXT NOT NULL DEFAULT '' CHECK (confirmation IN ('', 'demandee', 'donnee', 'refusee')),
	le INTEGER NOT NULL
);
CREATE INDEX mcp_journal_le ON mcp_journal (le);

-- Une opération sensible attend ici l'accord de l'administrateur, donné sur le site.
CREATE TABLE mcp_demandes (
	id TEXT PRIMARY KEY,
	connexion_id INTEGER NOT NULL REFERENCES mcp_connexions (id) ON DELETE CASCADE,
	outil TEXT NOT NULL,
	arguments TEXT NOT NULL,
	-- Ce qui sera fait, mot pour mot. Si la situation change entre-temps, la phrase change et l'accord ne vaut plus.
	phrase TEXT NOT NULL,
	statut TEXT NOT NULL DEFAULT 'attente' CHECK (statut IN ('attente', 'faite', 'refusee', 'echouee')),
	resultat TEXT NOT NULL DEFAULT '',
	cree_le INTEGER NOT NULL,
	expire_le INTEGER NOT NULL
);

-- Un compte désactivé ne peut plus se connecter. Ses cartons et ses données restent.
ALTER TABLE utilisateurs ADD COLUMN desactive_le INTEGER;
