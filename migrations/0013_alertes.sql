-- Prévenir l'organisateur et ses auxiliaires à chaque réponse d'invité. Rien d'existant n'est touché.
-- Pour revenir en arrière : supprimer les tables alertes et abonnements, et les colonnes alertes_vues et alertes_courriel.
CREATE TABLE alertes (
	id INTEGER PRIMARY KEY,
	evenement_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	invite_id INTEGER NOT NULL REFERENCES invites (id) ON DELETE CASCADE,
	reponse TEXT NOT NULL,
	presents INTEGER NOT NULL,
	message TEXT NOT NULL DEFAULT '',
	-- L'invité avait déjà répondu.
	change INTEGER NOT NULL DEFAULT 0,
	le INTEGER NOT NULL
);
CREATE INDEX alertes_evenement ON alertes (evenement_id, le);
CREATE INDEX alertes_invite ON alertes (invite_id);
-- Jusqu'où chacun a lu.
ALTER TABLE evenements ADD COLUMN alertes_vues INTEGER NOT NULL DEFAULT 0;
ALTER TABLE auxiliaires ADD COLUMN alertes_vues INTEGER NOT NULL DEFAULT 0;
ALTER TABLE utilisateurs ADD COLUMN alertes_courriel INTEGER NOT NULL DEFAULT 1;

-- Les téléphones et ordinateurs qui reçoivent les notifications. Se déconnecter les arrête.
CREATE TABLE abonnements (
	endpoint TEXT PRIMARY KEY,
	p256dh TEXT NOT NULL,
	auth TEXT NOT NULL,
	session TEXT REFERENCES sessions (empreinte) ON DELETE SET NULL,
	-- L'appareil d'un auxiliaire, qui n'a pas toujours de compte.
	appareil TEXT,
	cree_le INTEGER NOT NULL
);
CREATE INDEX abonnements_session ON abonnements (session);
CREATE INDEX abonnements_appareil ON abonnements (appareil);
