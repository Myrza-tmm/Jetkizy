import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../supabaseClient';

type Props = { currentUser: any; onLogout: () => void };
type Status = 'idle' | 'to_pickup' | 'to_destination' | 'done';
type Order = { id: number; price: number; km: number; tariff: string; from_address: string; to_address: string; from_lat: number; from_lng: number; to_lat: number; to_lng: number; status: string };

const icon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41], iconAnchor: [12, 41],
});

function MapFly({ pos }: { pos: [number, number] }) {
  const map = useMap();
  useEffect(() => { map.flyTo(pos, 15); setTimeout(() => map.invalidateSize(), 200); }, [pos, map]);
  return null;
}

export default function DriverDashboard({ currentUser, onLogout }: Props) {
  const [online, setOnline] = useState(false);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [routeTime, setRouteTime] = useState(0);
  const [routeDistance, setRouteDistance] = useState(0);
  const [status, setStatus] = useState<Status>('idle');
  const [activeOrderId, setActiveOrderId] = useState<number | null>(null);
  const [balance, setBalance] = useState(currentUser?.balance || 0);
  const [doneCount, setDoneCount] = useState(currentUser?.completed_orders || 0);
  const [lastEarned, setLastEarned] = useState(0);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const fn = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);

  // 1. Базадан заказдарды алу - аяқталғандар келмейді
  const loadOrders = async () => {
    const { data } = await supabase
      .from('orders')
      .select('*')
      .neq('status', 'completed')
      .order('id', { ascending: false });
    if (data) {
      setOrders(data);
      if (data.length > 0 && !selected) setSelected(data[0]);
    }
  };

  // 2. Балансты алу
  const loadBalance = async () => {
    if (!currentUser?.id) return;
    const { data } = await supabase.from('profiles').select('balance, completed_orders').eq('id', currentUser.id).single();
    if (data) { setBalance(data.balance || 0); setDoneCount(data.completed_orders || 0); }
  };

  useEffect(() => { loadOrders(); loadBalance(); }, []);

  // 3. Realtime - жолаушы жаңа заказ берсе автомат шығады
  useEffect(() => {
    const channel = supabase.channel('orders-change')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, () => loadOrders())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, []);

  useEffect(() => {
    if (!selected) return;
    const fetchRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${selected.from_lng},${selected.from_lat};${selected.to_lng},${selected.to_lat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.routes?.[0]) {
          setRoute(data.routes[0].geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]));
          setRouteDistance(data.routes[0].distance / 1000);
          setRouteTime(Math.round(data.routes[0].duration / 60));
        }
      } catch { setRoute([[selected.from_lat, selected.from_lng], [selected.to_lat, selected.to_lng]]); }
    };
    fetchRoute();
  }, [selected]);

  const handleAccept = async (o: Order) => {
    setActiveOrderId(o.id);
    setStatus('to_pickup');
    setOnline(true);
    await supabase.from('orders').update({ status: 'accepted', driver_id: currentUser?.id }).eq('id', o.id);
  };

  const handleArrived = async () => {
    setStatus('to_destination');
    await supabase.from('orders').update({ status: 'to_destination' }).eq('id', activeOrderId);
  };

  // ЖЕТТІМ - базаға жазу
  const handleFinish = async () => {
    if (!selected) return;
    const newBalance = balance + selected.price;
    const newCount = doneCount + 1;

    // 1. Заказды completed қылу - енді ешқашан тізімге шықпайды
    await supabase.from('orders').update({ status: 'completed' }).eq('id', selected.id);

    // 2. Балансты базада көбейту
    if (currentUser?.id) {
      await supabase.from('profiles').update({ balance: newBalance, completed_orders: newCount }).eq('id', currentUser.id);
    }

    setBalance(newBalance);
    setDoneCount(newCount);
    setLastEarned(selected.price);
    setStatus('done');
  };

  const handleNewOrder = () => {
    const remaining = orders.filter(o => o.id !== activeOrderId);
    setOrders(remaining);
    setStatus('idle');
    setActiveOrderId(null);
    setLastEarned(0);
    if (remaining.length > 0) setSelected(remaining[0]); else setSelected(null);
  };

  const statusText = status === 'to_pickup' ? '🚖 Жолаушыға бара жатырсың' : status === 'to_destination' ? '🛣️ Жолаушыны жеткізіп жатырсың' : status === 'done' ? '✅ Жеткізілді' : '';
  const statusColor = status === 'done' ? '#00A651' : '#FF9500';
  const fromPos: [number, number] = selected ? [selected.from_lat, selected.from_lng] : [43.235, 76.9];
  const toPos: [number, number] = selected ? [selected.to_lat, selected.to_lng] : [43.245, 76.92];

  const list = (
    <>
      <div style={{ background: '#1565D8', margin: -16, marginBottom: 14, padding: '18px 16px', color: '#fff', borderRadius: isMobile ? '0 0 20px 20px' : 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>Сәлем, {currentUser?.name || 'm'} 👋</div>
            <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>{currentUser?.phone} • {currentUser?.car || 'Kia Picanto • 456IBG23'}</div>
          </div>
          <button onClick={onLogout} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: 20, fontWeight: 700, fontSize: 12 }}>Шығу</button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button onClick={() => setOnline(true)} style={{ flex: 1, padding: '11px 0', borderRadius: 12, border: 'none', fontWeight: 800, background: online ? '#fff' : 'rgba(255,255,255,0.2)', color: online ? '#1565D8' : '#fff' }}>🟢 Желіде</button>
          <button onClick={() => setOnline(false)} style={{ flex: 1, padding: '11px 0', borderRadius: 12, border: 'none', fontWeight: 800, background: !online ? '#fff' : 'rgba(255,255,255,0.2)', color: !online ? '#1565D8' : '#fff' }}>⚪ Офлайн</button>
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 14, fontSize: 13 }}>
          <span>💰 Баланс: <b>{balance.toLocaleString('ru-RU')} ₸</b></span>
          <span>📦 Заказ: <b>{doneCount}</b></span>
          {lastEarned > 0 && <span style={{ background: '#00A651', padding: '2px 8px', borderRadius: 20, fontWeight: 800 }}>+{lastEarned} ₸</span>}
        </div>
      </div>

      {activeOrderId !== null && status !== 'idle' && (
        <div style={{ background: statusColor, color: '#fff', borderRadius: 16, padding: 14, marginBottom: 12 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{statusText}</div>
          <div style={{ fontSize: 13, marginTop: 6, opacity: 0.95 }}>Заказ #{activeOrderId} • {routeDistance.toFixed(1)} км • ⏱ ~{routeTime} мин</div>
          {status === 'to_pickup' && <button onClick={handleArrived} style={{ width: '100%', marginTop: 12, padding: '14px 0', borderRadius: 12, border: 'none', background: '#fff', color: '#111', fontWeight: 800, fontSize: 15 }}>📍 Бардым / Жолаушыны алдым</button>}
          {status === 'to_destination' && <button onClick={handleFinish} style={{ width: '100%', marginTop: 12, padding: '14px 0', borderRadius: 12, border: 'none', background: '#111', color: '#fff', fontWeight: 800, fontSize: 15 }}>🏁 Жеттім - Заказды аяқтау</button>}
          {status === 'done' && (
            <>
              <div style={{ textAlign: 'center', marginTop: 10, fontWeight: 800 }}>🎉 +{lastEarned} ₸ балансыңа қосылды</div>
              <button onClick={handleNewOrder} style={{ width: '100%', marginTop: 10, padding: '13px 0', borderRadius: 12, border: 'none', background: '#fff', color: '#111', fontWeight: 800 }}>Жаңа заказ күту</button>
            </>
          )}
        </div>
      )}

      <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 10 }}>Жаңа заказдар</div>
      {orders.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '30px 10px', color: '#888', background: '#F8FAFC', borderRadius: 16 }}>🎉 Барлық заказдар бітті!</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {orders.map(o => {
            const active = selected?.id === o.id;
            const isActiveOrder = activeOrderId === o.id;
            return (
              <div key={o.id} onClick={() => setSelected(o)} style={{ border: active ? '2px solid #1565D8' : '1px solid #EDEDED', borderRadius: 16, padding: 14, cursor: 'pointer', background: active ? '#EEF4FF' : '#fff', opacity: activeOrderId !== null && !isActiveOrder ? 0.6 : 1 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>Заказ #{o.id} {isActiveOrder && <span style={{ fontSize: 11, background: statusColor, color: '#fff', padding: '3px 8px', borderRadius: 20 }}>Белсенді</span>}</b><b style={{ color: '#1565D8' }}>{o.price} ₸</b></div>
                <div style={{ fontSize: 13, color: '#333', marginTop: 8, lineHeight: 1.4 }}>📍 {o.from_address}<br />🏁 {o.to_address}</div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 6 }}>{o.km} км • {o.tariff} • ⏱ ~{Math.round(Number(o.km) * 3)} мин</div>
                {!isActiveOrder && activeOrderId === null && (
                  <button onClick={(e) => { e.stopPropagation(); setSelected(o); handleAccept(o); }} style={{ width: '100%', marginTop: 10, padding: '12px 0', borderRadius: 12, border: 'none', background: '#00A651', color: '#fff', fontWeight: 800 }}>Қабылдау ✓</button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </>
  );

  const map = selected ? (
    <MapContainer center={fromPos} zoom={14} style={{ width: '100%', height: '100%' }} zoomControl={false}>
      <TileLayer url="https://tile2.maps.2gis.com/tiles?x={x}&y={y}&z={z}&v=1" attribution="&copy; 2GIS" />
      <MapFly pos={status === 'to_destination' ? toPos : fromPos} />
      <Marker position={fromPos} icon={icon}><Popup>📍 {selected.from_address}</Popup></Marker>
      <Marker position={toPos} icon={icon}><Popup>🏁 {selected.to_address}</Popup></Marker>
      {route.length > 0 && <Polyline positions={route} pathOptions={{ color: status === 'done' ? '#00A651' : '#1565D8', weight: 6, opacity: 0.95 }} />}
    </MapContainer>
  ) : (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#EEF2FF', fontWeight: 700 }}>🎉 Барлық заказдар бітті</div>
  );

  if (isMobile) {
    return <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', background: '#fff', overflow: 'hidden' }}><div style={{ height: '38vh', flexShrink: 0 }}>{map}</div><div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>{list}</div></div>;
  }
  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden', background: '#fff' }}>
      <div style={{ width: 420, flexShrink: 0, height: '100vh', overflowY: 'auto', padding: 16, borderRight: '1px solid #EDEDED' }}>{list}</div>
      <div style={{ flex: 1, height: '100vh', position: 'relative' }}>
        <div style={{ position: 'absolute', top: 12, left: 12, zIndex: 1000, background: '#fff', padding: '10px 14px', borderRadius: 12, boxShadow: '0 4px 16px rgba(0,0,0,0.2)', fontWeight: 700, fontSize: 13 }}>
          {selected ? `📍 Заказ #${selected.id} • ${selected.price} ₸ • ⏱ ~${routeTime} мин` : '🎉 Барлық заказдар бітті'}
        </div>
        {map}
      </div>
    </div>
  );
}