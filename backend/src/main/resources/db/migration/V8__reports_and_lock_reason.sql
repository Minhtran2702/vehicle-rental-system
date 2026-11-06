-- Lý do khoá tài khoản + báo cáo xe vi phạm của người dùng
ALTER TABLE users ADD COLUMN lock_reason varchar(300);

CREATE TABLE vehicle_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  vehicle_id uuid NOT NULL REFERENCES vehicles(id) ON DELETE CASCADE,
  reporter_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  reason varchar(30) NOT NULL,
  description varchar(1000),
  status varchar(20) NOT NULL DEFAULT 'PENDING',
  admin_note varchar(500),
  created_at timestamp NOT NULL DEFAULT now(),
  handled_at timestamp
);
CREATE INDEX idx_vehicle_reports_status ON vehicle_reports (status, created_at DESC);
