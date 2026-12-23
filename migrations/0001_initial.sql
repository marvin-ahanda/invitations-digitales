CREATE TABLE utilisateurs (
	id INTEGER PRIMARY KEY,
	email TEXT NOT NULL UNIQUE,
	prenom TEXT NOT NULL,
	mot_de_passe TEXT NOT NULL,
	formule TEXT NOT NULL DEFAULT 'decouverte',
	cree_le INTEGER NOT NULL
);

-- Seule l'empreinte des jetons est gardée : une fuite de la base n'ouvre aucune session.
CREATE TABLE sessions (
	empreinte TEXT PRIMARY KEY,
	utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
	expire_le INTEGER NOT NULL
);
CREATE INDEX sessions_utilisateur ON sessions (utilisateur_id);

CREATE TABLE reinitialisations (
	empreinte TEXT PRIMARY KEY,
	utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
	expire_le INTEGER NOT NULL
);

CREATE TABLE evenements (
	id INTEGER PRIMARY KEY,
	utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs (id) ON DELETE CASCADE,
	code TEXT NOT NULL UNIQUE,
	type TEXT NOT NULL,
	modele TEXT NOT NULL,
	surtitre TEXT NOT NULL DEFAULT '',
	titre TEXT NOT NULL,
	phrase TEXT NOT NULL DEFAULT '',
	date TEXT NOT NULL,
	heure TEXT NOT NULL,
	fuseau TEXT NOT NULL,
	lieu TEXT NOT NULL,
	adresse TEXT NOT NULL DEFAULT '',
	lien_carte TEXT NOT NULL DEFAULT '',
	mot TEXT NOT NULL DEFAULT '',
	tenue TEXT NOT NULL DEFAULT '',
	contact TEXT NOT NULL DEFAULT '',
	limite_reponse TEXT NOT NULL DEFAULT '',
	inscription_libre INTEGER NOT NULL DEFAULT 0,
	indicatif TEXT NOT NULL,
	message_envoi TEXT NOT NULL,
	programme TEXT NOT NULL DEFAULT '[]',
	publie INTEGER NOT NULL DEFAULT 0,
	modifie_le INTEGER NOT NULL
);
CREATE INDEX evenements_utilisateur ON evenements (utilisateur_id, date);

-- Image du carton montrée par WhatsApp. En base64 : D1 rend un BLOB octet par octet, trop coûteux à relire.
CREATE TABLE apercus (
	evenement_id INTEGER PRIMARY KEY REFERENCES evenements (id) ON DELETE CASCADE,
	version INTEGER NOT NULL,
	donnees TEXT NOT NULL
);

CREATE TABLE invites (
	id INTEGER PRIMARY KEY,
	evenement_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	jeton TEXT NOT NULL UNIQUE,
	nom TEXT NOT NULL,
	telephone TEXT NOT NULL DEFAULT '',
	places INTEGER NOT NULL DEFAULT 1,
	numero_table TEXT NOT NULL DEFAULT '',
	cherche TEXT NOT NULL, -- nom, téléphone et table, sans accents ni majuscules
	reponse TEXT NOT NULL DEFAULT 'attente',
	presents INTEGER NOT NULL DEFAULT 0,
	message TEXT NOT NULL DEFAULT '',
	arrives INTEGER NOT NULL DEFAULT 0,
	envoye_le INTEGER,
	vu_le INTEGER,
	repondu_le INTEGER,
	arrive_le INTEGER
);
CREATE INDEX invites_evenement ON invites (evenement_id, nom);
