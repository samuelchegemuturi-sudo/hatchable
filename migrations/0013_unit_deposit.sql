-- Security deposit per unit, used by the new "define a unit type + how many units +
-- price + deposit, get the units created for you" bulk-creation flow.
ALTER TABLE units ADD COLUMN deposit_kes NUMERIC(12, 2) NOT NULL DEFAULT 0;