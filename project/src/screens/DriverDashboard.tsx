import { useState, useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../supabaseClient';

type Props = { currentUser: any; onLogout: () => void };
type Status = 'idle' | 'to_pickup' | 'to_destination' | 'done';

type Order = {
  id: number;
  price: number;
  distance_km: number;
  km?: number;
  tariff: string;
  from_address: string;
  to_address: string;
  from_lat: number | null;
  from_lng: number | null;
  to_lat: number | null;
  to_lng: number | null;
  status: string;
  driver_id?: string | null;
  driver_phone?: string | null;
  user_id?: string | null;
  driver_lat?: number | null;
  driver_lng?: number | null;
};

const DEFAULT_FROM: [number, number] = [43.235, 76.9];
const DEFAULT_TO: [number, number] = [43.245, 76.92];

const icon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const driverIcon = new L.DivIcon({
  html: `<div style="font-size:34px; filter: drop-shadow(0 2px 5px rgba(0,0,0,0.4))">🚖</div>`,
  className: '',
  iconSize: [34, 34],
  iconAnchor: [17, 17],
});

async function geocodeAddress(address: string): Promise<[number, number] | null> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address + ', Алматы')}&limit=1`
    );
    const data = await res.json();
    if (data[0]) return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
  } catch {}
  return null;
}

function MapFly({ from, to, orderId }: { from: [number, number]; to: [number, number]; orderId: number | undefined }) {
  const map = useMap();
  useEffect(() => {
    if (!orderId) return;
    map.fitBounds([from, to], { padding: [50, 50], maxZoom: 15 });
    setTimeout(() => map.invalidateSize(), 200);
  }, [orderId, map]);
  return null;
}

export default function DriverDashboard({ currentUser, onLogout }: Props) {
  const [online, setOnline] = useState(true);
  const [orders, setOrders] = useState<Order[]>([]);
  const [selected, setSelected] = useState<Order | null>(null);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [routeTime, setRouteTime] = useState(0);
  const [routeDistance, setRouteDistance] = useState(0);
  const [status, setStatus] = useState<Status>('idle');
  const [activeOrderId, setActiveOrderId] = useState<number | null>(null);
  const [balance, setBalance] = useState(0);
  const [doneCount, setDoneCount] = useState(0);
  const [lastEarned, setLastEarned] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 900);
  const [geoFrom, setGeoFrom] = useState<[number, number] | null>(null);
  const [geoTo, setGeoTo] = useState<[number, number] | null>(null);
  const [myPos, setMyPos] = useState<[number, number] | null>(null);
  const routeReqId = useRef(0);
  const lastSentRef = useRef(0);

  useEffect(() => {
    const fn = () => setIsMobile(window.innerWidth <= 900);
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);

  const getKm = (o: Order) => Number(o.distance_km ?? o.km ?? 0);

  const loadOrders = async () => {
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .in('status', ['waiting', 'new', 'accepted', 'to_pickup', 'to_destination'])
      .order('id', { ascending: false });
    if (!error && data) {
      const sorted = [...(data as Order[])].sort((a, b) => {
        const rank = (s: string) => (s === 'waiting' || s === 'new' ? 0 : 1);
        return rank(a.status) - rank(b.status) || b.id - a.id;
      });
      setOrders(sorted);
      setSelected((prev) => {
        if (prev) {
          const fresh = sorted.find((d) => d.id === prev.id);
          if (fresh) return fresh;
        }
        return sorted[0] || null;
      });
    }
    setLoading(false);
  };

  const loadDriver = async () => {
    if (!currentUser?.id && !currentUser?.phone) return;
    const query = supabase.from('drivers').select('balance, total_orders');
    const { data } = currentUser?.id
      ? await query.eq('id', currentUser.id).single()
      : await query.eq('phone', currentUser.phone).single();
    if (data) {
      setBalance(data.balance || 0);
      setDoneCount(data.total_orders || 0);
    }
  };

  // === ТҮЗЕТІЛДІ №1: Белсенді заказды тек driver_phone арқылы іздейміз ===
  // Бұрын driver_id арқылы іздейтін, сол foreign key қатесіне алып келетін
  useEffect(() => {
    const restoreActive = async () => {
      const phone = currentUser?.phone;
      if (!phone) return;
      const { data } = await supabase
        .from('orders')
        .select('*')
        .in('status', ['accepted', 'to_pickup', 'to_destination'])
        .eq('driver_phone', phone)
        .order('id', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (data) {
        setActiveOrderId(data.id);
        setSelected(data as Order);
        setStatus(data.status === 'to_destination' ? 'to_destination' : 'to_pickup');
      }
    };
    restoreActive();
    loadOrders();
    loadDriver();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const ch = supabase.channel('orders-change-driver-v2')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, (payload: any) => {
        if (payload.eventType === 'UPDATE' && payload.new?.status === 'cancelled' && payload.new?.id === activeOrderId) {
          alert('Жолаушы заказды болдырмады');
          setActiveOrderId(null);
          setStatus('idle');
        }
        loadOrders();
      })
      .subscribe();
    const timer = setInterval(() => { loadOrders(); }, 3000);
    const onFocus = () => loadOrders();
    const onVisible = () => { if (!document.hidden) loadOrders(); };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      supabase.removeChannel(ch);
      clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrderId]);

  useEffect(() => {
    if (!activeOrderId || !('geolocation' in navigator)) return;
    const sendPos = (lat: number, lng: number) => {
      const now = Date.now();
      if (now - lastSentRef.current < 3000) return;
      lastSentRef.current = now;
      setMyPos([lat, lng]);
      supabase.from('orders').update({
        driver_lat: lat,
        driver_lng: lng,
        driver_updated_at: new Date().toISOString(),
      }).eq('id', activeOrderId);
    };
    const watchId = navigator.geolocation.watchPosition(
      (pos) => sendPos(pos.coords.latitude, pos.coords.longitude),
      () => {},
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 10000 }
    );
    navigator.geolocation.getCurrentPosition(
      (pos) => sendPos(pos.coords.latitude, pos.coords.longitude),
      () => {},
      { enableHighAccuracy: true }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeOrderId]);

  const fromPos: [number, number] =
    geoFrom ??
    (selected?.from_lat && selected?.from_lng ? [selected.from_lat, selected.from_lng] : DEFAULT_FROM);
  const toPos: [number, number] =
    geoTo ??
    (selected?.to_lat && selected?.to_lng ? [selected.to_lat, selected.to_lng] : DEFAULT_TO);

  useEffect(() => {
    if (!selected?.from_address || !selected?.to_address) return;
    if (selected.from_lat && selected.to_lat) {
      setGeoFrom([selected.from_lat, selected.from_lng!]);
      setGeoTo([selected.to_lat, selected.to_lng!]);
      return;
    }
    setGeoFrom(null);
    setGeoTo(null);
    let cancelled = false;
    (async () => {
      const f = await geocodeAddress(selected.from_address);
      const t = await geocodeAddress(selected.to_address);
      if (!cancelled) {
        if (f) setGeoFrom(f);
        if (t) setGeoTo(t);
      }
    })();
    return () => { cancelled = true; };
  }, [selected?.id]);

  useEffect(() => {
    if (!selected) return;
    setRoute([]);
    const myReq = ++routeReqId.current;
    const fLat = fromPos[0];
    const fLng = fromPos[1];
    const tLat = toPos[0];
    const tLng = toPos[1];
    const fetchRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${fLng},${fLat};${tLng},${tLat}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();
        if (routeReqId.current !== myReq) return;
        if (data.routes?.[0]) {
          setRoute(data.routes[0].geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]));
          setRouteDistance(data.routes[0].distance / 1000);
          setRouteTime(Math.round(data.routes[0].duration / 60));
        } else {
          setRoute([[fLat, fLng], [tLat, tLng]]);
          setRouteDistance(getKm(selected));
          setRouteTime(Math.round(getKm(selected) * 3));
        }
      } catch {
        if (routeReqId.current !== myReq) return;
        setRoute([[fLat, fLng], [tLat, tLng]]);
        setRouteDistance(getKm(selected));
        setRouteTime(Math.round(getKm(selected) * 3));
      }
    };
    fetchRoute();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id, geoFrom, geoTo]);

  // === ТҮЗЕТІЛДІ №2: Ең басты жер - driver_id жібермейміз ===
  // Бұрын: driver_id: currentUser?.id -> foreign key қатесі шығатын
  // Қазір: driver_id: null, тек driver_phone қолданамыз
  const handleAccept = async (o: Order) => {
    if (activeOrderId) return alert('Алдымен белсенді заказды аяқта!');

    const { data: fresh } = await supabase.from('orders').select('status').eq('id', o.id).single();
    if (fresh && fresh.status !== 'waiting' && fresh.status !== 'new') {
      alert('Бұл заказды басқа жүргізуші алып қойды');
      loadOrders();
      return;
    }

    const { error } = await supabase.from('orders').update({
      status: 'accepted',
      driver_id: null,
      driver_phone: currentUser?.phone || null,
      driver_lat: myPos?.[0] ?? null,
      driver_lng: myPos?.[1] ?? null,
    }).eq('id', o.id);

    if (error) {
      alert('Қате: ' + error.message);
      console.log('accept error:', error);
      return;
    }

    setActiveOrderId(o.id);
    setSelected(o);
    setStatus('to_pickup');
    setOnline(true);
    loadOrders();
  };

  const handleArrived = async () => {
    if (!activeOrderId) return;
    setStatus('to_destination');
    await supabase.from('orders').update({ status: 'to_destination' }).eq('id', activeOrderId);
  };

  const handleFinish = async () => {
    if (!selected) return;
    const { error } = await supabase.from('orders').update({ status: 'completed' }).eq('id', selected.id);
    if (error) { alert('Қате: ' + error.message); return; }
    setBalance((b) => b + selected.price);
    setDoneCount((c) => c + 1);
    setLastEarned(selected.price);
    setStatus('done');
    setTimeout(() => loadDriver(), 800);
  };

  // === ТҮЗЕТІЛДІ №3: Бас тартуда да driver_id: null ===
  const handleCancelByDriver = async () => {
    if (!activeOrderId || !confirm('Заказдан бас тартасың ба? Жолаушыға хабар барады.')) return;
    await supabase.from('orders').update({
      status: 'waiting',
      driver_id: null,
      driver_phone: null,
      driver_lat: null,
      driver_lng: null,
    }).eq('id', activeOrderId);
    setActiveOrderId(null);
    setStatus('idle');
  };

  const handleNewOrder = () => {
    const remaining = orders.filter(o => o.id !== activeOrderId);
    setOrders(remaining);
    setStatus('idle');
    setActiveOrderId(null);
    setLastEarned(0);
    setSelected(remaining.length > 0 ? remaining[0] : null);
  };

  const statusText = status === 'to_pickup' ? '🚖 Жолаушыға бара жатырсың' : status === 'to_destination' ? '🛣️ Жолаушыны жеткізіп жатырсың' : status === 'done' ? '✅ Жеткізілді' : '';
  const statusColor = status === 'done' ? '#00A651' : '#FF9500';

  const list = (
    <>
      <div style={{ background: '#1565D8', margin: -16, marginBottom: 14, padding: '18px 16px', color: '#fff', borderRadius: isMobile ? '0 0 20px 20px' : 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>Сәлем, {currentUser?.name || 'Жүргізуші'} 👋</div>
            <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>{currentUser?.phone || ''} • {currentUser?.car_number || currentUser?.car || ''}</div>
          </div>
          <button onClick={onLogout} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: 20, fontWeight: 700, fontSize: 12 }}>Шығу</button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button onClick={() => setOnline(true)} style={{ flex: 1, padding: '11px 0', borderRadius: 12, border: 'none', fontWeight: 800, background: online ? '#fff' : 'rgba(255,255,255,0.2)', color: online ? '#1565D8' : '#fff' }}>🟢 Желіде</button>
          <button onClick={() => setOnline(false)} style={{ flex: 1, padding: '11px 0', borderRadius: 12, border: 'none', fontWeight: 800, background: !online ? '#fff' : 'rgba(255,255,255,0.2)', color: !online ? '#1565D8' : '#fff' }}>⚪ Офлайн</button>
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 14, fontSize: 13, flexWrap: 'wrap' }}>
          <span>💰 Баланс: <b>{balance.toLocaleString('ru-RU')} ₸</b></span>
          <span>📦 Заказ: <b>{doneCount}</b></span>
          {lastEarned > 0 && <span style={{ background: '#00A651', padding: '2px 8px', borderRadius: 20, fontWeight: 800 }}>+{lastEarned} ₸</span>}
        </div>
      </div>

      {activeOrderId !== null && status !== 'idle' && (
        <div style={{ background: statusColor, color: '#fff', borderRadius: 16, padding: 14, marginBottom: 12 }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{statusText}</div>
          <div style={{ fontSize: 13, marginTop: 6, opacity: 0.95 }}>Заказ #{activeOrderId} • {routeDistance.toFixed(1)} км • ⏱ ~{routeTime} мин</div>
          <div style={{ fontSize: 12, marginTop: 6, opacity: 0.9 }}>📍 {selected?.from_address} → 🏁 {selected?.to_address}</div>
          {status === 'to_pickup' && <button onClick={handleArrived} style={{ width: '100%', marginTop: 12, padding: '14px 0', borderRadius: 12, border: 'none', background: '#fff', color: statusColor, fontWeight: 800 }}>📍 Бардым / Алдым - Жолға шығу</button>}
          {status === 'to_destination' && <button onClick={handleFinish} style={{ width: '100%', marginTop: 12, padding: '14px 0', borderRadius: 12, border: 'none', background: '#fff', color: statusColor, fontWeight: 800 }}>🏁 Жеттім - Аяқтау</button>}
          {status === 'done' && <button onClick={handleNewOrder} style={{ width: '100%', marginTop: 12, padding: '14px 0', borderRadius: 12, border: 'none', background: '#fff', color: statusColor, fontWeight: 800 }}>🔄 Жаңа заказ күту</button>}
          {status !== 'done' && <button onClick={handleCancelByDriver} style={{ width: '100%', marginTop: 8, padding: '10px 0', borderRadius: 12, border: '1px solid rgba(255,255,255,0.6)', background: 'transparent', color: '#fff', fontWeight: 700, fontSize: 13 }}>Заказдан бас тарту</button>}
        </div>
      )}

      <h3 style={{ fontSize: 17, fontWeight: 800, margin: '4px 0 10px' }}>Жаңа заказдар {orders.length > 0 && `(${orders.length})`}</h3>
      {loading ? <div style={{ padding: 20, textAlign: 'center' }}>Жүктелуде...</div> : null}
      {!loading && orders.length === 0 && <div style={{ background: '#F2F4F7', borderRadius: 16, padding: 24, textAlign: 'center', color: '#666' }}>Әзірге жаңа заказ жоқ 😴</div>}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        {orders.map((o) => (
          <div key={o.id} onClick={() => setSelected(o)} style={{ background: selected?.id === o.id ? '#EAF2FF' : '#fff', border: selected?.id === o.id ? '2px solid #1565D8' : '1px solid #E5E7EB', borderRadius: 16, padding: 14, cursor: 'pointer' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <div>
                <div style={{ fontWeight: 800, fontSize: 15 }}>Заказ №{o.id} • {o.tariff || 'economy'}</div>
                <div style={{ fontSize: 13, color: '#333', marginTop: 6 }}>📍 {o.from_address || 'А нүктесі'}</div>
                <div style={{ fontSize: 13, color: '#333' }}>🏁 {o.to_address || 'Б нүктесі'}</div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 6 }}>{getKm(o).toFixed(1)} км • ⏱ ~{Math.round(getKm(o) * 3)} мин</div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontWeight: 800, fontSize: 18, color: '#1565D8' }}>{Number(o.price || 0).toLocaleString('ru-RU')} ₸</div>
                <span style={{ fontSize: 11, background: '#FFF3CD', color: '#856404', padding: '3px 8px', borderRadius: 20, fontWeight: 700 }}>{o.status}</span>
              </div>
            </div>
            {activeOrderId === o.id ? (
              <div style={{ marginTop: 10, padding: '10px 0', textAlign: 'center', fontWeight: 800, color: '#00A651', background: '#E6F9ED', borderRadius: 10 }}>✅ Белсенді заказ</div>
            ) : (
              <button onClick={(e) => { e.stopPropagation(); handleAccept(o); }} disabled={!!activeOrderId} style={{ width: '100%', marginTop: 10, padding: '12px 0', borderRadius: 12, border: 'none', background: activeOrderId ? '#ccc' : '#00A651', color: '#fff', fontWeight: 800, fontSize: 14 }}>Қабылдау ✓</button>
            )}
          </div>
        ))}
      </div>
    </>
  );

  const mapBlock = (
    <div style={{ width: '100%', height: isMobile ? 300 : 'calc(100vh - 32px)', minHeight: isMobile ? 300 : 560, borderRadius: 16, overflow: 'hidden', background: '#DDD', position: 'relative', zIndex: 1 }}>
      <MapContainer key={selected?.id ?? 'empty'} center={fromPos} zoom={14} style={{ width: '100%', height: '100%' }} zoomControl={false}>
        <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" attribution="© OpenStreetMap" />
        <MapFly from={fromPos} to={toPos} orderId={selected?.id} />
        <Marker position={fromPos} icon={icon}>
          <Popup><b>А - {selected?.from_address || 'Жолаушы'}</b></Popup>
        </Marker>
        <Marker position={toPos} icon={icon}>
          <Popup><b>Б - {selected?.to_address || 'Межелі жер'}</b></Popup>
        </Marker>
        {myPos && <Marker position={myPos} icon={driverIcon}><Popup><b>🚖 Сен осындасың</b></Popup></Marker>}
        {route.length > 1 && <Polyline key={selected?.id} positions={route} color="#1565D8" weight={5} />}
      </MapContainer>
      <div style={{ position: 'absolute', top: 10, left: 10, zIndex: 1000, background: '#fff', padding: '8px 12px', borderRadius: 20, fontSize: 13, fontWeight: 800, boxShadow: '0 2px 10px rgba(0,0,0,0.15)' }}>
        {selected ? `Заказ №${selected.id} • ${selected.from_address} → ${selected.to_address}` : 'Заказ таңдалмады'}
      </div>
    </div>
  );

  if (isMobile) {
    return (
      <div style={{ padding: 16, paddingTop: 0, background: '#F8F9FA', minHeight: '100vh', fontFamily: 'sans-serif' }}>
        <div style={{ position: 'sticky', top: 0, zIndex: 10, paddingTop: 12, background: '#F8F9FA' }}>{mapBlock}</div>
        <div style={{ marginTop: 16 }}>{list}</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#F8F9FA', fontFamily: 'sans-serif', overflow: 'hidden' }}>
      <div style={{ width: 420, minWidth: 420, overflowY: 'auto', padding: 16, background: '#fff', borderRight: '1px solid #E5E7EB' }}>{list}</div>
      <div style={{ flex: 1, padding: 16, height: '100vh' }}>{mapBlock}</div>
    </div>
  );
}