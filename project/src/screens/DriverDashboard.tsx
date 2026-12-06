type User = {
  name: string;
  phone: string;
  car?: string;
  plate?: string;
};

type Order = {
  id: string;
  from: string;
  to: string;
  price: number;
  distance?: string;
  passengerName?: string;
  passengerPhone?: string;
};

type Props = {
  user: User;
  onLogout: () => void;
  orders?: Order[];
  isOnline?: boolean;
  todayEarnings?: number;
  totalOrders?: number;
  onToggleOnline?: () => void;
  onAccept?: (id: string) => void;
};

export default function DriverDashboard({ user, onLogout, orders = [], isOnline = true, todayEarnings = 0, totalOrders = 0, onToggleOnline, onAccept }: Props) {
  return (
    <div style={{ minHeight: '100vh', background: '#eef2f7', fontFamily: 'sans-serif', display: 'flex', justifyContent: 'center' }}>
      <div style={{ width: '100%', maxWidth: 420, background: '#eef2f7', paddingBottom: 20 }}>

        {/* ЖОҒАРҒЫ БӨЛІК - өзіміздің градиентіміз */}
        <div style={{ background: 'linear-gradient(135deg, #2563eb, #1d4ed8)', padding: '20px 16px 24px', borderBottomLeftRadius: 24, borderBottomRightRadius: 24, color: 'white' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <div style={{ fontSize: 22, fontWeight: 'bold' }}>Сәлем, {user.name} 👋</div>
              <div style={{ fontSize: 13, opacity: 0.9, marginTop: 6 }}>{user.phone}</div>
              <div style={{ fontSize: 13, opacity: 0.9 }}>{user.car || 'Көлік'} • {user.plate || ''}</div>
            </div>
            <button onClick={onLogout} style={{ background: 'rgba(255,255,255,0.2)', border: 'none', color: 'white', padding: '8px 14px', borderRadius: 20, cursor: 'pointer', fontSize: 13, fontWeight: 'bold' }}>Шығу</button>
          </div>

          <div style={{ background: 'rgba(255,255,255,0.15)', borderRadius: 16, padding: 14, marginTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontWeight: 'bold', fontSize: 15 }}>{isOnline ? '🟢 Желідесің' : '⚪ Офлайнсың'}</div>
              <div style={{ fontSize: 12, opacity: 0.9 }}>{isOnline ? 'Заказдар келіп тұр' : 'Заказ алу үшін желіге шық'}</div>
            </div>
            {onToggleOnline && (
              <button onClick={onToggleOnline} style={{ background: 'white', border: 'none', padding: '9px 14px', borderRadius: 20, fontWeight: 'bold', cursor: 'pointer', fontSize: 13, color: '#1d4ed8' }}>
                {isOnline ? 'Офлайн' : 'Желіге шығу'}
              </button>
            )}
          </div>
        </div>

        <div style={{ padding: '16px' }}>
          {/* Статистика */}
          <div style={{ display: 'flex', gap: 12 }}>
            <div style={{ flex: 1, background: 'white', borderRadius: 16, padding: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
              <div style={{ fontSize: 13, color: '#6b7280' }}>Бүгінгі табыс</div>
              <div style={{ fontSize: 22, fontWeight: 'bold', marginTop: 4 }}>{todayEarnings} ₸</div>
            </div>
            <div style={{ flex: 1, background: 'white', borderRadius: 16, padding: 16, boxShadow: '0 1px 4px rgba(0,0,0,0.05)' }}>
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
                <b>Заказ #{o.id.slice(-4)}</b>
                <b style={{ color: '#2563eb' }}>{o.price} ₸</b>
              </div>
              <div style={{ marginTop: 10, fontSize: 14, lineHeight: 1.6 }}>
                <div>📍 {o.from}</div>
                <div>🏁 {o.to}</div>
                <div style={{ color: '#6b7280', fontSize: 13 }}>{o.distance || ''} • {o.passengerName || 'Жолаушы'}</div>
              </div>
              {onAccept && (
                <button onClick={() => onAccept(o.id)} style={{ width: '100%', marginTop: 12, padding: 13, borderRadius: 12, border: 'none', background: '#22c55e', color: 'white', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
                  Қабылдау ✅
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}