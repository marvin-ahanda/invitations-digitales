-- Créations exclusives : musique personnalisée, invitation vidéo, et les deux ensemble (Pack Immersion).
-- Ces commandes ne dépendent d'aucun carton. Aucun fichier audio ou vidéo n'est gardé : tout s'envoie sur WhatsApp.
-- Rien d'existant n'est touché. Pour revenir en arrière : supprimer les tables creation* et le réglage « creations ».

CREATE TABLE creations (
	id INTEGER PRIMARY KEY,
	-- Dite au client et reprise dans chaque message WhatsApp : CR-7KQ4MZ.
	reference TEXT NOT NULL UNIQUE,
	-- Tiré par le formulaire : envoyé deux fois, il ne crée qu'une commande.
	envoi TEXT NOT NULL UNIQUE,
	utilisateur_id INTEGER REFERENCES utilisateurs (id) ON DELETE SET NULL,
	-- Le carton d'où vient la demande, s'il y en a un.
	evenement_id INTEGER REFERENCES evenements (id) ON DELETE SET NULL,
	offre TEXT NOT NULL CHECK (offre IN ('musique', 'video', 'pack')),
	type TEXT NOT NULL,
	nom_type TEXT NOT NULL DEFAULT '',
	noms TEXT NOT NULL,
	date TEXT NOT NULL DEFAULT '',
	description TEXT NOT NULL DEFAULT '',
	client TEXT NOT NULL,
	whatsapp TEXT NOT NULL,
	email TEXT NOT NULL DEFAULT '',
	ville TEXT NOT NULL DEFAULT '',
	pays TEXT NOT NULL DEFAULT '',
	-- Le prix « à partir de » que le client a lu.
	prix_depart INTEGER NOT NULL,
	conditions_le INTEGER NOT NULL,
	-- Copié du devis accepté. Vide : aucun devis accepté.
	prix INTEGER CHECK (prix >= 0),
	-- Ce qu'il reste à payer sur ce prix.
	du INTEGER NOT NULL DEFAULT 0 CHECK (du >= 0),
	-- Reçu, moins ce qui a été remboursé.
	paye INTEGER NOT NULL DEFAULT 0,
	rembourse INTEGER NOT NULL DEFAULT 0,
	paiement TEXT NOT NULL DEFAULT 'unpaid'
		CHECK (paiement IN ('unpaid', 'pending', 'partially_paid', 'paid', 'failed', 'refunded', 'partially_refunded')),
	livraison_le TEXT NOT NULL DEFAULT '',
	-- Du nouveau que l'un ou l'autre n'a pas encore ouvert.
	nouveau_admin INTEGER NOT NULL DEFAULT 1,
	nouveau_client INTEGER NOT NULL DEFAULT 0,
	cherche TEXT NOT NULL,
	cree_le INTEGER NOT NULL,
	modifie_le INTEGER NOT NULL
);
CREATE INDEX creations_utilisateur ON creations (utilisateur_id);
CREATE INDEX creations_dates ON creations (cree_le);

-- Une par prestation : un pack en a deux, menées chacune à son rythme.
CREATE TABLE creation_taches (
	id INTEGER PRIMARY KEY,
	creation_id INTEGER NOT NULL REFERENCES creations (id) ON DELETE CASCADE,
	genre TEXT NOT NULL CHECK (genre IN ('musique', 'video')),
	-- Les réponses du client (src/creations/offres.ts).
	brief TEXT NOT NULL,
	etape TEXT NOT NULL DEFAULT 'new_request' CHECK (etape IN ('new_request', 'under_review', 'quote_sent', 'quote_accepted',
		'payment_pending', 'paid', 'awaiting_assets', 'assets_received', 'in_production', 'preview_ready', 'awaiting_client_approval',
		'revision_requested', 'final_version_ready', 'delivered', 'completed', 'cancelled')),
	-- Photos, vidéos et logo que le client envoie sur WhatsApp.
	fichiers TEXT NOT NULL DEFAULT 'inutiles' CHECK (fichiers IN ('inutiles', 'attendus', 'annonces', 'incomplets', 'recus')),
	-- Corrections comprises, d'après le devis accepté.
	corrections INTEGER NOT NULL DEFAULT 0,
	modifie_le INTEGER NOT NULL,
	UNIQUE (creation_id, genre)
);
CREATE INDEX creation_taches_etape ON creation_taches (etape);

CREATE TABLE creation_devis (
	id INTEGER PRIMARY KEY,
	creation_id INTEGER NOT NULL REFERENCES creations (id) ON DELETE CASCADE,
	version INTEGER NOT NULL,
	etat TEXT NOT NULL CHECK (etat IN ('brouillon', 'envoye', 'accepte', 'refuse', 'remplace')),
	-- [{ genre, nom, prix }]
	lignes TEXT NOT NULL,
	total INTEGER NOT NULL CHECK (total >= 0),
	-- { musique: 2, video: 1 }
	corrections TEXT NOT NULL,
	-- Jamais montrée au client.
	complexite TEXT NOT NULL DEFAULT '',
	commentaire TEXT NOT NULL DEFAULT '',
	livraison_le TEXT NOT NULL DEFAULT '',
	-- La demande telle qu'elle était à l'acceptation.
	instantane TEXT,
	motif TEXT NOT NULL DEFAULT '',
	cree_le INTEGER NOT NULL,
	repondu_le INTEGER,
	UNIQUE (creation_id, version)
);
-- Un seul brouillon, un seul devis en attente, un seul accepté.
CREATE UNIQUE INDEX creation_devis_seul ON creation_devis (creation_id, etat) WHERE etat IN ('brouillon', 'envoye', 'accepte');

