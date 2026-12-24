-- Les auxiliaires d'un carton : son créateur leur en confie la gestion. Chacun entre par son lien personnel,
-- gardé en clair comme celui des invités : le créateur doit pouvoir le renvoyer. Il peut aussi le changer.
CREATE TABLE auxiliaires (
	id INTEGER PRIMARY KEY,
	evenement_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	jeton TEXT NOT NULL UNIQUE,
	nom TEXT NOT NULL,
	telephone TEXT NOT NULL DEFAULT '',
	rejoint_le INTEGER, -- première ouverture du lien
	vu_le INTEGER -- dernière visite, à cinq minutes près
);
CREATE INDEX auxiliaires_evenement ON auxiliaires (evenement_id);

-- L'auxiliaire qui a supprimé cet événement. Seul son créateur le voit encore : il le restaure, ou l'efface pour de bon.
ALTER TABLE evenements ADD COLUMN supprime_par TEXT;

-- Les appareils où un lien d'auxiliaire est ouvert. Comme pour les sessions, seule l'empreinte du cookie est gardée.
CREATE TABLE appareils (
	empreinte TEXT NOT NULL,
	auxiliaire_id INTEGER NOT NULL REFERENCES auxiliaires (id) ON DELETE CASCADE,
	expire_le INTEGER NOT NULL,
	PRIMARY KEY (empreinte, auxiliaire_id)
) WITHOUT ROWID;
CREATE INDEX appareils_auxiliaire ON appareils (auxiliaire_id);

-- Qui a fait quoi, compté jour par jour : une ligne pour « Paul, 35 invitations envoyées », pas 35.
CREATE TABLE journal (
	evenement_id INTEGER NOT NULL REFERENCES evenements (id) ON DELETE CASCADE,
	jour TEXT NOT NULL,
	auteur TEXT NOT NULL, -- nom de l'auxiliaire, vide pour le créateur
	action TEXT NOT NULL,
	nombre INTEGER NOT NULL,
	noms TEXT NOT NULL, -- les invités concernés, quand il faut les connaître
	le INTEGER NOT NULL, -- la dernière fois
	PRIMARY KEY (evenement_id, jour, auteur, action)
) WITHOUT ROWID;
