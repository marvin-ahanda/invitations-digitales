-- Connexion avec Google. L'identifiant Google ne change jamais, contrairement à l'adresse e-mail.
-- Un compte ouvert avec Google a un mot de passe vide : aucun mot de passe ne l'ouvre.
ALTER TABLE utilisateurs ADD COLUMN google_id TEXT;
CREATE UNIQUE INDEX utilisateurs_google ON utilisateurs (google_id) WHERE google_id IS NOT NULL;

-- Une personne que Google vient de reconnaître, et qui doit encore donner son numéro ou son mot de passe.
CREATE TABLE google_attentes (
	empreinte TEXT PRIMARY KEY,
	google_id TEXT NOT NULL,
	email TEXT NOT NULL,
	prenom TEXT NOT NULL,
	sure INTEGER NOT NULL,
	suite TEXT NOT NULL,
	expire_le INTEGER NOT NULL
);
