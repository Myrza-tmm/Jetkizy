CREATE OR REPLACE VIEW v_active_orders AS
SELECT
    o.id AS order_id,
    u.name AS client_name,
    u.phone AS client_phone,
    d.name AS driver_name,
    d.car_number,
    o.from_address,
    o.to_address,
    o.tariff,
    o.distance_km,
    o.price,
    o.status,
    o.created_at
FROM orders o
LEFT JOIN users u ON u.id = o.user_id
LEFT JOIN drivers d ON d.id = o.driver_id
WHERE o.status IN ('waiting', 'accepted', 'onway')
ORDER BY o.created_at DESC;

SELECT * FROM v_active_orders;

CREATE OR REPLACE FUNCTION calc_price(
    p_tariff VARCHAR,
    p_km NUMERIC
)
RETURNS INT AS $$
DECLARE
    v_base INT;
    v_per_km INT;
BEGIN
    CASE p_tariff
        WHEN 'econom' THEN
            v_base := 700;
            v_per_km := 150;
        WHEN 'comfort' THEN
            v_base := 1000;
            v_per_km := 200;
        WHEN 'comfort-plus' THEN
            v_base := 1200;
            v_per_km := 250;
        WHEN 'business' THEN
            v_base := 1800;
            v_per_km := 350;
        WHEN 'premier' THEN
            v_base := 2500;
            v_per_km := 500;
        ELSE
            v_base := 700;
            v_per_km := 150;
    END CASE;

    RETURN v_base + (p_km * v_per_km)::INT;
END;
$$ LANGUAGE plpgsql;

SELECT calc_price('econom', 5.5);
SELECT calc_price('comfort', 10);
SELECT calc_price('business', 15);

CREATE OR REPLACE FUNCTION log_order_status()
RETURNS TRIGGER AS $$
BEGIN
    IF OLD.status IS DISTINCT FROM NEW.status THEN
        INSERT INTO order_logs (
            order_id,
            old_status,
            new_status
        )
        VALUES (
            NEW.id,
            OLD.status,
            NEW.status
        );
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_order_status ON orders;

CREATE TRIGGER trg_order_status
AFTER UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION log_order_status();

CREATE OR REPLACE FUNCTION update_driver_orders()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW.status = 'done'
       AND OLD.status <> 'done'
       AND NEW.driver_id IS NOT NULL THEN

        UPDATE drivers
        SET total_orders = total_orders + 1
        WHERE id = NEW.driver_id;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_driver_orders ON orders;

CREATE TRIGGER trg_driver_orders
AFTER UPDATE ON orders
FOR EACH ROW
EXECUTE FUNCTION update_driver_orders();

BEGIN;

INSERT INTO orders (
    user_id,
    driver_id,
    from_address,
    to_address,
    tariff,
    distance_km,
    price,
    status
)
VALUES (
    1, 1,
    'Арғымақ көшесі',
    'Медеу',
    'econom',
    8.5,
    calc_price('econom', 8.5),
    'accepted'
);

UPDATE drivers
SET is_online = false
WHERE id = 1;

COMMIT;

INSERT INTO users (name, phone, password) VALUES
('Ержан', '+77751111112', '1234'),
('Айдана', '+77751111113', '1234'),
('Мадина', '+77751111114', '1234'),
('Арман', '+77751111115', '1234'),
('Данияр', '+77751111116', '1234'),
('Аружан', '+77751111117', '1234'),
('Нұрбек', '+77751111118', '1234');

INSERT INTO drivers (name, phone, car_number, rating, total_orders, is_online) VALUES
('Самат', '+77752222223', '555ABC01', 4.90, 12, true),
('Бекзат', '+77752222224', '888DEF01', 4.85, 8, true),
('Әлихан', '+77752222225', '111GHI01', 5.00, 20, true),
('Мұрат', '+77752222226', '222JKL01', 4.75, 15, false),
('Руслан', '+77752222227', '333MNO01', 4.95, 9, true);

INSERT INTO orders (
    user_id, driver_id, from_address, to_address,
    tariff, distance_km, price, status, comment
)
VALUES
(2, 2, 'Алматы Арена', 'Абай даңғылы', 'econom', 5.5,
 calc_price('econom', 5.5), 'waiting', 'Тезірек келіңіз'),

(3, 3, 'Медеу', 'Шымбұлақ', 'comfort', 12,
 calc_price('comfort', 12), 'accepted', 'Терезе ашық болсын'),

(4, 4, 'Достық даңғылы', 'Әуежай', 'business', 18,
 calc_price('business', 18), 'onway', 'VIP тапсырыс'),

(5, 5, 'Алматы 1 вокзалы', 'Арбат', 'econom', 7,
 calc_price('econom', 7), 'waiting', NULL),

(6, 6, 'Сайран', 'Көктөбе', 'comfort-plus', 14,
 calc_price('comfort-plus', 14), 'accepted', NULL),

(7, 7, 'Орбита', 'Mega Center', 'premier', 9,
 calc_price('premier', 9), 'waiting', 'Жайлы көлік'),

(8, 8, 'Республика алаңы', 'Атакент', 'econom', 6,
 calc_price('econom', 6), 'onway', NULL);

UPDATE orders
SET status = 'done',
    finished_at = NOW()
WHERE id IN (2, 3, 4);

SELECT * FROM order_logs;

SELECT id, name, total_orders
FROM drivers;

SELECT * FROM users;

SELECT * FROM drivers;

SELECT * FROM orders;

SELECT * FROM v_active_orders;

SELECT * FROM order_logs;

SELECT
    tariff,
    distance_km,
    calc_price(tariff, distance_km) AS calculated_price
FROM orders;

SELECT status, COUNT(*) AS total
FROM orders
GROUP BY status;

SELECT name, rating, total_orders, is_online
FROM drivers
ORDER BY total_orders DESC;