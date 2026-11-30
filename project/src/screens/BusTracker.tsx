import { useState, useEffect } from 'react';
import { Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';

const busIcon = new L.Icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/3448/3448339.png',
  iconSize: [38, 38],
  iconAnchor: [19, 19],
});

const stopIcon = new L.Icon({
  iconUrl: 'https://cdn-icons-png.flaticon.com/512/684/684908.png',
  iconSize: [28, 28],
  iconAnchor: [14, 28],
});

// ӘР АВТОБУСТЫҢ ӨЗ АЯЛДАМАЛАРЫ — КАРТАДАҒЫ НАҚТЫ КӨШЕЛЕР БОЙЫМЕН
export const BUS_DATA: Record<string, {
  color: string;
  stops: { name: string; pos: [number, number] }[];
}> = {
  '№ 12': {
    color: '#FF9500',
    stops: [
      { name: 'Арғымақ', pos: [43.235, 76.89] },
      { name: 'Момышұлы', pos: [43.238, 76.91] },
      { name: 'Саина', pos: [43.24, 76.925] },
      { name: 'Алтынсарин', pos: [43.242, 76.94] },
      { name: 'Абылай хан', pos: [43.248, 76.97] },
    ],
  },
  '№ 65': {
    color: '#00B050',
    stops: [
      { name: 'Сейфуллин / Райымбек', pos: [43.255, 76.93] },
      { name: 'Сейфуллин / Мақатаев', pos: [43.245, 76.935] },
      { name: 'Сейфуллин / Абай', pos: [43.238, 76.94] },
      { name: 'Сейфуллин / Тимирязев', pos: [43.228, 76.945] },
      { name: 'Сейфуллин / Әл-Фараби', pos: [43.218, 76.95] },
    ],
  },
  '№ 120': {
    color: '#9C27B0',
    stops: [
      { name: 'Достық / Сәтбаев', pos: [43.235, 76.96] },
      { name: 'Достық / Абай', pos: [43.245, 76.955] },
      { name: 'Достық / Әл-Фараби', pos: [43.225, 76.97] },
      { name: 'Достық / Назарбаев', pos: [43.215, 76.98] },
      { name: 'Медеу', pos: [43.205, 76.99] },
    ],
  },
};

// OSRM-мен жол бойымен маршрут алу
async function getRoadRoute(stops: { pos: [number, number] }[]): Promise<[number, number][]> {
  try {
    const coordsStr = stops.map(s => `${s.pos[1]},${s.pos[0]}`).join(';');
    const url = `https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`;
    const res = await fetch(url);
    const data = await res.json();
    if (data.routes?.[0]) {
      return data.routes[0].geometry.coordinates.map(
        (c: [number, number]) => [c[1], c[0]] as [number, number]
      );
    }
  } catch {}
  // OSRM істемесе — аялдамалар арқылы
  return stops.map(s => s.pos);
}

export default function BusTracker({ selectedBus }: { selectedBus: string }) {
  const [roadRoute, setRoadRoute] = useState<[number, number][]>([]);
  const [loading, setLoading] = useState(true);

  // Таңдалған автобустың өз автобусы ғана жүреді
  const [busProgress, setBusProgress] = useState(0.05);

  const busInfo = BUS_DATA[selectedBus] || BUS_DATA['№ 12'];

  // Басқан сайын жаңа маршрутты OSRM-нен аламыз
  useEffect(() => {
    setLoading(true);
    setBusProgress(0.05);
    getRoadRoute(busInfo.stops).then((coords) => {
      setRoadRoute(coords);
      setLoading(false);
    });
  }, [selectedBus]);

  // Автобус жол бойымен жүреді
  useEffect(() => {
    const timer = setInterval(() => {
      setBusProgress((p) => (p + 0.0008) % 1);
    }, 500);
    return () => clearInterval(timer);
  }, []);

  const getBusPos = (): [number, number] => {
    if (roadRoute.length === 0) return busInfo.stops[0].pos;
    const idx = Math.floor(busProgress * (roadRoute.length - 1));
    const next = Math.min(idx + 1, roadRoute.length - 1);
    const t = busProgress * (roadRoute.length - 1) - idx;
    return [
      roadRoute[idx][0] + (roadRoute[next][0] - roadRoute[idx][0]) * t,
      roadRoute[idx][1] + (roadRoute[next][1] - roadRoute[idx][1]) * t,
    ];
  };

  const getNearestStop = () => {
    const pos = getBusPos();
    let nearest = busInfo.stops[0];
    let minD = 9999;
    busInfo.stops.forEach((s) => {
      const d = Math.hypot(s.pos[0] - pos[0], s.pos[1] - pos[1]);
      if (d < minD) { minD = d; nearest = s; }
    });
    return nearest.name;
  };

  return (
    <>
      {/* Тек таңдалған автобустың жолы, оның түсімен */}
      {roadRoute.length > 0 && (
        <Polyline
          positions={roadRoute}
          pathOptions={{
            color: busInfo.color,
            weight: 6,
            opacity: 0.95,
            lineJoin: 'round',
            lineCap: 'round',
          }}
        />
      )}

      {/* Тек осы автобустың аялдамалары */}
      {busInfo.stops.map((s, i) => (
        <Marker key={i} position={s.pos} icon={stopIcon}>
          <Popup>🚏 {i + 1}. {s.name}<br />{selectedBus} тоқтайды</Popup>
        </Marker>
      ))}

      {/* Тек осы автобус, жол бойымен */}
      <Marker position={getBusPos()} icon={busIcon}>
        <Popup>
          🚌 {selectedBus}<br />
          Қазір: {getNearestStop()}<br />
          {loading ? 'Маршрут салынуда...' : 'Жол бойымен келе жатыр'}
        </Popup>
      </Marker>
    </>
  );
}