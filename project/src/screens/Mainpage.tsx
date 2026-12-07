import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import BusTracker from './BusTracker';
import AiHelper from './AiHelper';
import DeliveryPanel from '../components/DeliveryPanel';
import CargoPanel from '../components/CargoPanel';
import ScooterPanel, { SCOOTERS } from '../components/ScooterPanel';
import { supabase } from '../supabaseClient';

type User = { id?: number; name: string; phone: string; password: string } | null;
type Props = { currentUser: User; onLogout: () => void };

type ActiveOrder = {
  id: number;
  price: number;
  distance_km: number;
  tariff: string;
  from_address: string;
  to_address: string;
  status: string;
  comment?: string | null;
  driver_id?: string | null;
  driver_phone?: string | null;
  driver_lat?: number | null;
  driver_lng?: number | null;
  driver_updated_at?: string | null;
};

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
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(address + ', Алматы')}&limit=1`);
    const data = await res.json();
    if (data[0]) return [parseFloat(data[0].lat), parseFloat(data[0].lon)];
  } catch {}
  return null;
}

function statusInfo(status: string) {
  if (status === 'waiting' || status === 'new') return { text: '🔍 Жүргізуші ізделуде...', color: '#FF9500', sub: 'Жақын жердегі жүргізуші ізделіп жатыр, күте тұр' };
  if (status === 'accepted' || status === 'to_pickup') return { text: '🚖 Жүргізуші қабылдады, саған келе жатыр', color: '#1565D8', sub: 'Жүргізуші саған қарай шықты, картадан көре аласың' };
  if (status === 'to_destination') return { text: '🛣️ Жолдасың, межелі жерге бара жатырсың', color: '#1565D8', sub: 'Жүргізуші сені алып, бара жатыр' };
  if (status === 'completed') return { text: '✅ Жеттің! Сапар аяқталды', color: '#00A651', sub: 'Рахмет, қайта жолыққанша!' };
  return { text: status, color: '#666', sub: '' };
}

const TARIFFS = [
  { id: 'econom', name: 'Эконом', desc: 'Тез және арзан', base: 700, perKm: 150, icon: '⚡', color: '#FFB800' },
  { id: 'comfort', name: 'Комфорт', desc: 'Ыңғайлы салон', base: 1000, perKm: 200, icon: '⭐', color: '#1565D8' },
  { id: 'comfort-plus', name: 'Комфорт+', desc: 'Кең, таза', base: 1200, perKm: 250, icon: '💎', color: '#7C4DFF' },
  { id: 'business', name: 'Бизнес', desc: 'Премиум класс', base: 1800, perKm: 350, icon: '👔', color: '#111111' },
  { id: 'premier', name: 'Премьер', desc: 'Ең жоғары', base: 2500, perKm: 500, icon: '👑', color: '#FF9500' },
];

const MAP_STYLES = {
  gis: { name: '🗺️ 2ГИС', url: 'https://tile2.maps.2gis.com/tiles?x={x}&y={y}&z={z}&v=1' },
  light: { name: '☀️ Ашық', url: 'https://{s}.tile.openstreetmap.fr/hot/{z}/{x}/{y}.png' },
  osm: { name: '🗺️ OSM', url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png' },
  satellite: { name: '🛰️ Спутник', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}' },
};

function ClickPicker({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { onPick(e.latlng.lat, e.latlng.lng); } });
  return null;
}

function MapResizer() {
  const map = useMap();
  useEffect(() => {
    setTimeout(() => map.invalidateSize(), 100);
    setTimeout(() => map.invalidateSize(), 500);
    const onResize = () => map.invalidateSize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [map]);
  return null;
}

type Mode = 'taxi' | 'bus' | 'delivery' | 'cargo' | 'scooter';

const BUS_LIST = [
  { no: '№ 12', from: 'Орбита', to: 'Вокзал', time: '5 мин', seats: '12 орын' },
  { no: '№ 12', from: 'Орбита', to: 'Вокзал', time: '12 мин', seats: '8 орын' },
  { no: '№ 65', from: 'Атакент', to: 'Медеу', time: '7 мин', seats: '5 орын' },
  { no: '№ 120', from: 'Саяхат', to: 'Алматы Арена', time: '9 мин', seats: '10 орын' },
];

export default function Mainpage({ currentUser, onLogout }: Props) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [fromPos, setFromPos] = useState<[number, number]>([43.235, 76.9]);
  const [toPos, setToPos] = useState<[number, number] | null>(null);
  const [pickMode, setPickMode] = useState<'from' | 'to'>('to');
  const [tariff, setTariff] = useState('econom');
  const [comment, setComment] = useState('');
  const [forOther, setForOther] = useState(false);
  const [mode, setMode] = useState<Mode>('taxi');
  const [selectedBus, setSelectedBus] = useState('№ 12');
  const [mapStyle, setMapStyle] = useState<'gis' | 'light' | 'osm' | 'satellite'>('gis');
  const [route, setRoute] = useState<[number, number][]>([]);
  const [routeDistance, setRouteDistance] = useState(0);
  const [routeTime, setRouteTime] = useState(0);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [showConfirm, setShowConfirm] = useState(false);
  const [activeOrder, setActiveOrder] = useState<ActiveOrder | null>(null);
  const [driverInfo, setDriverInfo] = useState<any>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const selected = TARIFFS.find((t) => t.id === tariff)!;
  const finalPrice = toPos ? Math.round(selected.base + routeDistance * selected.perKm) : selected.base;

  useEffect(() => {
    const loadActive = async () => {
      const userId = (currentUser as any)?.id;
      if (!userId) return;
      const { data } = await supabase.from('orders').select('*').eq('user_id', userId).in('status', ['waiting', 'new', 'accepted', 'to_pickup', 'to_destination']).order('id', { ascending: false }).limit(1).maybeSingle();
      if (data) setActiveOrder(data as ActiveOrder);
    };
    loadActive();
  }, []);

  useEffect(() => {
    if (!activeOrder) return;
    const id = activeOrder.id;
    const loadDriver = async (phone: string | null | undefined) => {
      if (!phone) return;
      const { data } = await supabase.from('drivers').select('*').eq('phone', phone).maybeSingle();
      if (data) setDriverInfo(data);
      else setDriverInfo({ phone });
    };
    if (activeOrder.driver_phone) loadDriver(activeOrder.driver_phone);
    const ch = supabase.channel('my-active-order-' + id)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${id}` }, (payload: any) => {
        const fresh = payload.new as ActiveOrder;
        setActiveOrder(fresh);
        if (fresh.driver_phone) loadDriver(fresh.driver_phone);
        if (fresh.status === 'waiting' || fresh.status === 'new') setDriverInfo(null);
      })
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeOrder?.id]);

  useEffect(() => {
    if (!toPos) { setRoute([]); setRouteDistance(0); setRouteTime(0); return; }
    const fetchRoute = async () => {
      setLoadingRoute(true);
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${fromPos[1]},${fromPos[0]};${toPos[1]},${toPos[0]}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.routes?.[0]) {
          setRoute(data.routes[0].geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]));
          setRouteDistance(data.routes[0].distance / 1000);
          setRouteTime(Math.round(data.routes[0].duration / 60));
        }
      } catch { setRoute([fromPos, toPos]); }
      finally { setLoadingRoute(false); }
    };
    fetchRoute();
  }, [fromPos, toPos]);

  const handlePick = async (lat: number, lng: number) => {
    let address = `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&accept-language=kk`);
      const data = await res.json();
      if (data.display_name) address = data.display_name.split(',').slice(0, 2).join(', ');
    } catch {}
    if (pickMode === 'from') { setFrom(address); setFromPos([lat, lng]); }
    else { setTo(address); setToPos([lat, lng]); }
  };

  const handleOrder = () => {
    if (!to.trim()) return alert('Баратын жерді енгіз!');
    if (!from.trim()) return alert('Қайдан шығатыныңды енгіз!');
    setShowConfirm(true);
  };

  // === ОРТАҚ: кез келген қызметті orders-қа жіберу ===
  const createOrderInDb = async (price: number, tariffValue: string, commentText: string) => {
    if (!to.trim()) return alert('Баратын жерді енгіз!');
    if (!from.trim()) return alert('Қайдан шығатыныңды енгіз!');
    setCreating(true);
    try {
      const savedUser = JSON.parse(localStorage.getItem('user') || localStorage.getItem('currentUser') || 'null');
      const userId = (currentUser as any)?.id || savedUser?.id || null;
      let fLat = fromPos[0];
      let fLng = fromPos[1];
      let tLat = toPos?.[0];
      let tLng = toPos?.[1];
      if (!toPos) {
        const c = await geocodeAddress(to);
        if (c) { tLat = c[0]; tLng = c[1]; setToPos(c); }
      }
      if (fromPos[0] === 43.235 && fromPos[1] === 76.9 && from) {
        const c = await geocodeAddress(from);
        if (c) { fLat = c[0]; fLng = c[1]; setFromPos(c); }
      }
      const { data, error } = await supabase.from('orders').insert([{
        user_id: userId,
        from_address: from,
        to_address: to,
        from_lat: fLat,
        from_lng: fLng,
        to_lat: tLat ?? null,
        to_lng: tLng ?? null,
        tariff: tariffValue,
        distance_km: Number(routeDistance.toFixed(2)),
        price: price,
        status: 'waiting',
        comment: commentText,
      }]).select().single();
      if (error) throw error;
      setActiveOrder(data as ActiveOrder);
      setDriverInfo(null);
    } catch (e: any) {
      alert('Қате: ' + e.message);
    } finally {
      setCreating(false);
    }
  };

  const handleConfirmOrder = async () => {
    setShowConfirm(false);
    let priceToSave = finalPrice;
    const { data: calcData } = await supabase.rpc('calc_price', { p_tariff: tariff, p_km: Number(routeDistance.toFixed(2)) });
    if (calcData) priceToSave = calcData;
    await createOrderInDb(priceToSave, tariff, comment);
  };

  // === ЖЕТКІЗУ — ЕНДІ ALERT ЕМЕС, БАЗАҒА БАРАДЫ ===
  const handleDeliveryOrder = async (price: number, deliveryType: string, weight: string) => {
    const typeLabel = deliveryType === 'food' ? '🍔 Тамақ' : deliveryType === 'doc' ? '📄 Құжат' : '📦 Сәлемдеме';
    const weightLabel = weight === 'heavy' ? 'Ауыр • +500₸' : 'Жеңіл • 2кг дейін';
    await createOrderInDb(price, 'delivery', `🛵 ЖЕТКІЗУ • ${typeLabel} • Салмағы: ${weightLabel}` + (comment ? ` • ${comment}` : ''));
  };

  // === ЖҮК — ЕНДІ ALERT ЕМЕС, БАЗАҒА БАРАДЫ ===
  const handleCargoOrder = async (price: number, cargoName: string, needLoaders: boolean) => {
    await createOrderInDb(price, 'cargo', `🚚 ЖҮК • ${cargoName} • ${needLoaders ? 'Жүк тиеуші керек (2 адам, +3000₸)' : 'Жүк тиеуші керек емес'}` + (comment ? ` • ${comment}` : ''));
  };

  const handleCancelOrder = async () => {
    if (!activeOrder || !confirm('Заказды болдырмайсың ба?')) return;
    await supabase.from('orders').update({ status: 'cancelled' }).eq('id', activeOrder.id);
    setActiveOrder(null);
    setDriverInfo(null);
  };

  const handleNewOrder = () => {
    setActiveOrder(null);
    setDriverInfo(null);
    setFrom('');
    setTo('');
    setToPos(null);
    setRoute([]);
    setRouteDistance(0);
  };

  const MODES: { id: Mode; label: string; color: string }[] = [
    { id: 'taxi', label: '🚕 Такси', color: '#1565D8' },
    { id: 'bus', label: '🚌 Автобус', color: '#FF9500' },
    { id: 'delivery', label: '📦 Жеткізу', color: '#00A651' },
    { id: 'cargo', label: '🚚 Жүк', color: '#7C4DFF' },
    { id: 'scooter', label: '🛴 Самокат', color: '#00B8D4' },
  ];

  const showDriverOnMap = !!activeOrder?.driver_lat && !!activeOrder?.driver_lng && ['accepted', 'to_pickup', 'to_destination'].includes(activeOrder.status);
  const driverPos: [number, number] | null = showDriverOnMap ? [activeOrder!.driver_lat!, activeOrder!.driver_lng!] : null;

  const activeBanner = activeOrder && (() => {
    const s = statusInfo(activeOrder.status);
    return (
      <div style={{ marginBottom: 12 }}>
        <div style={{ background: s.color, color: '#fff', borderRadius: 14, padding: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 16 }}>{s.text}</div>
          <div style={{ fontSize: 12, marginTop: 4, opacity: 0.95 }}>{s.sub}</div>
          {(activeOrder.status === 'waiting' || activeOrder.status === 'new') && (
            <div style={{ marginTop: 8, fontSize: 12, background: 'rgba(255,255,255,0.25)', display: 'inline-block', padding: '5px 10px', borderRadius: 20 }}>● ● ● Ізделуде...</div>
          )}
          <div style={{ fontSize: 12, marginTop: 8, lineHeight: 1.6 }}>
            <div>📍 {activeOrder.from_address}</div>
            <div>🏁 {activeOrder.to_address}</div>
            <div>💰 {Number(activeOrder.price).toLocaleString('ru-RU')}₸ • Заказ №{activeOrder.id}</div>
            {activeOrder.comment && <div>💬 {activeOrder.comment}</div>}
          </div>
        </div>
        {driverInfo && activeOrder.status !== 'waiting' && activeOrder.status !== 'new' && activeOrder.status !== 'completed' && (
          <div style={{ background: '#fff', border: '1px solid #EDEDED', borderRadius: 14, padding: 12, marginTop: 8, display: 'flex', gap: 10, alignItems: 'center' }}>
            <div style={{ width: 44, height: 44, borderRadius: '50%', background: '#EAF2FF', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>🚖</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontWeight: 800, fontSize: 14 }}>{driverInfo.name || 'Жүргізуші'}</div>
              <div style={{ fontSize: 12, color: '#555' }}>{driverInfo.car_model || ''} • {driverInfo.car_number || ''}</div>
              <div style={{ fontSize: 12, color: '#1565D8', fontWeight: 700 }}>📞 {driverInfo.phone || activeOrder.driver_phone}</div>
            </div>
            <a href={`tel:${driverInfo.phone || activeOrder.driver_phone}`} style={{ background: '#00A651', color: '#fff', padding: '9px 12px', borderRadius: 10, textDecoration: 'none', fontWeight: 800, fontSize: 12 }}>Қоңырау</a>
          </div>
        )}
        <div style={{ display: 'flex', gap: 5, marginTop: 8, fontSize: 11, fontWeight: 700 }}>
          <span style={{ flex: 1, textAlign: 'center', background: '#E6F9ED', padding: '7px 0', borderRadius: 8 }}>✓ Берілді</span>
          <span style={{ flex: 1, textAlign: 'center', background: ['accepted', 'to_pickup', 'to_destination', 'completed'].includes(activeOrder.status) ? '#EAF2FF' : '#F2F4F7', padding: '7px 0', borderRadius: 8 }}>🚖 Қабылданды</span>
          <span style={{ flex: 1, textAlign: 'center', background: ['to_destination', 'completed'].includes(activeOrder.status) ? '#EAF2FF' : '#F2F4F7', padding: '7px 0', borderRadius: 8 }}>🛣 Жолда</span>
          <span style={{ flex: 1, textAlign: 'center', background: activeOrder.status === 'completed' ? '#E6F9ED' : '#F2F4F7', padding: '7px 0', borderRadius: 8 }}>✅ Жетті</span>
        </div>
        {activeOrder.status === 'completed'
          ? <button onClick={handleNewOrder} style={{ width: '100%', marginTop: 10, padding: '13px 0', borderRadius: 12, border: 'none', background: '#1565D8', color: '#fff', fontWeight: 800 }}>🔄 Жаңа такси шақыру</button>
          : <button onClick={handleCancelOrder} style={{ width: '100%', marginTop: 10, padding: '11px 0', borderRadius: 12, border: '1px solid #EDEDED', background: '#fff', color: '#D32F2F', fontWeight: 800 }}>Заказды болдырмау</button>
        }
      </div>
    );
  })();

  const confirmModal = showConfirm && (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#fff', borderRadius: 16, padding: 20, width: '100%', maxWidth: 380 }}>
        <div style={{ fontWeight: 800, fontSize: 17 }}>Тапсырыс қабылданды ма?</div>
        <div style={{ fontSize: 13, color: '#444', marginTop: 8, lineHeight: 1.6 }}>
          📍 {from}<br />🏁 {to}<br />
          {routeDistance.toFixed(1)} км • {selected.name} • {finalPrice}₸
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
          <button onClick={() => setShowConfirm(false)} style={{ flex: 1, padding: '12px 0', borderRadius: 12, border: '1px solid #DDD', background: '#fff', fontWeight: 800 }}>Болдырмау</button>
          <button onClick={handleConfirmOrder} disabled={creating} style={{ flex: 1, padding: '12px 0', borderRadius: 12, border: 'none', background: '#1565D8', color: '#fff', fontWeight: 800 }}>{creating ? '...' : 'OK'}</button>
        </div>
      </div>
    </div>
  );

  const driverMarkers = (
    <>
      {driverPos && (
        <Marker position={driverPos} icon={driverIcon}>
          <Popup>🚖 Жүргізуші келе жатыр<br />📞 {driverInfo?.phone || activeOrder?.driver_phone || ''}<br />{driverInfo?.car_model || ''} • {driverInfo?.car_number || ''}</Popup>
        </Marker>
      )}
      {driverPos && activeOrder?.status === 'accepted' && (
        <Polyline positions={[driverPos, fromPos]} pathOptions={{ color: '#FF9500', weight: 4, dashArray: '8 8', opacity: 0.9 }} />
      )}
    </>
  );

  // hasDestination: тек toPos-қа емес, жазылған адреске де қараймыз — картаны баспай жазса да жұмыс істейді
  const hasDestinationForPanels = !!to.trim();

  if (isMobile) {
    return (
      <>
        {confirmModal}
        <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', width: '100%', overflow: 'hidden', background: '#fff' }}>
          <div style={{ position: 'relative', width: '100%', height: '40vh', flexShrink: 0 }}>
            <div style={{ position: 'absolute', top: 12, left: 12, right: 12, zIndex: 1001, display: 'flex', alignItems: 'center', gap: 12, background: '#fff', borderRadius: 999, padding: '13px 16px', boxShadow: '0 4px 16px rgba(0,0,0,0.2)', fontSize: 15, fontWeight: 600 }}>
              <span onClick={onLogout}>👤</span>
              <span style={{ flex: 1, textAlign: 'center', color: to ? '#111' : '#999', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>📍 {to || 'Қайда барамыз?'}</span>
              <span>☰</span>
            </div>
            <MapContainer center={[43.235, 76.9] as [number, number]} zoom={13} style={{ width: '100%', height: '100%' }} zoomControl={false}>
              <TileLayer url={MAP_STYLES[mapStyle].url} attribution="&copy; 2GIS &copy; OpenStreetMap" />
              <MapResizer />
              <ClickPicker onPick={handlePick} />
              <Marker position={fromPos} icon={icon}><Popup>Шығатын жер: {from}</Popup></Marker>
              {toPos && <Marker position={toPos} icon={icon}><Popup>Баратын жер: {to}</Popup></Marker>}
              {(mode === 'taxi' || mode === 'delivery' || mode === 'cargo') && route.length > 0 && (
                <Polyline positions={route} pathOptions={{ color: mode === 'delivery' ? '#00A651' : mode === 'cargo' ? '#7C4DFF' : '#1565D8', weight: 6, opacity: 0.95 }} />
              )}
              {mode === 'bus' && <BusTracker selectedBus={selectedBus} />}
              {mode === 'scooter' && SCOOTERS.map(s => (
                <Marker key={s.id} position={s.pos} icon={icon}><Popup>🛴 {s.name}<br />🔋 {s.battery}% • {s.price}</Popup></Marker>
              ))}
              {driverMarkers}
            </MapContainer>
            {activeOrder && <div style={{ position: 'absolute', bottom: 10, left: 10, right: 10, zIndex: 1000, background: '#fff', padding: '8px 12px', borderRadius: 12, fontSize: 13, fontWeight: 800, boxShadow: '0 2px 10px rgba(0,0,0,0.2)' }}>{statusInfo(activeOrder.status).text}{driverPos ? ' • 📍 Картадан көре аласың' : ''}</div>}
          </div>
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 16px 24px', background: '#fff', borderTopLeftRadius: 20, borderTopRightRadius: 20, marginTop: -14, position: 'relative', zIndex: 10, boxShadow: '0 -4px 20px rgba(0,0,0,0.1)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <div style={{ width: 36, height: 36, borderRadius: 11, background: '#1565D8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🚖</div>
                <div>
                  <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1 }}>Jetkizy <span style={{ color: '#1565D8' }}>Go</span></div>
                  <div style={{ fontSize: 12, color: '#888', marginTop: 3 }}>Сәлем, {currentUser?.name || 'Қонақ'} 👋</div>
                </div>
              </div>
              <button onClick={onLogout} style={{ border: '1px solid #EDEDED', background: '#fff', padding: '7px 12px', borderRadius: 10, fontSize: 12, fontWeight: 600 }}>Шығу</button>
            </div>
            {activeBanner}
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', padding: '2px 2px 8px', marginBottom: 10, minHeight: 42 }}>
              {MODES.map(m => (
                <button key={m.id} onClick={() => setMode(m.id)} style={{ flexShrink: 0, height: 38, padding: '0 14px', borderRadius: 20, border: mode === m.id ? `2px solid ${m.color}` : '1px solid #EDEDED', fontWeight: 700, fontSize: 13, background: mode === m.id ? `${m.color}14` : '#fff', color: mode === m.id ? m.color : '#555' }}>{m.label}</button>
              ))}
            </div>
            {mode !== 'scooter' && !activeOrder && (
              <>
                <div style={{ background: '#F7F8FA', borderRadius: 15, padding: 5, border: '1px solid #EDEDEF' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 11px' }}>
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#FF3B30', flexShrink: 0 }} />
                    <input value={from} onChange={(e) => setFrom(e.target.value)} onFocus={() => setPickMode('from')} placeholder="Қайдан?" style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, fontSize: 14, fontWeight: 500, minWidth: 0 }} />
                  </div>
                  <div style={{ height: 1, background: '#EDEDEF', margin: '0 11px' }} />
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 11px' }}>
                    <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#1565D8', flexShrink: 0 }} />
                    <input value={to} onChange={(e) => setTo(e.target.value)} onFocus={() => setPickMode('to')} placeholder={mode === 'delivery' ? 'Қайда жеткізу керек?' : mode === 'cargo' ? 'Қайда тасу керек?' : 'Қайда?'} style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, fontSize: 14, fontWeight: 500, minWidth: 0 }} />
                  </div>
                </div>
                <div style={{ fontSize: 11, color: '#A0A0A0', marginTop: 6 }}>💡 Картаны басып нүктені таңдай аласың</div>
              </>
            )}
            {mode === 'taxi' && !activeOrder && (
              <>
                {toPos && (
                  <div style={{ background: '#EEF4FF', borderRadius: 14, padding: '12px 13px', marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div><div style={{ fontWeight: 700 }}>{loadingRoute ? '⏳ Маршрут...' : `📍 ${routeDistance.toFixed(1)} км • ~${routeTime} мин`}</div><div style={{ fontSize: 12, color: '#6B7A90' }}>{selected.name}</div></div>
                    <div style={{ fontWeight: 800, fontSize: 18, color: '#1565D8' }}>{finalPrice}₸</div>
                  </div>
                )}
                <div style={{ fontWeight: 700, margin: '14px 0 8px' }}>Тарифті таңда</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {TARIFFS.map((t) => {
                    const p = toPos ? Math.round(t.base + routeDistance * t.perKm) : t.base;
                    const active = tariff === t.id;
                    return (
                      <button key={t.id} onClick={() => setTariff(t.id)} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 11px', borderRadius: 13, border: active ? `2px solid ${t.color}` : '1px solid #EDEDED', background: '#fff', textAlign: 'left', width: '100%' }}>
                        <span style={{ width: 38, height: 38, borderRadius: 11, background: `${t.color}1A`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19, flexShrink: 0 }}>{t.icon}</span>
                        <span style={{ flex: 1, minWidth: 0 }}><span style={{ display: 'block', fontWeight: 700, fontSize: 14 }}>{t.name}</span><span style={{ display: 'block', fontSize: 12, color: '#888' }}>{t.desc}</span></span>
                        <span style={{ fontWeight: 800, flexShrink: 0 }}>{p}₸</span>{active && <span style={{ color: t.color }}>✓</span>}
                      </button>
                    );
                  })}
                </div>
                <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="💬 Жүргізушіге пікір..." style={{ marginTop: 11, width: '100%', boxSizing: 'border-box', padding: '11px 13px', borderRadius: 11, border: '1px solid #EDEDED', outline: 'none', fontSize: 13 }} />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 9 }}><input type="checkbox" checked={forOther} onChange={(e) => setForOther(e.target.checked)} /> Басқа адамға тапсырыс беру</label>
                <button onClick={handleOrder} style={{ marginTop: 11, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#1565D8', color: '#fff', fontWeight: 800, fontSize: 15 }}>{to ? `Тапсырыс беру — ${finalPrice}₸` : 'Баратын жерді енгізіңіз'}</button>
              </>
            )}
            {mode === 'bus' && (
              <>
                <div style={{ background: '#FFF7ED', border: '1px solid #FFE5C2', borderRadius: 14, padding: 13, marginTop: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>🧭 {selectedBus} навигаторы</b><span style={{ fontSize: 11, background: '#fff', padding: '4px 8px', borderRadius: 20, fontWeight: 700, color: '#FF9500' }}>200₸ • 24 мин</span></div>
                  <div style={{ display: 'flex', gap: 6, marginTop: 11 }}>
                    {['№ 12', '№ 65', '№ 120'].map((n) => (
                      <button key={n} onClick={() => setSelectedBus(n)} style={{ padding: '8px 14px', borderRadius: 20, border: 'none', fontWeight: 700, background: selectedBus === n ? '#FF9500' : '#fff', color: selectedBus === n ? '#fff' : '#333' }}>{n}</button>
                    ))}
                  </div>
                </div>
                <button onClick={() => alert(`🚌 ${selectedBus} — орын сақталды!`)} style={{ marginTop: 11, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#FF9500', color: '#fff', fontWeight: 800 }}>{selectedBus} — орын алу • 200₸</button>
              </>
            )}
            {mode === 'delivery' && !activeOrder && <DeliveryPanel distance={routeDistance} timeMin={routeTime} hasDestination={hasDestinationForPanels} onOrder={handleDeliveryOrder} />}
            {mode === 'cargo' && !activeOrder && <CargoPanel distance={routeDistance} timeMin={routeTime} hasDestination={hasDestinationForPanels} onOrder={handleCargoOrder} />}
            {mode === 'scooter' && <ScooterPanel />}
            <div style={{ marginTop: 14, background: '#F7F8FA', borderRadius: 13, padding: '10px 13px', display: 'flex', justifyContent: 'space-between' }}>
              <div><div style={{ fontWeight: 700, fontSize: 13 }}>📞 +7 (775) 911-11-11</div><div style={{ fontSize: 11, color: '#888' }}>Телефон арқылы шақыру</div></div><span>→</span>
            </div>
          </div>
        </div>
      </>
    );
  }

  // НОУТБУК / КОМПЬЮТЕР
  return (
    <>
      {confirmModal}
      <div style={{ display: 'flex', flexDirection: 'row', width: '100vw', height: '100vh', overflow: 'hidden', background: '#fff' }}>
        <div style={{ flex: '0 0 420px', width: 420, height: '100vh', overflowY: 'auto', padding: 16, background: '#fff', flexShrink: 0, borderRight: '1px solid #EDEDED' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div style={{ width: 36, height: 36, borderRadius: 11, background: '#1565D8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🚖</div>
              <div>
                <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1 }}>Jetkizy <span style={{ color: '#1565D8' }}>Go</span></div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 3 }}>Сәлем, {currentUser?.name || 'Қонақ'} 👋</div>
              </div>
            </div>
            <button onClick={onLogout} style={{ border: '1px solid #EDEDED', background: '#fff', padding: '7px 12px', borderRadius: 10, fontSize: 12, fontWeight: 600 }}>Шығу</button>
          </div>
          {activeBanner}
          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 10 }}>
            {MODES.map(m => (
              <button key={m.id} onClick={() => setMode(m.id)} style={{ flexShrink: 0, padding: '9px 13px', borderRadius: 20, border: mode === m.id ? `2px solid ${m.color}` : '1px solid #EDEDED', fontWeight: 700, fontSize: 13, background: mode === m.id ? `${m.color}14` : '#fff', color: mode === m.id ? m.color : '#555' }}>{m.label}</button>
            ))}
          </div>
          {mode !== 'scooter' && !activeOrder && (
            <div style={{ background: '#F7F8FA', borderRadius: 15, padding: 5, border: '1px solid #EDEDEF' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 11px' }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#FF3B30' }} />
                <input value={from} onChange={(e) => setFrom(e.target.value)} onFocus={() => setPickMode('from')} placeholder="Қайдан?" style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, fontSize: 14 }} />
              </div>
              <div style={{ height: 1, background: '#EDEDEF', margin: '0 11px' }} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 11px' }}>
                <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#1565D8' }} />
                <input value={to} onChange={(e) => setTo(e.target.value)} onFocus={() => setPickMode('to')} placeholder="Қайда?" style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, fontSize: 14 }} />
              </div>
            </div>
          )}
          {mode === 'taxi' && !activeOrder && (
            <>
              {toPos && <div style={{ background: '#EEF4FF', borderRadius: 14, padding: '12px 13px', marginTop: 12, display: 'flex', justifyContent: 'space-between' }}><div><b>{loadingRoute ? '⏳ Маршрут...' : `📍 ${routeDistance.toFixed(1)} км • ~${routeTime} мин`}</b></div><div style={{ fontWeight: 800, fontSize: 18, color: '#1565D8' }}>{finalPrice}₸</div></div>}
              <div style={{ fontWeight: 700, margin: '14px 0 8px' }}>Тарифті таңда</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {TARIFFS.map((t) => {
                  const p = toPos ? Math.round(t.base + routeDistance * t.perKm) : t.base;
                  return (
                    <button key={t.id} onClick={() => setTariff(t.id)} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 11px', borderRadius: 13, border: tariff === t.id ? `2px solid ${t.color}` : '1px solid #EDEDED', background: '#fff', textAlign: 'left' }}>
                      <span style={{ width: 38, height: 38, borderRadius: 11, background: `${t.color}1A`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19 }}>{t.icon}</span>
                      <span style={{ flex: 1 }}><span style={{ display: 'block', fontWeight: 700, fontSize: 14 }}>{t.name}</span><span style={{ display: 'block', fontSize: 12, color: '#888' }}>{t.desc}</span></span>
                      <span style={{ fontWeight: 800 }}>{p}₸</span>
                    </button>
                  );
                })}
              </div>
              <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="💬 Жүргізушіге пікір..." style={{ marginTop: 11, width: '100%', boxSizing: 'border-box', padding: '11px 13px', borderRadius: 11, border: '1px solid #EDEDED', fontSize: 13 }} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 9 }}><input type="checkbox" checked={forOther} onChange={(e) => setForOther(e.target.checked)} /> Басқа адамға тапсырыс беру</label>
              <button onClick={handleOrder} style={{ marginTop: 11, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#1565D8', color: '#fff', fontWeight: 800, fontSize: 15 }}>{to ? `Тапсырыс беру — ${finalPrice}₸` : 'Баратын жерді енгізіңіз'}</button>
            </>
          )}
          {mode === 'bus' && (
            <>
              <div style={{ background: '#FFF7ED', border: '1px solid #FFE5C2', borderRadius: 14, padding: 13, marginTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>🧭 {selectedBus} навигаторы</b><span style={{ fontSize: 11, background: '#fff', padding: '4px 8px', borderRadius: 20, fontWeight: 700, color: '#FF9500' }}>200₸ • 24 мин</span></div>
                <div style={{ display: 'flex', gap: 6, marginTop: 11 }}>
                  {['№ 12', '№ 65', '№ 120'].map((n) => (
                    <button key={n} onClick={() => setSelectedBus(n)} style={{ padding: '8px 14px', borderRadius: 20, border: 'none', fontWeight: 700, background: selectedBus === n ? '#FF9500' : '#fff', color: selectedBus === n ? '#fff' : '#333' }}>{n}</button>
                  ))}
                </div>
              </div>
              <div style={{ fontWeight: 700, margin: '14px 0 8px' }}>🚌 Жақын автобустар</div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {BUS_LIST.filter(b => b.no === selectedBus || selectedBus === '№ 12' ? true : b.no === selectedBus).map((b, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 11px', borderRadius: 13, border: '1px solid #EDEDED', background: '#fff' }}>
                    <span style={{ width: 38, height: 38, borderRadius: 11, background: '#FFF7ED', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19, flexShrink: 0 }}>🚌</span>
                    <span style={{ flex: 1 }}><span style={{ display: 'block', fontWeight: 700, fontSize: 14 }}>{b.no} • {b.from} → {b.to}</span><span style={{ display: 'block', fontSize: 12, color: '#888' }}>{b.seats} • 200₸</span></span>
                    <span style={{ fontWeight: 800, color: '#FF9500', fontSize: 13, flexShrink: 0 }}>{b.time}</span>
                  </div>
                ))}
              </div>
              <button onClick={() => alert(`🚌 ${selectedBus} — орын сақталды!`)} style={{ marginTop: 11, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#FF9500', color: '#fff', fontWeight: 800 }}>{selectedBus} — орын алу • 200₸</button>
            </>
          )}
          {mode === 'delivery' && !activeOrder && <DeliveryPanel distance={routeDistance} timeMin={routeTime} hasDestination={hasDestinationForPanels} onOrder={handleDeliveryOrder} />}
          {mode === 'cargo' && !activeOrder && <CargoPanel distance={routeDistance} timeMin={routeTime} hasDestination={hasDestinationForPanels} onOrder={handleCargoOrder} />}
          {mode === 'scooter' && <ScooterPanel />}
        </div>
        <div style={{ flex: 1, position: 'relative', height: '100vh', minWidth: 0 }}>
          <div style={{ position: 'absolute', top: 12, right: 12, zIndex: 1000, display: 'flex', gap: 6, background: '#fff', padding: 5, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.15)' }}>
            {(Object.keys(MAP_STYLES) as Array<keyof typeof MAP_STYLES>).map((key) => (
              <button key={key} onClick={() => setMapStyle(key)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', fontSize: 12, fontWeight: 700, background: mapStyle === key ? '#111' : '#F0F0F0', color: mapStyle === key ? '#fff' : '#000' }}>{MAP_STYLES[key].name}</button>
            ))}
          </div>
          <MapContainer center={[43.235, 76.9] as [number, number]} zoom={13} style={{ width: '100%', height: '100%' }} zoomControl={false}>
            <TileLayer url={MAP_STYLES[mapStyle].url} attribution="&copy; 2GIS &copy; OpenStreetMap" />
            <MapResizer />
            <ClickPicker onPick={handlePick} />
            <Marker position={fromPos} icon={icon}><Popup>Шығатын жер: {from}</Popup></Marker>
            {toPos && <Marker position={toPos} icon={icon}><Popup>Баратын жер: {to}</Popup></Marker>}
            {(mode === 'taxi' || mode === 'delivery' || mode === 'cargo') && route.length > 0 && (
              <Polyline positions={route} pathOptions={{ color: mode === 'delivery' ? '#00A651' : mode === 'cargo' ? '#7C4DFF' : '#1565D8', weight: 6, opacity: 0.95 }} />
            )}
            {mode === 'bus' && <BusTracker selectedBus={selectedBus} />}
            {mode === 'scooter' && SCOOTERS.map(s => (
              <Marker key={s.id} position={s.pos} icon={icon}><Popup>🛴 {s.name}<br />🔋 {s.battery}% • {s.price}</Popup></Marker>
            ))}
            {driverMarkers}
          </MapContainer>
        </div>
        <AiHelper />
      </div>
    </>
  );
}