require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
app.use(cors());
app.use(express.json());

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

function normalizeTariff(t) {
  if (!t) return 'econom';
  const s = String(t).toLowerCase();
  if (s.includes('эконом') || s.includes('econom')) return 'econom';
  if (s.includes('комфорт-плюс') || s.includes('comfort-plus')) return 'comfort-plus';
  if (s.includes('комфорт') || s.includes('comfort')) return 'comfort';
  if (s.includes('бизнес') || s.includes('business')) return 'business';
  if (s.includes('премьер') || s.includes('premier')) return 'premier';
  return 'econom';
}

app.get('/', (req, res) => {
  res.json({ status: 'ok', message: 'Jetkizy backend is working' });
});

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.post('/api/register', async (req, res) => {
  const { name, phone, password } = req.body;
  if (!name || !phone || !password) return res.status(400).json({ message: 'Барлығын толтыр!' });
  try {
    const result = await pool.query(
      'INSERT INTO users (name, phone, password) VALUES ($1, $2, $3) RETURNING id, name, phone',
      [name, phone, password]
    );
    res.json({ message: 'Тіркелу сәтті!', user: result.rows[0] });
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ message: 'Бұл нөмір тіркелген!' });
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

app.post('/api/login', async (req, res) => {
  try {
    const { phone, password } = req.body;
    const result = await pool.query(
      'SELECT id, name, phone FROM users WHERE phone = $1 AND password = $2',
      [phone, password]
    );
    if (result.rows.length === 0) return res.status(401).json({ message: 'Нөмір немесе құпия сөз қате!' });
    res.json({ message: 'Қош келдіңіз!', user: result.rows[0] });
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

app.post('/api/driver-register', async (req, res) => {
  const { name, phone, password, carModel, carNumber, license } = req.body;
  if (!name || !phone || !password || !carModel || !carNumber || !license) {
    return res.status(400).json({ message: 'Барлығын толтыр!' });
  }
  try {
    const userRes = await pool.query(
      'INSERT INTO users (name, phone, password) VALUES ($1, $2, $3) RETURNING id, name, phone',
      [name, phone, password]
    );
    const user = userRes.rows[0];
    try {
      await pool.query(
        'INSERT INTO drivers (name, phone, car_number, car_model, license, user_id, is_online) VALUES ($1, $2, $3, $4, $5, $6, true)',
        [name, phone, carNumber, carModel, license, user.id]
      );
    } catch (driverErr) {
      console.log('Driver таблицасына қосылмады:', driverErr.message);
    }
    res.json({ message: 'Жүргізуші тіркелді!', user });
  } catch (e) {
    if (e.code === '23505') return res.status(400).json({ message: 'Бұл нөмір тіркелген!' });
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

app.post('/api/order', async (req, res) => {
  const { userId, from, to, from_address, to_address, tariff, distance, distance_km, price } = req.body;
  const fromAddr = from_address || from;
  const toAddr = to_address || to;
  const km = parseFloat(distance_km ?? distance ?? 0);
  const cleanTariff = normalizeTariff(tariff);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const priceRes = await client.query('SELECT calc_price($1, $2) AS p', [cleanTariff, km]);
    const finalPrice = price ? Math.round(Number(price)) : priceRes.rows[0].p;
    const driverRes = await client.query('SELECT id FROM drivers WHERE is_online = true ORDER BY id LIMIT 1');
    const driverId = driverRes.rows[0]?.id || null;
    const orderRes = await client.query(
      `INSERT INTO orders (user_id, driver_id, from_address, to_address, tariff, distance_km, price, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
      [userId || 1, driverId, fromAddr, toAddr, cleanTariff, km, finalPrice, driverId ? 'accepted' : 'waiting']
    );
    if (driverId) {
      await client.query('UPDATE drivers SET is_online = false WHERE id = $1', [driverId]);
    }
    await client.query('COMMIT');
    res.json(orderRes.rows[0]);
  } catch (e) {
    await client.query('ROLLBACK');
    console.error(e);
    res.status(500).json({ message: 'Заказ сақталмады' });
  } finally {
    client.release();
  }
});

app.get('/api/orders', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM v_active_orders');
    res.json(result.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

app.get('/api/orders/all', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM orders ORDER BY id DESC');
    res.json(result.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

app.get('/api/drivers', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM drivers ORDER BY id');
    res.json(result.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

app.put('/api/order/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const result = await pool.query(
      "UPDATE orders SET status = $1, finished_at = CASE WHEN $1 = 'done' THEN NOW() ELSE finished_at END WHERE id = $2 RETURNING *",
      [status, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ message: 'Заказ табылмады' });
    res.json(result.rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

app.get('/api/logs', async (req, res) => {
  try {
    const result = await pool.query('SELECT * FROM order_logs ORDER BY id DESC');
    res.json(result.rows);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

app.get('/api/calc-price', async (req, res) => {
  try {
    const { tariff, km } = req.query;
    const result = await pool.query('SELECT calc_price($1, $2) AS price', [normalizeTariff(tariff), parseFloat(km || 0)]);
    res.json(result.rows[0]);
  } catch (e) {
    console.error(e);
    res.status(500).json({ message: 'Сервер қатесі' });
  }
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => console.log(`✅ Backend: http://localhost:${PORT}`));