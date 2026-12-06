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

const icon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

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
  const [sheetOpen, setSheetOpen] = useState(true);

  const selected = TARIFFS.find((t) => t.id === tariff)!;
  const finalPrice = toPos ? Math.round(selected.base + routeDistance * selected.perKm) : selected.base;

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

  const handleOrder = async () => {
    if (!to.trim()) return alert('Баратын жерді енгіз!');
    if (!from.trim()) return alert('Қайдан шығатыныңды енгіз!');
    const savedUser = JSON.parse(localStorage.getItem('user') || localStorage.getItem('currentUser') || 'null');
    const userId = (currentUser as any)?.id || savedUser?.id || null;
    let priceToSave = finalPrice;
    const { data: calcData } = await supabase.rpc('calc_price', { p_tariff: tariff, p_km: Number(routeDistance.toFixed(2)) });
    if (calcData) priceToSave = calcData;
    const { data, error } = await supabase.from('orders').insert([{ user_id: userId, from_address: from, to_address: to, tariff: tariff, distance_km: Number(routeDistance.toFixed(2)), price: priceToSave, status: 'waiting', comment: comment }]).select().single();
    if (error) return alert('Қате: ' + error.message);
    alert(`Тапсырыс қабылданды!\n${from} → ${to}\n${routeDistance.toFixed(1)} км • ${selected.name} - ${priceToSave}₸\nЗаказ №${data.id}`);
  };

  const MODES: { id: Mode; label: string; color: string }[] = [
    { id: 'taxi', label: '🚕 Такси', color: '#1565D8' },
    { id: 'bus', label: '🚌 Автобус', color: '#FF9500' },
    { id: 'delivery', label: '📦 Жеткізу', color: '#00A651' },
    { id: 'cargo', label: '🚚 Жүк', color: '#7C4DFF' },
    { id: 'scooter', label: '🛴 Самокат', color: '#00B8D4' },
  ];

  return (
    <>
      <style>{`
        .yandex-layout { display: flex; min-height: 100vh; }
        .yandex-left { flex: 0 0 420px; padding: 16px; background: #fff; }
        .yandex-map { flex: 1; position: relative; min-height: 100vh; }
        .yandex-map .leaflet-container { width: 100%; height: 100%; }
        .sheet-handle { display: none; }
        .mobile-topbar { display: none; }
        .tariff-row { display: flex; flex-direction: column; gap: 8px; }

        /* ===== ЯНДЕКСШЕ - ТЕЛЕФОН ===== */
        @media (max-width: 768px) {
          .yandex-layout { display: block; position: relative; height: 100dvh; min-height: 100dvh; overflow: hidden; }

          /* Карта - толық экран */
          .yandex-map { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100dvh !important; min-height: 100dvh !important; z-index: 1; }
          .yandex-map .leaflet-container { height: 100dvh !important; }

          /* Жоғарғы жолақ - Яндексше, картаның үстінде */
          .mobile-topbar { display: flex; position: absolute; top: 0; left: 0; right: 0; z-index: 1001; padding: 12px; gap: 8px; align-items: center; }
          .mobile-topbar .search-box { flex: 1; background: #fff; border-radius: 14px; padding: 11px 13px; box-shadow: 0 2px 12px rgba(0,0,0,0.18); font-size: 14px; font-weight: 600; display: flex; gap: 8px; align-items: center; }
          .mobile-topbar .avatar { width: 42px; height: 42px; border-radius: 50%; background: #fff; box-shadow: 0 2px 12px rgba(0,0,0,0.18); display: flex; align-items: center; justify-content: center; font-size: 18px; flex-shrink: 0; }

          /* Төменгі парақша - Яндексше */
          .yandex-left { position: absolute !important; left: 0; right: 0; bottom: 0; z-index: 1002; flex: none; width: 100%; box-sizing: border-box; max-height: 62vh; overflow-y: auto; border-radius: 22px 22px 0 0; box-shadow: 0 -4px 24px rgba(0,0,0,0.18); padding: 8px 16px 16px; background: #fff; }
          .yandex-left.collapsed { max-height: 210px; overflow: hidden; }
          .sheet-handle { display: block; width: 44px; height: 5px; background: #D9D9D9; border-radius: 10px; margin: 2px auto 10px; cursor: pointer; }

          /* Тарифтер - Яндексше көлденең */
          .tariff-row { flex-direction: row !important; overflow-x: auto; padding-bottom: 4px; }
          .tariff-row button { flex-shrink: 0; min-width: 105px; }
          .tariff-row button span:last-child { display: none; }
        }
      `}</style>

      <div className="yandex-layout">
        {/* ТЕЛЕФОНДАҒЫ ЖОҒАРҒЫ ЖОЛАҚ */}
        <div className="mobile-topbar">
          <div className="avatar" onClick={onLogout}>👤</div>
          <div className="search-box" onClick={() => setSheetOpen(true)}>
            <span>📍</span>
            <span style={{ color: to ? '#111' : '#999', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{to || 'Қайда барамыз?'}</span>
          </div>
          <div className="avatar" onClick={() => setSheetOpen(!sheetOpen)}>☰</div>
        </div>

        {/* ТӨМЕНГІ ПАРАҚША */}
        <div className={`yandex-left ${!sheetOpen ? 'collapsed' : ''}`}>
          <div className="sheet-handle" onClick={() => setSheetOpen(!sheetOpen)} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div style={{ width: 36, height: 36, borderRadius: 11, background: '#1565D8', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>🚖</div>
              <div>
                <div style={{ fontSize: 19, fontWeight: 800, lineHeight: 1 }}>Jetkizy <span style={{ color: '#1565D8' }}>Go</span></div>
                <div style={{ fontSize: 12, color: '#888', marginTop: 3 }}>Сәлем, {currentUser?.name || 'Қонақ'} 👋</div>
              </div>
            </div>
            <button onClick={onLogout} style={{ border: '1px solid #EDEDED', background: '#fff', padding: '7px 12px', borderRadius: 10, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Шығу</button>
          </div>

          <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 10 }}>
            {MODES.map(m => (
              <button key={m.id} onClick={() => setMode(m.id)} style={{ flexShrink: 0, padding: '9px 13px', borderRadius: 20, border: mode === m.id ? `2px solid ${m.color}` : '1px solid #EDEDED', cursor: 'pointer', fontWeight: 700, fontSize: 13, background: mode === m.id ? `${m.color}14` : '#fff', color: mode === m.id ? m.color : '#555' }}>{m.label}</button>
            ))}
          </div>

          {mode !== 'scooter' && (
            <>
              <div style={{ background: '#F7F8FA', borderRadius: 15, padding: 5, border: '1px solid #EDEDEF' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 11px' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#FF3B30' }} />
                  <input value={from} onChange={(e) => setFrom(e.target.value)} onFocus={() => setPickMode('from')} placeholder="Қайдан?" style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, fontSize: 14, fontWeight: 500 }} />
                </div>
                <div style={{ height: 1, background: '#EDEDEF', margin: '0 11px' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 11px' }}>
                  <span style={{ width: 9, height: 9, borderRadius: '50%', background: '#1565D8' }} />
                  <input value={to} onChange={(e) => setTo(e.target.value)} onFocus={() => setPickMode('to')} placeholder={mode === 'delivery' ? 'Қайда жеткізу керек?' : mode === 'cargo' ? 'Қайда тасу керек?' : 'Қайда?'} style={{ border: 'none', outline: 'none', background: 'transparent', flex: 1, fontSize: 14, fontWeight: 500 }} />
                </div>
              </div>
              <div style={{ fontSize: 11, color: '#A0A0A0', marginTop: 6 }}>💡 Картаны басып нүктені таңдай аласың</div>
            </>
          )}

          {mode === 'taxi' && (
            <>
              {toPos && (
                <div style={{ background: '#EEF4FF', borderRadius: 14, padding: '12px 13px', marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div><div style={{ fontWeight: 700 }}>{loadingRoute ? '⏳ Маршрут...' : `📍 ${routeDistance.toFixed(1)} км • ~${routeTime} мин`}</div><div style={{ fontSize: 12, color: '#6B7A90' }}>{selected.name}</div></div>
                  <div style={{ fontWeight: 800, fontSize: 18, color: '#1565D8' }}>{finalPrice}₸</div>
                </div>
              )}
              <div style={{ fontWeight: 700, margin: '14px 0 8px' }}>Тарифті таңда</div>
              <div className="tariff-row">
                {TARIFFS.map((t) => {
                  const p = toPos ? Math.round(t.base + routeDistance * t.perKm) : t.base;
                  const active = tariff === t.id;
                  return (
                    <button key={t.id} onClick={() => setTariff(t.id)} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '10px 11px', borderRadius: 13, border: active ? `2px solid ${t.color}` : '1px solid #EDEDED', background: '#fff', cursor: 'pointer', textAlign: 'left' }}>
                      <span style={{ width: 38, height: 38, borderRadius: 11, background: `${t.color}1A`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 19 }}>{t.icon}</span>
                      <span style={{ flex: 1 }}><span style={{ display: 'block', fontWeight: 700, fontSize: 14 }}>{t.name}</span><span style={{ display: 'block', fontSize: 12, color: '#888' }}>{t.desc}</span></span>
                      <span style={{ fontWeight: 800 }}>{p}₸</span>{active && <span style={{ color: t.color }}>✓</span>}
                    </button>
                  );
                })}
              </div>
              <input value={comment} onChange={(e) => setComment(e.target.value)} placeholder="💬 Жүргізушіге пікір..." style={{ marginTop: 11, width: '100%', boxSizing: 'border-box', padding: '11px 13px', borderRadius: 11, border: '1px solid #EDEDED', outline: 'none', fontSize: 13 }} />
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 9 }}><input type="checkbox" checked={forOther} onChange={(e) => setForOther(e.target.checked)} /> Басқа адамға тапсырыс беру</label>
              <button onClick={handleOrder} style={{ marginTop: 11, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#1565D8', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>{to ? `Тапсырыс беру — ${finalPrice}₸` : 'Баратын жерді енгізіңіз'}</button>
            </>
          )}

          {mode === 'bus' && (
            <>
              <div style={{ background: '#FFF7ED', border: '1px solid #FFE5C2', borderRadius: 14, padding: 13, marginTop: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><b>🧭 {selectedBus} навигаторы</b><span style={{ fontSize: 11, background: '#fff', padding: '4px 8px', borderRadius: 20, fontWeight: 700, color: '#FF9500' }}>200₸ • 24 мин</span></div>
                <div style={{ display: 'flex', gap: 6, marginTop: 11 }}>
                  {['№ 12', '№ 65', '№ 120'].map((n) => (
                    <button key={n} onClick={() => setSelectedBus(n)} style={{ padding: '8px 14px', borderRadius: 20, border: 'none', cursor: 'pointer', fontWeight: 700, background: selectedBus === n ? '#FF9500' : '#fff', color: selectedBus === n ? '#fff' : '#333' }}>{n}</button>
                  ))}
                </div>
              </div>
              <button onClick={() => alert(`🚌 ${selectedBus} — орын сақталды!`)} style={{ marginTop: 11, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#FF9500', color: '#fff', fontWeight: 800, cursor: 'pointer' }}>{selectedBus} — орын алу • 200₸</button>
            </>
          )}

          {mode === 'delivery' && <DeliveryPanel distance={routeDistance} timeMin={routeTime} hasDestination={!!toPos} onOrder={(price) => alert(`📦 Жеткізу қабылданды!\n${from} → ${to}\nБаға: ${price}₸ • ~${routeTime} мин`)} />}
          {mode === 'cargo' && <CargoPanel distance={routeDistance} timeMin={routeTime} hasDestination={!!toPos} onOrder={(price, name, loaders) => alert(`🚚 Жүк қабылданды!\n${name} • ${price}₸\nЖүк тиеуші: ${loaders ? 'Иә' : 'Жоқ'}`)} />}
          {mode === 'scooter' && <ScooterPanel />}

          <div style={{ marginTop: 14, background: '#F7F8FA', borderRadius: 13, padding: '10px 13px', display: 'flex', justifyContent: 'space-between' }}>
            <div><div style={{ fontWeight: 700, fontSize: 13 }}>📞 +7 (775) 911-11-11</div><div style={{ fontSize: 11, color: '#888' }}>Телефон арқылы шақыру</div></div><span>→</span>
          </div>
        </div>

        <div className="yandex-map">
          <div style={{ position: 'absolute', top: 12, right: 12, zIndex: 1000, display: 'flex', gap: 6, background: '#fff', padding: 5, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.15)' }}>
            {(Object.keys(MAP_STYLES) as Array<keyof typeof MAP_STYLES>).map((key) => (
              <button key={key} onClick={() => setMapStyle(key)} style={{ padding: '6px 10px', borderRadius: 8, border: 'none', cursor: 'pointer', fontSize: 12, fontWeight: 700, background: mapStyle === key ? '#111' : '#F0F0F0', color: mapStyle === key ? '#fff' : '#000' }}>{MAP_STYLES[key].name}</button>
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
          </MapContainer>
        </div>

        <AiHelper />
      </div>
    </>
  );
}