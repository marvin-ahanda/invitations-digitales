-- Codes promo. Un client qui a pris un forfait crée le sien : qui l'utilise paie moins cher, et lui reçoit une part de
-- chaque paiement. Rien d'existant ne change.
CREATE TABLE promos (
	id INTEGER PRIMARY KEY,
	utilisateur_id INTEGER NOT NULL UNIQUE REFERENCES utilisateurs (id),
	code TEXT NOT NULL UNIQUE,
	actif INTEGER NOT NULL DEFAULT 1,
	cree_le INTEGER NOT NULL
);
-- Ce que le propriétaire du site a déjà versé aux clients. L'argent part hors du site.
CREATE TABLE promo_versements (
	id INTEGER PRIMARY KEY,
	promo_id INTEGER NOT NULL REFERENCES promos (id),
	montant INTEGER NOT NULL CHECK (montant > 0),
	auteur TEXT NOT NULL,
	le INTEGER NOT NULL
);
CREATE INDEX promo_versements_promo ON promo_versements (promo_id);

-- Les taux sont copiés au moment où le code est saisi, puis à l'ouverture de chaque paiement : les changer ensuite ne
-- change rien à ce qui est commencé.
ALTER TABLE commandes ADD COLUMN promo_id INTEGER REFERENCES promos (id);
ALTER TABLE commandes ADD COLUMN promo_code TEXT NOT NULL DEFAULT '';
ALTER TABLE commandes ADD COLUMN promo_reduction INTEGER NOT NULL DEFAULT 0;
ALTER TABLE commandes ADD COLUMN promo_commission INTEGER NOT NULL DEFAULT 0;
ALTER TABLE transactions ADD COLUMN promo_id INTEGER REFERENCES promos (id);
ALTER TABLE transactions ADD COLUMN promo_commission INTEGER NOT NULL DEFAULT 0;
CREATE INDEX commandes_promo ON commandes (promo_id) WHERE promo_id IS NOT NULL;
CREATE INDEX transactions_promo ON transactions (promo_id) WHERE promo_id IS NOT NULL;

-- Ce que rapporte chaque paiement reçu, une fois retiré ce qui a été remboursé.
CREATE VIEW promo_gains AS
SELECT promo_id, id transaction_id, commande_id, confirme_le le, montant - rembourse regle,
	CAST(ROUND((montant - rembourse) * promo_commission / 100.0) AS INTEGER) gain
FROM transactions WHERE promo_id IS NOT NULL AND statut IN ('paid', 'partially_refunded');
