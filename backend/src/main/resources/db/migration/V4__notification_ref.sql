-- Thông báo trỏ tới đơn đặt xe để bấm vào là nhảy tới đúng đơn
ALTER TABLE notifications ADD COLUMN ref_id varchar(64);
