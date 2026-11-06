-- Thêm hãng xe phổ biến ở Việt Nam còn thiếu
INSERT INTO brands (name, country)
SELECT v.name, v.country FROM (VALUES ('Mitsubishi', 'Japan'), ('MG', 'China'), ('Lexus', 'Japan'), ('Peugeot', 'France')) AS v(name, country)
WHERE NOT EXISTS (SELECT 1 FROM brands b WHERE lower(b.name) = lower(v.name));
