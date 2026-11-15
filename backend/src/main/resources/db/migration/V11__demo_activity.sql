-- Dữ liệu hoạt động mẫu để trang Overview của admin có số liệu phong phú:
-- từ đầu tháng trước tới hôm nay, MỖI NGÀY đều có đơn thuê, khoảng 3/4 số đơn áp mã giảm giá.
-- Đơn đã thanh toán (có giao dịch, lịch sử trạng thái), đơn đã hoàn thành có đánh giá, chủ xe nhận thông báo.
-- Chỉ chạy khi CSDL đã có người dùng và xe; chạy trên CSDL trống thì bỏ qua (DataInitializer tự tạo dữ liệu mẫu).
DO $$
DECLARE
  v_ids uuid[]; c_ids uuid[]; m_ids bigint[];
  n_v int; n_c int; n_m int;
  d date; start_day date := date_trunc('month', current_date - interval '1 month')::date;
  k int; i int; att int; ok boolean;
  vid uuid; cid uuid; oid uuid; vname text; price numeric;
  dys int; created timestamp; pick timestamp; ret timestamp;
  sub numeric; disc numeric; tx numeric; tot numeric;
  cp coupons%ROWTYPE; has_cp boolean;
  st text; bid uuid; paid timestamp; rt int; r numeric; cmt text;
  locs text[] := ARRAY['District 1, Ho Chi Minh City','District 3, Ho Chi Minh City','Binh Thanh, Ho Chi Minh City','Tan Binh Airport, Ho Chi Minh City','Hoan Kiem, Hanoi','Cau Giay, Hanoi','Hai Chau, Da Nang','Ninh Kieu, Can Tho'];
  good text[] := ARRAY['Clean car, smooth trip. Highly recommended!','Owner was friendly and the handover was quick.','Great value for the price, would rent again.','Car in excellent condition, drove very comfortably.','Everything as described, no problems at all.'];
  mid text[] := ARRAY['Good overall, the car was a bit dusty inside.','Fine for the price, pickup took a little while.','Decent car, nothing special.'];
  bad text[] := ARRAY['The car was not as clean as in the photos.','Late handover and a noisy engine.'];
