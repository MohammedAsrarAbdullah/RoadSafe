-- Demo users. Officer districts are real district names from the accident data.
INSERT INTO users (name, role, assigned_district)
SELECT 'System Administrator', 'admin', NULL FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE name = 'System Administrator');

INSERT INTO users (name, role, assigned_district)
SELECT 'Officer Demo 1', 'officer', 'Birmingham' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE name = 'Officer Demo 1');

INSERT INTO users (name, role, assigned_district)
SELECT 'Officer Demo 2', 'officer', 'Leeds' FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM users WHERE name = 'Officer Demo 2');

UPDATE users SET assigned_district = 'Birmingham' WHERE name = 'Officer Demo 1' AND assigned_district = 'District A';
UPDATE users SET assigned_district = 'Leeds' WHERE name = 'Officer Demo 2' AND assigned_district = 'District B';
