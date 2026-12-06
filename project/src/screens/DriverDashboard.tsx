import { useState, useEffect } from 'react';
import { supabase } from '../supabaseClient';

type User = {
  name: string;
  phone: string;
  carModel?: string;
  carNumber?: string;
  car?: string;
  plate?: string;
};

type Props = {
  user: User;
  onLogout: () => void;
};

export default function DriverDashboard({ user, onLogout }: Props) {
  const [orders, setOrders] = useState<any[]>([]);
  const [isOnline, setIsOnline] = useState(true);
  const [todayEarnings, setTodayEarnings] = useState(0);
  const [totalOrders, setTotalOrders] = useState(0);

  const loadOrders = async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .eq('status', 'waiting')
      .order('created_at', { ascending: false });
    if (!error && data) setOrders(data);
  };

  const loadStats = async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('price')
      .eq('driver_phone', user.phone)
      .in('status', ['accepted', 'completed']);
    if (!error && data) {
      setTotalOrders(data.length);
      setTodayEarnings(data.reduce((sum, o) => sum + (o.price || 0), 0));
    }
  };

  useEffect(() => {
    loadOrders();
    loadStats();
    const interval = setInterval(loadOrders, 3000);
    return () => clearInterval(interval);
  }, []);

  const handleAccept = async (id: string) => {
    const { error } = await supabase
      .from('orders')
      .update({ status: 'accepted', driver_phone: user.phone })
      .eq('id', id);
    if (error) return alert('Қате: ' + error.message);
    alert('Заказ қабылданды! ✅');
    loadOrders();
    loadStats();
  };

  const carName = (user as any).carModel || (user as any).car || 'Көлік';
  const plate = (user as any).carNumber || (user as any).plate || '';

  return (
    <div style={{ minHeight: '100vh', background: '#eef2f7', fontFamily: 'sans-serif', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 420, background: '#eef2f7', paddingBottom: 20 }}>
        <div style={{ background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', padding: '20px 16px 24px', borderBottomLeftRadius: 24, borderBottomRightRadius: 24, color: 'white' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 'bold' }}>Сәлем, {user.name} 👋</div>
              <div style={{ fontSize: 13, opacity: 0.9, marginTop: 6 }}>{user.phone}</div>
              <div style={{ fontSize: 13, opacity: 0.9 }}>{carName} • {plate}</div>
            </div>
            <button onClick={onLogout} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white', padding: '8px 14px', borderRadius: 20, cursor: 'pointer', fontSize: 13, fontWeight: 'bold' }}>Шығу</button>
          </div>
          <div style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 16, padding: 14, marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 'bold', fontSize: 15 }}>{isOnline ? '🟢 Желідесің' : '⚪ Офлайнсың'}</div>
              <div style={{ fontSize: 12, opacity: 0.9 }}>{isOnline ? 'Заказдар келіп тұр' : 'Заказ алу үшін желіге шық'}</div>
            </div>
            <button onClick={() => setIsOnline(!isOnline)} style={{ background: 'white', border: 'none', padding: '9px 14px', borderRadius: 20, fontWeight: 'bold', cursor: 'pointer', fontSize: 13, color: '#1d4ed8' }}>
              {isOnline ? 'Офлайн' : 'Желіге шығу'}
            </button>
          </div>
        </div>

        <div style={{ padding: '16px' }}>
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1, background: 'white', borderRadius: 16, padding: 16 }}>
              <div style={{ fontSize: 13, color: '#6b7280' }}>Бүгінгі табыс</div>
              <div style={{ fontSize: 22, fontWeight: 'bold', marginTop: 4 }}>{todayEarnings} ₸</div>
            </div>
            <div style={{ flex: 1, background: 'white', borderRadius: 16, padding: 16 }}>
              <div style={{ fontSize: 13, color: '#6b7280' }}>Заказдар</div>
              <div style={{ fontSize: 22, fontWeight: 'bold', marginTop: 4 }}>{totalOrders}</div>
            </div>
          </div>

          <h3 style={{ margin: '20px 0 12px', fontSize: 17 }}>📩 Жаңа заказдар</h3>

          {isOnline && orders.length === 0 && (
            <div style={{ background: 'white', borderRadius: 16, padding: 22, textAlign: 'center', color: '#6b7280', fontSize: 14, lineHeight: 1.5 }}>
              Әзірге жаңа заказ жоқ.<br />Жолаушы заказ берсе, осы жерге түседі 🚕
            </div>
          )}

          {isOnline && orders.map(o => (
            <div key={o.id} style={{ background: 'white', borderRadius: 16, padding: 16, marginBottom: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.06)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <b>Заказ #{String(o.id).slice(-4)}</b>
                <b style={{ color: '#2563eb' }}>{o.price} ₸</b>
              </div>
              <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.6 }}>
                <div>📍 {o.from_address}</div>
                <div>🏁 {o.to_address}</div>
                <div style={{ color: '#6b7280', fontSize: 13 }}>{o.distance_km} км • {o.tariff}</div>
              </div>
              <button onClick={() => handleAccept(o.id)} style={{ width: '100%', marginTop: 12, padding: 13, borderRadius: 12, border: 'none', background: '#22c55e', color: 'white', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
                Қабылдау ✅
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}