CREATE TABLE creation_paiements (
	id INTEGER PRIMARY KEY,
	reference TEXT NOT NULL UNIQUE,
	creation_id INTEGER NOT NULL REFERENCES creations (id),
	devis_id INTEGER NOT NULL REFERENCES creation_devis (id),
	montant INTEGER NOT NULL CHECK (montant > 0),
	-- Ce qui revient à chaque prestation : { musique: 5000, video: 9000 }
	parts TEXT NOT NULL,
	devise TEXT NOT NULL DEFAULT 'XAF',
	statut TEXT NOT NULL DEFAULT 'pending'
		CHECK (statut IN ('pending', 'paid', 'failed', 'refunded', 'partially_refunded')),
	rembourse INTEGER NOT NULL DEFAULT 0,
	prestataire TEXT NOT NULL,
	session TEXT NOT NULL DEFAULT '',
	adresse TEXT NOT NULL DEFAULT '',
	transaction_externe TEXT NOT NULL DEFAULT '',
	cree_le INTEGER NOT NULL,
	confirme_le INTEGER
);
CREATE INDEX creation_paiements_creation ON creation_paiements (creation_id);
CREATE INDEX creation_paiements_attente ON creation_paiements (cree_le) WHERE statut = 'pending';

-- Les aperçus et versions finales envoyés sur WhatsApp : leur trace, jamais le fichier.
CREATE TABLE creation_versions (
	id INTEGER PRIMARY KEY,
	tache_id INTEGER NOT NULL REFERENCES creation_taches (id) ON DELETE CASCADE,
	numero INTEGER NOT NULL,
	finale INTEGER NOT NULL DEFAULT 0,
	formats TEXT NOT NULL DEFAULT '',
	commentaire TEXT NOT NULL DEFAULT '',
	avis TEXT NOT NULL DEFAULT 'attente' CHECK (avis IN ('attente', 'acceptee', 'correction', 'remplacee')),
	envoye_le INTEGER NOT NULL,
	avis_le INTEGER,
	UNIQUE (tache_id, numero)
);

CREATE TABLE creation_corrections (
	id INTEGER PRIMARY KEY,
	tache_id INTEGER NOT NULL REFERENCES creation_taches (id) ON DELETE CASCADE,
	version_id INTEGER NOT NULL REFERENCES creation_versions (id) ON DELETE CASCADE,
	type TEXT NOT NULL CHECK (type IN ('mineure', 'brief', 'nouvelle')),
	demande TEXT NOT NULL,
	etat TEXT NOT NULL CHECK (etat IN ('demandee', 'acceptee', 'devis', 'refusee', 'faite')),
	-- Compte dans les corrections comprises.
	incluse INTEGER NOT NULL DEFAULT 0,
	reponse TEXT NOT NULL DEFAULT '',
	cree_le INTEGER NOT NULL,
	traite_le INTEGER
);
CREATE INDEX creation_corrections_tache ON creation_corrections (tache_id);

-- Tout ce qui s'est passé, dans l'ordre : étapes, devis, paiements, messages. Une note n'est lue que par l'administration.
CREATE TABLE creation_journal (
	id INTEGER PRIMARY KEY,
	creation_id INTEGER NOT NULL REFERENCES creations (id) ON DELETE CASCADE,
	genre TEXT,
	cote TEXT NOT NULL CHECK (cote IN ('client', 'studio', 'site')),
	auteur TEXT NOT NULL,
	nature TEXT NOT NULL CHECK (nature IN ('etape', 'devis', 'paiement', 'message', 'note')),
	texte TEXT NOT NULL,
	le INTEGER NOT NULL
);
CREATE INDEX creation_journal_creation ON creation_journal (creation_id);

-- Des réalisations à montrer : un lien vers YouTube, TikTok ou ailleurs, et une image de la bibliothèque.
CREATE TABLE creation_exemples (
	id INTEGER PRIMARY KEY,
	genre TEXT NOT NULL CHECK (genre IN ('musique', 'video')),
	titre TEXT NOT NULL,
	detail TEXT NOT NULL DEFAULT '',
	lien TEXT NOT NULL,
	image_id TEXT REFERENCES fichiers (id) ON DELETE SET NULL,
	actif INTEGER NOT NULL DEFAULT 1,
	ordre INTEGER NOT NULL DEFAULT 0
);
-- L'image de chaque style de vidéo, quand l'administration remplace celle du site.
CREATE TABLE creation_styles (
	cle TEXT PRIMARY KEY,
	image_id TEXT NOT NULL REFERENCES fichiers (id) ON DELETE CASCADE
);