BEGIN
  SELECT array_agg(id ORDER BY id) INTO v_ids FROM vehicles WHERE status = 'ACTIVE';
  SELECT array_agg(u.id ORDER BY u.id) INTO c_ids FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.name = 'CUSTOMER' AND u.status = 'ACTIVE';
  SELECT array_agg(id ORDER BY id) INTO m_ids FROM payment_methods WHERE is_active AND code <> 'CASH';
  n_v := COALESCE(array_length(v_ids, 1), 0);
  n_c := COALESCE(array_length(c_ids, 1), 0);
  n_m := COALESCE(array_length(m_ids, 1), 0);
  IF n_v < 5 OR n_c < 3 OR n_m = 0 THEN RETURN; END IF;

  FOR d IN SELECT g::date FROM generate_series(start_day, current_date, interval '1 day') g LOOP
    k := 4 + floor(random() * 5)::int + CASE WHEN extract(isodow FROM d) >= 6 THEN 2 ELSE 0 END;
    FOR i IN 1..k LOOP
      created := d + interval '7 hours' + random() * interval '14 hours';
      created := date_trunc('minute', created);
      IF created > localtimestamp - interval '5 minutes' THEN CONTINUE; END IF;

      ok := FALSE;
      FOR att IN 1..12 LOOP
        vid := v_ids[1 + floor(power(random(), 1.7) * n_v)::int];
        cid := c_ids[1 + floor(random() * n_c)::int];
        dys := 1 + floor(random() * 3)::int;
        -- đơn của 2 ngày gần đây nhận xe sau 1-4 ngày (sắp tới), để không có quá nhiều xe cùng lúc đang bị ẩn khỏi danh sách
        IF d >= current_date - 2 THEN
          pick := date_trunc('hour', created + interval '1 day' + random() * interval '3 days');
        ELSE
          pick := date_trunc('hour', created + interval '2 hours' + random() * interval '20 hours');
        END IF;
        pick := pick + floor(random() * 4)::int * interval '15 minutes';
        ret := pick + dys * interval '1 day';
        SELECT v.owner_id, b.name || ' ' || v.model, v.price_per_day INTO oid, vname, price
          FROM vehicles v JOIN brands b ON b.id = v.brand_id WHERE v.id = vid;
        IF oid <> cid AND NOT EXISTS (
          SELECT 1 FROM bookings x WHERE x.vehicle_id = vid
            AND x.status IN ('AWAITING_PAYMENT','PENDING','CONFIRMED','IN_PROGRESS','COMPLETED')
            AND x.pickup_datetime < ret AND x.return_datetime > pick) THEN
          ok := TRUE; EXIT;
        END IF;
      END LOOP;
      IF NOT ok THEN CONTINUE; END IF;

      sub := price * dys;
      disc := 0; has_cp := FALSE;
      IF random() < 0.75 THEN
        SELECT * INTO cp FROM coupons WHERE is_active AND used_count < usage_limit AND min_order_amount <= sub ORDER BY random() LIMIT 1;
        IF FOUND THEN
          has_cp := TRUE;
          IF cp.discount_type = 'PERCENT' THEN
            disc := round(sub * cp.discount_value / 100);
            IF cp.max_discount IS NOT NULL THEN disc := least(disc, cp.max_discount); END IF;
          ELSE
            disc := least(cp.discount_value, sub);
          END IF;
          UPDATE coupons SET used_count = used_count + 1 WHERE id = cp.id;
        END IF;
      END IF;
      tx := round((sub - disc) * 0.10);
      tot := sub - disc + tx;
      st := CASE WHEN ret <= localtimestamp THEN 'COMPLETED' WHEN pick <= localtimestamp THEN 'IN_PROGRESS' ELSE 'CONFIRMED' END;
      paid := created + interval '2 minutes';

      INSERT INTO bookings(customer_id, vehicle_id, coupon_id, pickup_datetime, return_datetime, pickup_location, return_location,
                           total_days, subtotal, discount, tax, total_amount, status, created_at, updated_at)
      VALUES (cid, vid, CASE WHEN has_cp THEN cp.id END, pick, ret, locs[1 + floor(random() * 8)::int], locs[1 + floor(random() * 8)::int],
              dys, sub, disc, tx, tot, st, created, CASE st WHEN 'COMPLETED' THEN ret WHEN 'IN_PROGRESS' THEN pick ELSE paid END)
      RETURNING id INTO bid;

      INSERT INTO payments(booking_id, payment_method_id, amount, status, transaction_ref, paid_at, created_at)
      VALUES (bid, m_ids[1 + floor(random() * n_m)::int], tot, 'PAID',
              'TXN-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 12)), paid, paid);

      INSERT INTO booking_status_history(booking_id, status, note, created_at) VALUES
        (bid, 'AWAITING_PAYMENT', 'Booking created, waiting for payment', created),
        (bid, 'CONFIRMED', 'Payment received, booking confirmed', paid);
      IF st IN ('IN_PROGRESS', 'COMPLETED') THEN
        INSERT INTO booking_status_history(booking_id, status, note, created_at) VALUES (bid, 'IN_PROGRESS', 'Trip started', pick);
      END IF;
      IF st = 'COMPLETED' THEN
        INSERT INTO booking_status_history(booking_id, status, note, created_at) VALUES (bid, 'COMPLETED', 'Return time reached, booking completed automatically', ret);
      END IF;

      INSERT INTO notifications(user_id, title, message, type, is_read, created_at, ref_id)
      VALUES (oid, 'New paid booking',
              'Booking for ' || vname || ' from ' || pick::date || ' to ' || ret::date || ' has been paid ' || tot::bigint || ' VND. Please hand over the vehicle at pickup time.',
              'BOOKING', created < localtimestamp - interval '2 days', paid, bid::text);

      IF st = 'COMPLETED' AND random() < 0.6 THEN
        r := random();
        rt := CASE WHEN r < 0.50 THEN 5 WHEN r < 0.82 THEN 4 WHEN r < 0.94 THEN 3 WHEN r < 0.98 THEN 2 ELSE 1 END;
        cmt := CASE WHEN rt >= 4 THEN good[1 + floor(random() * 5)::int]
                    WHEN rt = 3 THEN mid[1 + floor(random() * 3)::int]
                    ELSE bad[1 + floor(random() * 2)::int] END;
        INSERT INTO reviews(booking_id, customer_id, vehicle_id, rating, comment, created_at) VALUES (bid, cid, vid, rt, cmt, ret + interval '1 hour');
        INSERT INTO notifications(user_id, title, message, type, is_read, created_at, ref_id)
        VALUES (oid, 'New review for ' || vname, 'Your vehicle just received ' || rt || ' star(s): "' || cmt || '"', 'REVIEW', ret < localtimestamp - interval '2 days', ret + interval '1 hour', vid::text);
      END IF;
    END LOOP;
  END LOOP;

  UPDATE vehicles v SET average_rating = s.a, total_reviews = s.c
    FROM (SELECT vehicle_id, round(avg(rating)::numeric, 2) AS a, count(*)::int AS c FROM reviews WHERE hidden = FALSE GROUP BY vehicle_id) s
   WHERE s.vehicle_id = v.id;
END $$;
