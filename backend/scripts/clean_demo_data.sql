-- Lam dep du lieu demo (KHONG xoa du lieu nao, chi UPDATE / INSERT them).
-- Chay trong pgAdmin (Query Tool) tren dung database cua du an, bam Execute 1 lan.
-- Chay lai nhieu lan van an toan.

BEGIN;

-- 1) Tai khoan: doi sang email @gmail.com, ten that, avatar. Mat khau giu nguyen (123456).
UPDATE users u SET email = m.new_email, full_name = m.new_name, updated_at = now()
FROM (VALUES
  ('admin@vrs.local',  'admin.vrs2026@gmail.com',       'Quản Trị Viên'),
  ('owner@vrs.local',  'nguyenvanhung.chuxe@gmail.com', 'Nguyễn Văn Hùng'),
  ('owner2@vrs.local', 'tranthimai.chuxe@gmail.com',    'Trần Thị Mai'),
  ('owner3@vrs.local', 'levanduc.chuxe@gmail.com',      'Lê Văn Đức'),
  ('user@vrs.local',   'phamquocbao.khach@gmail.com',   'Phạm Quốc Bảo'),
  ('khach2@vrs.local', 'hoangthilan.khach@gmail.com',   'Hoàng Thị Lan'),
  ('khach3@vrs.local', 'vominhtuan.khach@gmail.com',    'Võ Minh Tuấn'),
  ('khach4@vrs.local', 'dangthuha.khach@gmail.com',     'Đặng Thu Hà'),
  ('khach5@vrs.local', 'buiquangvinh.khach@gmail.com',  'Bùi Quang Vinh'),
  ('khach6@vrs.local', 'ngothanhtam.khach@gmail.com',   'Ngô Thanh Tâm')
) AS m(old_email, new_email, new_name)
WHERE lower(u.email) = m.old_email;

-- avatar (anh chu cai dau, tao tu dich vu ui-avatars, ten viet khong dau trong duong dan)
INSERT INTO user_profiles (user_id, avatar_url)
SELECT u.id, 'https://ui-avatars.com/api/?size=256&bold=true&color=ffffff&background=' ||
       (ARRAY['1E3A5F','D4A12C','2E7D5B','8E44AD','C0392B','16808D'])[1 + (abs(hashtext(u.email)) % 6)] ||
       '&name=' || replace(
         translate(u.full_name,
           'ÀÁẢÃẠĂẰẮẲẴẶÂẦẤẨẪẬÈÉẺẼẸÊỀẾỂỄỆÌÍỈĨỊÒÓỎÕỌÔỒỐỔỖỘƠỜỚỞỠỢÙÚỦŨỤƯỪỨỬỮỰỲÝỶỸỴĐàáảãạăằắẳẵặâầấẩẫậèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵđ',
           'AAAAAAAAAAAAAAAAAEEEEEEEEEEEIIIIIOOOOOOOOOOOOOOOOOUUUUUUUUUUUYYYYYDaaaaaaaaaaaaaaaaaeeeeeeeeeeeiiiiiooooooooooooooooouuuuuuuuuuuyyyyyd'),
         ' ', '+')
FROM users u
ON CONFLICT (user_id) DO UPDATE SET avatar_url = EXCLUDED.avatar_url, updated_at = now();

-- 2) Ten xe: ten hien thi = Hang + Dong xe, bo kieu "Mazda Mazda3", "Toyota camry", "Vios Y"...
UPDATE vehicles v SET model = '3'
FROM brands b WHERE v.brand_id = b.id AND b.name = 'Mazda' AND lower(v.model) IN ('mazda3', 'mazda 3');
UPDATE vehicles v SET model = 'Camry'
FROM brands b WHERE v.brand_id = b.id AND b.name = 'Toyota' AND lower(v.model) = 'camry';
UPDATE vehicles v SET model = 'Vios G'
FROM brands b WHERE v.brand_id = b.id AND b.name = 'Toyota' AND lower(v.model) = 'vios y';
UPDATE vehicles v SET model = 'Vios E'
FROM brands b WHERE v.brand_id = b.id AND b.name = 'Toyota' AND lower(v.model) = 'vios n';

-- 3) Anh xe: moi xe du 6 anh. Anh cu giu lai nhung day xuong cuoi (khong xoa).
UPDATE vehicle_images SET is_primary = FALSE, display_order = display_order + 100
WHERE image_url NOT LIKE 'https://picsum.photos/%' AND display_order < 100;

INSERT INTO vehicle_images (vehicle_id, image_url, is_primary, display_order)
SELECT v.id, 'https://picsum.photos/seed/' || v.id::text || '-' || n || '/800/600', (n = 1), n
FROM vehicles v CROSS JOIN generate_series(1, 6) AS n
WHERE NOT EXISTS (
  SELECT 1 FROM vehicle_images i
  WHERE i.vehicle_id = v.id AND i.image_url = 'https://picsum.photos/seed/' || v.id::text || '-' || n || '/800/600');

-- 4) Dia chi nhan xe cho xe chua co dia chi (kem toa do khop dia chi de ban do khong lech)
WITH spots(idx, addr, lat, lng) AS (VALUES
  (0, '208 Nguyễn Hữu Cảnh, Phường 22, Quận Bình Thạnh, TP. Hồ Chí Minh', 10.7951::numeric, 106.7218::numeric),
  (1, 'Lê Lợi, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh',               10.7725, 106.6980),
  (2, '58 Trường Sơn, Phường 2, Quận Tân Bình, TP. Hồ Chí Minh',           10.8188, 106.6520),
  (3, '30 Bờ Bao Tân Thắng, Phường Sơn Kỳ, Quận Tân Phú, TP. Hồ Chí Minh', 10.8023, 106.6179),
  (4, '101 Tôn Dật Tiên, Phường Tân Phú, Quận 7, TP. Hồ Chí Minh',        10.7295, 106.7218),
  (5, '135 Nam Kỳ Khởi Nghĩa, Phường Bến Thành, Quận 1, TP. Hồ Chí Minh', 10.7770, 106.6953)
), todo AS (
  SELECT l.id, (row_number() OVER (ORDER BY l.id) - 1) % 6 AS idx
  FROM vehicle_locations l WHERE l.address IS NULL OR l.address = ''
)
UPDATE vehicle_locations l SET address = s.addr, latitude = s.lat, longitude = s.lng, last_updated = now()
FROM todo t JOIN spots s ON s.idx = t.idx WHERE l.id = t.id;

COMMIT;

-- Kiem tra lai ket qua
SELECT u.email, u.full_name, p.avatar_url FROM users u LEFT JOIN user_profiles p ON p.user_id = u.id ORDER BY u.email;
SELECT b.name || ' ' || v.model AS ten_xe, v.license_plate, o.email AS chu_xe,
       (SELECT count(*) FROM vehicle_images i WHERE i.vehicle_id = v.id) AS so_anh, l.address
FROM vehicles v JOIN brands b ON b.id = v.brand_id JOIN users o ON o.id = v.owner_id
LEFT JOIN vehicle_locations l ON l.vehicle_id = v.id ORDER BY ten_xe;
