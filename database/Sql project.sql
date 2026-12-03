--
-- PostgreSQL database dump
--

\restrict eO2EQOyWawDCoE2Ni1eW3CWFoO8Ugg1Q43T4WkKDMQjKiQgj3HaDke3CDDM3Ghe

-- Dumped from database version 18.6
-- Dumped by pg_dump version 18.6

-- Started on 2026-12-03 11:51:03

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- TOC entry 228 (class 1255 OID 33792)
-- Name: calc_price(character varying, numeric); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.calc_price(p_tariff character varying, p_km numeric) RETURNS integer
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.calc_price(p_tariff character varying, p_km numeric) OWNER TO postgres;

--
-- TOC entry 229 (class 1255 OID 33793)
-- Name: log_order_status(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.log_order_status() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.log_order_status() OWNER TO postgres;

--
-- TOC entry 230 (class 1255 OID 33795)
-- Name: update_driver_orders(); Type: FUNCTION; Schema: public; Owner: postgres
--

CREATE FUNCTION public.update_driver_orders() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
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
$$;


ALTER FUNCTION public.update_driver_orders() OWNER TO postgres;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- TOC entry 222 (class 1259 OID 33731)
-- Name: drivers; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.drivers (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    phone character varying(20) NOT NULL,
    car_number character varying(20),
    rating numeric(3,2) DEFAULT 5.00,
    total_orders integer DEFAULT 0,
    is_online boolean DEFAULT true,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.drivers OWNER TO postgres;

--
-- TOC entry 221 (class 1259 OID 33730)
-- Name: drivers_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.drivers_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.drivers_id_seq OWNER TO postgres;

--
-- TOC entry 5071 (class 0 OID 0)
-- Dependencies: 221
-- Name: drivers_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.drivers_id_seq OWNED BY public.drivers.id;


--
-- TOC entry 226 (class 1259 OID 33774)
-- Name: order_logs; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.order_logs (
    id integer NOT NULL,
    order_id integer,
    old_status character varying(20),
    new_status character varying(20),
    changed_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.order_logs OWNER TO postgres;

--
-- TOC entry 225 (class 1259 OID 33773)
-- Name: order_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.order_logs_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.order_logs_id_seq OWNER TO postgres;

--
-- TOC entry 5072 (class 0 OID 0)
-- Dependencies: 225
-- Name: order_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.order_logs_id_seq OWNED BY public.order_logs.id;


--
-- TOC entry 224 (class 1259 OID 33747)
-- Name: orders; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.orders (
    id integer NOT NULL,
    user_id integer,
    driver_id integer,
    from_address text NOT NULL,
    to_address text NOT NULL,
    tariff character varying(20) DEFAULT 'econom'::character varying,
    distance_km numeric(6,2) DEFAULT 0,
    price integer DEFAULT 0,
    status character varying(20) DEFAULT 'waiting'::character varying,
    comment text,
    created_at timestamp without time zone DEFAULT now(),
    finished_at timestamp without time zone
);


ALTER TABLE public.orders OWNER TO postgres;

--
-- TOC entry 223 (class 1259 OID 33746)
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.orders_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.orders_id_seq OWNER TO postgres;

--
-- TOC entry 5073 (class 0 OID 0)
-- Dependencies: 223
-- Name: orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;


--
-- TOC entry 220 (class 1259 OID 33717)
-- Name: users; Type: TABLE; Schema: public; Owner: postgres
--

CREATE TABLE public.users (
    id integer NOT NULL,
    name character varying(100) NOT NULL,
    phone character varying(20) NOT NULL,
    password character varying(100) NOT NULL,
    created_at timestamp without time zone DEFAULT now()
);


ALTER TABLE public.users OWNER TO postgres;

--
-- TOC entry 219 (class 1259 OID 33716)
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: postgres
--

CREATE SEQUENCE public.users_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


ALTER SEQUENCE public.users_id_seq OWNER TO postgres;

--
-- TOC entry 5074 (class 0 OID 0)
-- Dependencies: 219
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: postgres
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- TOC entry 227 (class 1259 OID 33787)
-- Name: v_active_orders; Type: VIEW; Schema: public; Owner: postgres
--

CREATE VIEW public.v_active_orders AS
 SELECT o.id AS order_id,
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
   FROM ((public.orders o
     LEFT JOIN public.users u ON ((u.id = o.user_id)))
     LEFT JOIN public.drivers d ON ((d.id = o.driver_id)))
  WHERE ((o.status)::text = ANY ((ARRAY['waiting'::character varying, 'accepted'::character varying, 'onway'::character varying])::text[]))
  ORDER BY o.created_at DESC;


ALTER VIEW public.v_active_orders OWNER TO postgres;

--
-- TOC entry 4880 (class 2604 OID 33734)
-- Name: drivers id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.drivers ALTER COLUMN id SET DEFAULT nextval('public.drivers_id_seq'::regclass);


--
-- TOC entry 4891 (class 2604 OID 33777)
-- Name: order_logs id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.order_logs ALTER COLUMN id SET DEFAULT nextval('public.order_logs_id_seq'::regclass);


--
-- TOC entry 4885 (class 2604 OID 33750)
-- Name: orders id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);


--
-- TOC entry 4878 (class 2604 OID 33720)
-- Name: users id; Type: DEFAULT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- TOC entry 5061 (class 0 OID 33731)
-- Dependencies: 222
-- Data for Name: drivers; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.drivers (id, name, phone, car_number, rating, total_orders, is_online, created_at) FROM stdin;
2	Диас	+77753333333	777XYZ01	5.00	0	f	2026-11-30 19:54:25.466475
1	Нұрлан	+77752222222	123ABC01	5.00	1	f	2026-11-30 19:54:25.466475
\.


--
-- TOC entry 5065 (class 0 OID 33774)
-- Dependencies: 226
-- Data for Name: order_logs; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.order_logs (id, order_id, old_status, new_status, changed_at) FROM stdin;
1	1	accepted	done	2026-11-30 19:54:25.466475
\.


--
-- TOC entry 5063 (class 0 OID 33747)
-- Dependencies: 224
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.orders (id, user_id, driver_id, from_address, to_address, tariff, distance_km, price, status, comment, created_at, finished_at) FROM stdin;
1	1	1	Арғымақ көшесі	Медеу	econom	8.50	1975	done	\N	2026-11-30 19:54:25.466475	\N
2	1	1	Арғымақ көшесі	Медеу	econom	8.50	1975	accepted	\N	2026-11-30 19:55:00.935715	\N
3	2	2	Түркебаев көшесі,  Бостандық ауданы	4А,  Байтұрсынұлы көшесі	comfort	7.01	2402	accepted	\N	2026-11-30 19:59:43.368443	\N
4	2	\N	Түркебаев көшесі,  Бостандық ауданы	4А,  Байтұрсынұлы көшесі	comfort	7.01	2402	waiting	\N	2026-11-30 19:59:46.193705	\N
5	1	1	Арғымақ көшесі	Медеу	econom	8.50	1975	accepted	\N	2026-12-03 11:38:56.61369	\N
\.


--
-- TOC entry 5059 (class 0 OID 33717)
-- Dependencies: 220
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: postgres
--

COPY public.users (id, name, phone, password, created_at) FROM stdin;
1	Али	+77751111111	1234	2026-11-30 19:54:25.466475
2	Myrzabek	+7 771 352 87 39	Myrza2007	2026-11-30 19:55:40.974324
\.


--
-- TOC entry 5075 (class 0 OID 0)
-- Dependencies: 221
-- Name: drivers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.drivers_id_seq', 7, true);


--
-- TOC entry 5076 (class 0 OID 0)
-- Dependencies: 225
-- Name: order_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.order_logs_id_seq', 1, true);


--
-- TOC entry 5077 (class 0 OID 0)
-- Dependencies: 223
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.orders_id_seq', 12, true);


--
-- TOC entry 5078 (class 0 OID 0)
-- Dependencies: 219
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.users_id_seq', 9, true);


--
-- TOC entry 4898 (class 2606 OID 33745)
-- Name: drivers drivers_phone_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.drivers
    ADD CONSTRAINT drivers_phone_key UNIQUE (phone);


--
-- TOC entry 4900 (class 2606 OID 33743)
-- Name: drivers drivers_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.drivers
    ADD CONSTRAINT drivers_pkey PRIMARY KEY (id);


--
-- TOC entry 4904 (class 2606 OID 33781)
-- Name: order_logs order_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.order_logs
    ADD CONSTRAINT order_logs_pkey PRIMARY KEY (id);


--
-- TOC entry 4902 (class 2606 OID 33762)
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- TOC entry 4894 (class 2606 OID 33729)
-- Name: users users_phone_key; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_phone_key UNIQUE (phone);


--
-- TOC entry 4896 (class 2606 OID 33727)
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- TOC entry 4908 (class 2620 OID 33828)
-- Name: orders trg_driver_orders; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_driver_orders AFTER UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.update_driver_orders();


--
-- TOC entry 4909 (class 2620 OID 33827)
-- Name: orders trg_order_status; Type: TRIGGER; Schema: public; Owner: postgres
--

CREATE TRIGGER trg_order_status AFTER UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.log_order_status();


--
-- TOC entry 4907 (class 2606 OID 33782)
-- Name: order_logs order_logs_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.order_logs
    ADD CONSTRAINT order_logs_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id);


--
-- TOC entry 4905 (class 2606 OID 33768)
-- Name: orders orders_driver_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES public.drivers(id);


--
-- TOC entry 4906 (class 2606 OID 33763)
-- Name: orders orders_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: postgres
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id);


-- Completed on 2026-12-03 11:51:03

--
-- PostgreSQL database dump complete
--

\unrestrict eO2EQOyWawDCoE2Ni1eW3CWFoO8Ugg1Q43T4WkKDMQjKiQgj3HaDke3CDDM3Ghe

