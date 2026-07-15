ALTER TABLE stores ADD COLUMN merged_into_id INTEGER REFERENCES stores(id);
