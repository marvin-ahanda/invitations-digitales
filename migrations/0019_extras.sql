-- Musique personnalisée et invitation en vidéo : commandées et payées à part, une fois le carton payé. Rien d'existant ne change.
CREATE TABLE extras (
	id INTEGER PRIMARY KEY,
	commande_id INTEGER NOT NULL REFERENCES commandes (id),
	genre TEXT NOT NULL CHECK (genre IN ('musique', 'video')),
	-- Le style de la chanson, ou le format de la vidéo.
	style TEXT NOT NULL DEFAULT '',
	souhaits TEXT NOT NULL DEFAULT '',
	-- Où l'envoyer, au format international.
	whatsapp TEXT NOT NULL,
	-- Copié des tarifs à la commande. Vide : le propriétaire du site le fixe. Zéro : offert.
	prix INTEGER CHECK (prix >= 0),
	-- Reçu, moins ce qui a été remboursé.
	paye INTEGER NOT NULL DEFAULT 0,
	rembourse INTEGER NOT NULL DEFAULT 0,
	paiement TEXT NOT NULL DEFAULT 'unpaid'
		CHECK (paiement IN ('unpaid', 'pending', 'paid', 'failed', 'refunded', 'partially_refunded')),
	-- Où en est la création, sans lien avec le paiement.
	production TEXT NOT NULL DEFAULT 'a_faire'
		CHECK (production IN ('a_faire', 'en_cours', 'envoyee', 'annulee')),
	cree_le INTEGER NOT NULL,
	modifie_le INTEGER NOT NULL
);
CREATE INDEX extras_commande ON extras (commande_id);
CREATE INDEX extras_en_cours ON extras (cree_le) WHERE production IN ('a_faire', 'en_cours');

-- Un paiement peut régler des extras au lieu du forfait : [{ id, genre, prix }], au prix vu par le client.
ALTER TABLE transactions ADD COLUMN extras TEXT;
