-- L'invitation qu'un visiteur sans compte vient de composer : quand il l'a ouverte. Ni ses textes ni ses photos ne sont gardés.
CREATE TABLE decouvertes (
	empreinte TEXT PRIMARY KEY,
	contenu TEXT NOT NULL,
	ouverte_le INTEGER,
	expire_le INTEGER NOT NULL
);

-- Photos détourées pour des visiteurs sans compte, par jour : elles ne prennent pas tout le quota du mois.
CREATE TABLE detourages (
	jour TEXT PRIMARY KEY,
	nombre INTEGER NOT NULL
);
