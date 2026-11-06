-- Admin: ẩn đánh giá vi phạm, cài đặt hệ thống (hoa hồng)
ALTER TABLE reviews ADD COLUMN hidden boolean NOT NULL DEFAULT false;

CREATE TABLE app_settings (
  key varchar(50) PRIMARY KEY,
  value varchar(200) NOT NULL
);
INSERT INTO app_settings (key, value) VALUES ('commission_percent', '10');
