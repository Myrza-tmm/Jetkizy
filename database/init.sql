drop view if exists v_waiting_orders cascade;
drop view if exists v_active_orders cascade;
drop view if exists v_driver_stats cascade;
drop view if exists v_daily_report cascade;
drop view if exists v_tariff_report cascade;

create extension if not exists "pgcrypto";

create table if not exists users (
  id bigint generated always as identity primary key,
  name text not null,
  phone text not null unique,
  password text not null,
  created_at timestamptz default now()
);

create table if not exists drivers (
  id bigint generated always as identity primary key,
  phone text not null unique,
  car_model text,
  car_number text,
  license text,
  rating numeric(3,2) default 5.00,
  total_trips int default 0,
  total_earned bigint default 0,
  is_online boolean default true,
  lat double precision,
  lng double precision,
  last_location_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists orders (
  id bigint generated always as identity primary key,
  user_id bigint references users(id) on delete set null,
  passenger_id bigint,
  driver_id bigint,
  driver_phone text,
  driver_lat double precision,
  driver_lng double precision,
  driver_updated_at timestamptz,
  from_address text not null,
  to_address text not null,
  from_lat double precision,
  from_lng double precision,
  to_lat double precision,
  to_lng double precision,
  tariff text not null default 'econom',
  distance_km numeric(10,2) default 0,
  price bigint not null default 0,
  comment text default '',
  status text not null default 'waiting',
  accepted_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  constraint orders_status_check check (status in ('waiting','new','accepted','to_pickup','to_destination','completed','cancelled')),
  constraint orders_price_check check (price >= 0),
  constraint orders_distance_check check (distance_km >= 0)
);

create table if not exists order_events (
  id bigint generated always as identity primary key,
  order_id bigint not null references orders(id) on delete cascade,
  old_status text,
  new_status text,
  driver_phone text,
  note text,
  created_at timestamptz default now()
);

create table if not exists driver_daily_stats (
  id bigint generated always as identity primary key,
  driver_phone text not null,
  day date not null default current_date,
  trips int default 0,
  earned bigint default 0,
  unique(driver_phone, day)
);

alter table drivers add column if not exists rating numeric(3,2) default 5.00;
alter table drivers add column if not exists total_trips int default 0;
alter table drivers add column if not exists total_earned bigint default 0;
alter table drivers add column if not exists is_online boolean default true;
alter table drivers add column if not exists lat double precision;
alter table drivers add column if not exists lng double precision;
alter table drivers add column if not exists last_location_at timestamptz;
alter table drivers add column if not exists car_model text;
alter table drivers add column if not exists car_number text;
alter table drivers add column if not exists license text;

alter table orders add column if not exists comment text default '';
alter table orders add column if not exists driver_phone text;
alter table orders add column if not exists driver_lat double precision;
alter table orders add column if not exists driver_lng double precision;
alter table orders add column if not exists driver_updated_at timestamptz;
alter table orders add column if not exists accepted_at timestamptz;
alter table orders add column if not exists started_at timestamptz;
alter table orders add column if not exists completed_at timestamptz;
alter table orders add column if not exists cancelled_at timestamptz;
alter table orders add column if not exists updated_at timestamptz default now();
alter table orders add column if not exists passenger_id bigint;
alter table orders add column if not exists driver_id bigint;
alter table orders add column if not exists from_lat double precision;
alter table orders add column if not exists from_lng double precision;
alter table orders add column if not exists to_lat double precision;
alter table orders add column if not exists to_lng double precision;
alter table orders add column if not exists distance_km numeric(10,2) default 0;
alter table orders add column if not exists tariff text default 'econom';

alter table users add column if not exists name text;
alter table users add column if not exists phone text;

create index if not exists idx_orders_status on orders(status);
create index if not exists idx_orders_user_active on orders(user_id, status) where status in ('waiting','new','accepted','to_pickup','to_destination');
create index if not exists idx_orders_driver on orders(driver_phone, status);
create index if not exists idx_orders_created on orders(created_at desc);
create index if not exists idx_orders_tariff on orders(tariff);
create index if not exists idx_order_events_order on order_events(order_id, created_at desc);
create index if not exists idx_drivers_phone on drivers(phone);
create index if not exists idx_drivers_online on drivers(is_online) where is_online = true;

alter table orders drop constraint if exists orders_tariff_check;
alter table orders drop constraint if exists orders_tariff_chk;
alter table orders drop constraint if exists tariff_check;
alter table orders drop constraint if exists orders_driver_id_fkey;

create or replace function calc_price(p_tariff text, p_km numeric)
returns bigint language plpgsql immutable as $$
declare v_base bigint; v_per_km bigint;
begin
  case p_tariff
    when 'econom' then v_base := 700; v_per_km := 150;
    when 'comfort' then v_base := 1000; v_per_km := 200;
    when 'comfort-plus' then v_base := 1200; v_per_km := 250;
    when 'business' then v_base := 1800; v_per_km := 350;
    when 'premier' then v_base := 2500; v_per_km := 500;
    when 'delivery' then v_base := 500; v_per_km := 200;
    when 'cargo' then v_base := 3500; v_per_km := 300;
    else v_base := 700; v_per_km := 150;
  end case;
  return v_base + ceil(p_km * v_per_km)::bigint;
end;
$$;

create or replace function create_order(
  p_user_id bigint, p_from_address text, p_to_address text,
  p_from_lat double precision, p_from_lng double precision,
  p_to_lat double precision, p_to_lng double precision,
  p_tariff text, p_distance_km numeric, p_price bigint, p_comment text default ''
) returns orders language plpgsql as $$
declare v_order orders; v_price bigint;
begin
  if p_from_address is null or p_from_address = '' then raise exception 'from_address бос болмауы керек'; end if;
  if p_to_address is null or p_to_address = '' then raise exception 'to_address бос болмауы керек'; end if;
  if p_price is null or p_price < 0 then v_price := calc_price(p_tariff, coalesce(p_distance_km, 0));
  else v_price := p_price; end if;
  insert into orders (user_id, passenger_id, from_address, to_address, from_lat, from_lng, to_lat, to_lng, tariff, distance_km, price, comment, status)
  values (p_user_id, p_user_id, p_from_address, p_to_address, p_from_lat, p_from_lng, p_to_lat, p_to_lng, p_tariff, coalesce(p_distance_km, 0), v_price, coalesce(p_comment,''), 'waiting')
  returning * into v_order;
  insert into order_events (order_id, old_status, new_status, note) values (v_order.id, null, 'waiting', 'Заказ құрылды: ' || p_tariff);
  return v_order;
end;
$$;

create or replace function accept_order(p_order_id bigint, p_driver_phone text, p_driver_lat double precision default null, p_driver_lng double precision default null)
returns orders language plpgsql as $$
declare v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'Заказ табылмады: %', p_order_id; end if;
  if v_order.status not in ('waiting','new') then raise exception 'Бұл заказды басқа жүргізуші алып қойған'; end if;
  update orders set status='accepted', driver_phone=p_driver_phone, driver_lat=coalesce(p_driver_lat, driver_lat), driver_lng=coalesce(p_driver_lng, driver_lng), driver_updated_at=now(), accepted_at=now(), updated_at=now()
  where id=p_order_id returning * into v_order;
  return v_order;
end;
$$;

create or replace function start_trip(p_order_id bigint, p_driver_phone text)
returns orders language plpgsql as $$
declare v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'Заказ табылмады'; end if;
  if v_order.status not in ('accepted','to_pickup') then raise exception 'Бұл статуста сапарды бастау мүмкін емес: %', v_order.status; end if;
  update orders set status='to_destination', started_at=now(), updated_at=now() where id=p_order_id returning * into v_order;
  return v_order;
end;
$$;

create or replace function complete_order(p_order_id bigint, p_driver_phone text)
returns orders language plpgsql as $$
declare v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'Заказ табылмады'; end if;
  if v_order.status not in ('accepted','to_pickup','to_destination') then raise exception 'Аяқтау мүмкін емес, статус: %', v_order.status; end if;
  update orders set status='completed', completed_at=now(), updated_at=now() where id=p_order_id returning * into v_order;
  return v_order;
end;
$$;

create or replace function cancel_order(p_order_id bigint, p_by text default 'passenger')
returns orders language plpgsql as $$
declare v_order orders;
begin
  select * into v_order from orders where id = p_order_id for update;
  if not found then raise exception 'Заказ табылмады'; end if;
  if v_order.status = 'completed' then raise exception 'Аяқталған заказды болдырмау мүмкін емес'; end if;
  update orders set status='cancelled', cancelled_at=now(), driver_phone=case when p_by='driver' then null else driver_phone end, updated_at=now()
  where id=p_order_id returning * into v_order;
  return v_order;
end;
$$;

create or replace function update_driver_location(p_phone text, p_lat double precision, p_lng double precision)
returns void language plpgsql as $$
begin
  update drivers set lat=p_lat, lng=p_lng, last_location_at=now() where phone=p_phone;
  update orders set driver_lat=p_lat, driver_lng=p_lng, driver_updated_at=now() where driver_phone=p_phone and status in ('accepted','to_pickup','to_destination');
end;
$$;

create or replace function trg_set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end;
$$;
drop trigger if exists trg_orders_updated_at on orders;
create trigger trg_orders_updated_at before update on orders for each row execute function trg_set_updated_at();

create or replace function trg_validate_order() returns trigger language plpgsql as $$
begin
  if new.price < 0 then raise exception 'Баға 0-ден кіші бола алмайды'; end if;
  if new.tariff in ('econom','comfort','business') and new.price < 300 then raise exception 'Такси бағасы 300₸-ден төмен бола алмайды'; end if;
  if new.status = 'completed' and new.completed_at is null then new.completed_at := now(); end if;
  return new;
end;
$$;
drop trigger if exists trg_orders_validate on orders;
create trigger trg_orders_validate before insert or update on orders for each row execute function trg_validate_order();

create or replace function trg_log_order_status() returns trigger language plpgsql as $$
begin
  if old.status is distinct from new.status then
    insert into order_events (order_id, old_status, new_status, driver_phone, note)
    values (new.id, old.status, new.status, new.driver_phone,
      case new.status
        when 'accepted' then 'Жүргізуші қабылдады'
        when 'to_destination' then 'Сапар басталды'
        when 'completed' then 'Сапар аяқталды, ' || new.price || '₸'
        when 'cancelled' then 'Заказ болдырмады'
        else 'Статус өзгерді' end);
  end if;
  return new;
end;
$$;
drop trigger if exists trg_orders_log_status on orders;
create trigger trg_orders_log_status after update on orders for each row execute function trg_log_order_status();

create or replace function trg_fill_driver_stats() returns trigger language plpgsql as $$
begin
  if new.status = 'completed' and (old.status is distinct from 'completed') and new.driver_phone is not null then
    update drivers set total_trips = total_trips + 1, total_earned = total_earned + new.price where phone = new.driver_phone;
    insert into driver_daily_stats (driver_phone, day, trips, earned)
    values (new.driver_phone, coalesce(new.completed_at, now())::date, 1, new.price)
    on conflict (driver_phone, day) do update set trips = driver_daily_stats.trips + 1, earned = driver_daily_stats.earned + new.price;
  end if;
  return new;
end;
$$;
drop trigger if exists trg_orders_fill_stats on orders;
create trigger trg_orders_fill_stats after update on orders for each row execute function trg_fill_driver_stats();

drop view if exists v_waiting_orders cascade;
create view v_waiting_orders as
select o.id, o.from_address, o.to_address, o.tariff, o.distance_km, o.price, o.comment, o.status, o.created_at,
  u.name as passenger_name, u.phone as passenger_phone,
  case when o.tariff='delivery' then '🛵 Жеткізу' when o.tariff='cargo' then '🚚 Жүк' else '🚕 Такси' end as service_label
from orders o left join users u on u.id = o.user_id
where o.status in ('waiting','new') order by o.created_at desc;

drop view if exists v_active_orders cascade;
create view v_active_orders as
select o.id, o.user_id, o.passenger_id, o.driver_id, o.driver_phone, o.driver_lat, o.driver_lng, o.driver_updated_at,
  o.from_address, o.to_address, o.from_lat, o.from_lng, o.to_lat, o.to_lng, o.tariff, o.distance_km, o.price, o.comment, o.status,
  o.accepted_at, o.started_at, o.completed_at, o.cancelled_at, o.created_at, o.updated_at,
  d.car_model, d.car_number, d.rating as driver_rating
from orders o left join drivers d on d.phone = o.driver_phone
where o.status in ('waiting','new','accepted','to_pickup','to_destination');

drop view if exists v_driver_stats cascade;
create view v_driver_stats as
select d.phone, d.car_model, d.car_number, d.rating, d.total_trips, d.total_earned,
  coalesce(count(o.id) filter (where o.status='completed'),0) as completed_trips,
  coalesce(count(o.id) filter (where o.status='cancelled'),0) as cancelled_trips,
  coalesce(sum(o.price) filter (where o.status='completed' and o.created_at >= current_date),0) as earned_today,
  coalesce(count(o.id) filter (where o.status='completed' and o.created_at >= current_date),0) as trips_today
from drivers d left join orders o on o.driver_phone = d.phone
group by d.phone, d.car_model, d.car_number, d.rating, d.total_trips, d.total_earned;

drop view if exists v_daily_report cascade;
create view v_daily_report as
select current_date as day,
  count(*) filter (where status='completed') as completed,
  count(*) filter (where status='cancelled') as cancelled,
  count(*) filter (where status in ('waiting','new')) as waiting,
  coalesce(sum(price) filter (where status='completed'),0) as total_earned,
  coalesce(avg(price) filter (where status='completed'),0)::bigint as avg_price
from orders where created_at >= current_date;

drop view if exists v_tariff_report cascade;
create view v_tariff_report as
select tariff, count(*) as total, count(*) filter (where status='completed') as completed,
  coalesce(sum(price) filter (where status='completed'),0) as earned
from orders group by tariff order by total desc;

alter table users enable row level security;
alter table drivers enable row level security;
alter table orders enable row level security;
alter table order_events enable row level security;
alter table driver_daily_stats enable row level security;

drop policy if exists "allow all users" on users;
drop policy if exists "allow all drivers" on drivers;
drop policy if exists "allow all orders" on orders;
drop policy if exists "allow all order_events" on order_events;
drop policy if exists "allow all driver_daily_stats" on driver_daily_stats;

create policy "allow all users" on users for all using (true) with check (true);
create policy "allow all drivers" on drivers for all using (true) with check (true);
create policy "allow all orders" on orders for all using (true) with check (true);
create policy "allow all order_events" on order_events for all using (true) with check (true);
create policy "allow all driver_daily_stats" on driver_daily_stats for all using (true) with check (true);

insert into driver_daily_stats (driver_phone, day, trips, earned)
select driver_phone, coalesce(completed_at, created_at)::date, count(*), sum(price)
from orders where status='completed' and driver_phone is not null
group by driver_phone, coalesce(completed_at, created_at)::date
on conflict (driver_phone, day) do update set trips=excluded.trips, earned=excluded.earned;

update drivers d set total_trips=sub.cnt, total_earned=sub.sum_price
from (select driver_phone, count(*) as cnt, sum(price) as sum_price from orders where status='completed' and driver_phone is not null group by driver_phone) sub
where d.phone = sub.driver_phone;
