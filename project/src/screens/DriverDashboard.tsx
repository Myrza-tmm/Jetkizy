import { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

type Props = { currentUser: any; onLogout: () => void };

const icon = new L.Icon({
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
  iconSize: [25, 41],
  iconAnchor: [12, 41],
});

const ORDERS = [
  { id: 10, price: 1603, km: 1.61, tariff: 'comfort-plus', from: 'Бостандық ауданы, Алматы', to: 'Василий Клочков көшесі, 168', fromPos: [43.235, 76.9] as [number, number], toPos: [43.245, 76.92] as [number, number] },
  { id: 9, price: 2364, km: 1.61, tariff: 'business', from: 'Бостандық ауданы, Алматы', to: 'Василий Клочков көшесі, 168', fromPos: [43.235, 76.9] as [number, number], toPos: [43.242, 76.915] as [number, number] },
];

function MapFly({ pos }: { pos: [number, number] }) {
  const map = useMap();
  useEffect(() => {
    map.flyTo(pos, 15);
    setTimeout(() => map.invalidateSize(), 200);
  }, [pos, map]);
  return null;
}

export default function DriverDashboard({ currentUser, onLogout }: Props) {
  const [online, setOnline] = useState(false);
  const [selected, setSelected] = useState(ORDERS[0]);
  const [route, setRoute] = useState<[number, number][]>([]);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);

  useEffect(() => {
    const fn = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', fn);
    return () => window.removeEventListener('resize', fn);
  }, []);

  // Жолаушыдағыдай - OSRM арқылы көше бойымен маршрут
  useEffect(() => {
    const fetchRoute = async () => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${selected.fromPos[1]},${selected.fromPos[0]};${selected.toPos[1]},${selected.toPos[0]}?overview=full&geometries=geojson`;
        const res = await fetch(url);
        const data = await res.json();
        if (data.routes?.[0]) {
          setRoute(data.routes[0].geometry.coordinates.map((c: [number, number]) => [c[1], c[0]] as [number, number]));
        } else {
          setRoute([selected.fromPos, selected.toPos]);
        }
      } catch {
        setRoute([selected.fromPos, selected.toPos]);
      }
    };
    fetchRoute();
  }, [selected]);

  const list = (
    <>
      <div style={{ background: '#1565D8', margin: -16, marginBottom: 14, padding: '18px 16px', color: '#fff', borderRadius: isMobile ? '0 0 20px 20px' : 0 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 20, fontWeight: 800 }}>Сәлем, {currentUser?.name || 'm'} 👋</div>
            <div style={{ fontSize: 12, opacity: 0.85, marginTop: 4 }}>{currentUser?.phone || '+7 111 111 11 11'} • {currentUser?.car || 'Kia Picanto • 456IBG23'}</div>
          </div>
          <button onClick={onLogout} style={{ background: 'rgba(255,255,255,0.2)', color: '#fff', border: 'none', padding: '8px 14px', borderRadius: 20, fontWeight: 700, fontSize: 12 }}>Шығу</button>
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
          <button onClick={() => setOnline(true)} style={{ flex: 1, padding: '11px 0', borderRadius: 12, border: 'none', fontWeight: 800, background: online ? '#fff' : 'rgba(255,255,255,0.2)', color: online ? '#1565D8' : '#fff' }}>🟢 Желіде</button>
          <button onClick={() => setOnline(false)} style={{ flex: 1, padding: '11px 0', borderRadius: 12, border: 'none', fontWeight: 800, background: !online ? '#fff' : 'rgba(255,255,255,0.2)', color: !online ? '#1565D8' : '#fff' }}>⚪ Офлайн</button>
        </div>
        <div style={{ display: 'flex', gap: 12, marginTop: 14, fontSize: 13 }}>
          <span>💰 Бүгін: <b>25 465 ₸</b></span>
          <span>📦 Заказ: <b>5</b></span>
        </div>
      </div>

      <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 10 }}>Жаңа заказдар</div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {ORDERS.map(o => {
          const active = selected.id === o.id;
          return (
            <div key={o.id} onClick={() => setSelected(o)} style={{ border: active ? '2px solid #1565D8' : '1px solid #EDEDED', borderRadius: 16, padding: 14, cursor: 'pointer', background: active ? '#EEF4FF' : '#fff' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <b>Заказ #{o.id}</b>
                <b style={{ color: '#1565D8' }}>{o.price} ₸</b>
              </div>
              <div style={{ fontSize: 13, color: '#333', marginTop: 8, lineHeight: 1.4 }}>📍 {o.from}<br />🏁 {o.to}</div>
              <div style={{ fontSize: 12, color: '#888', marginTop: 6 }}>{o.km} км • {o.tariff}</div>
              <button onClick={(e) => { e.stopPropagation(); alert(`Заказ #${o.id} қабылданды!`); }} style={{ width: '100%', marginTop: 10, padding: '12px 0', borderRadius: 12, border: 'none', background: '#00A651', color: '#fff', fontWeight: 800 }}>Қабылдау ✓</button>
            </div>
          );
        })}
      </div>
    </>
  );

  const map = (
    <MapContainer center={selected.fromPos} zoom={14} style={{ width: '100%', height: '100%' }} zoomControl={false}>
      <TileLayer url="https://tile2.maps.2gis.com/tiles?x={x}&y={y}&z={z}&v=1" attribution="&copy; 2GIS" />
      <MapFly pos={selected.fromPos} />
      <Marker position={selected.fromPos} icon={icon}><Popup>📍 {selected.from}</Popup></Marker>
      <Marker position={selected.toPos} icon={icon}><Popup>🏁 {selected.to}</Popup></Marker>
      {route.length > 0 && (
        <Polyline positions={route} pathOptions={{ color: '#1565D8', weight: 6, opacity: 0.95 }} />
      )}
    </MapContainer>
  );

  if (isMobile) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100dvh', background: '#fff', overflow: 'hidden' }}>
        <div style={{ height: '38vh', flexShrink: 0, position: 'relative' }}>{map}</div>
        <div style={{ flex: 1, overflowY: 'auto', padding: 16 }}>{list}</div>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', width: '100vw', height: '100vh', overflow: 'hidden', background: '#fff' }}>
      <div style={{ width: 420, flexShrink: 0, height: '100vh', overflowY: 'auto', padding: 16, borderRight: '1px solid #EDEDED' }}>{list}</div>
      <div style={{ flex: 1, height: '100vh', position: 'relative' }}>
        <div style={{ position: 'absolute', top: 12, left: 12, zIndex: 1000, background: '#fff', padding: '10px 14px', borderRadius: 12, boxShadow: '0 4px 16px rgba(0,0,0,0.2)', fontWeight: 700, fontSize: 13 }}>
          📍 Заказ #{selected.id} • {selected.price} ₸ • {selected.km} км
        </div>
        {map}
      </div>
    </div>
  );
}