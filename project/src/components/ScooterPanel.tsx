import { useState } from 'react';

export const SCOOTERS = [
  { id: 1, name: 'Jetkizy Scooter • 001', pos: [43.238, 76.905] as [number, number], battery: 82, price: '60₸/мин', dist: '120 м' },
  { id: 2, name: 'Jetkizy Scooter • 014', pos: [43.231, 76.895] as [number, number], battery: 64, price: '60₸/мин', dist: '340 м' },
  { id: 3, name: 'Jetkizy Scooter • 027', pos: [43.242, 76.912] as [number, number], battery: 95, price: '60₸/мин', dist: '510 м' },
];

export default function ScooterPanel() {
  const [selectedId, setSelectedId] = useState(1);

  return (
    <>
      <div style={{ background: '#EAF9FB', borderRadius: 14, padding: '12px 13px', marginTop: 2, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div><b style={{ fontSize: 14 }}>🛴 Жақын самокаттар</b><div style={{ fontSize: 12, color: '#666', marginTop: 2 }}>60₸/мин • Қалдыққа қарай төлейсің</div></div>
        <span style={{ fontSize: 11, background: '#fff', padding: '5px 9px', borderRadius: 20, fontWeight: 700, color: '#00B8D4' }}>3 жақын</span>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 10 }}>
        {SCOOTERS.map(s => {
          const active = selectedId === s.id;
          return (
            <button key={s.id} onClick={() => setSelectedId(s.id)} style={{ display: 'flex', alignItems: 'center', gap: 11, padding: '11px', borderRadius: 13, border: active ? '2px solid #00B8D4' : '1px solid #EDEDED', background: '#fff', cursor: 'pointer', textAlign: 'left' }}>
              <span style={{ width: 42, height: 42, borderRadius: 12, background: '#EAF9FB', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>🛴</span>
              <span style={{ flex: 1 }}><span style={{ display: 'block', fontWeight: 700, fontSize: 13 }}>{s.name}</span><span style={{ display: 'block', fontSize: 12, color: '#888' }}>🔋 {s.battery}% • {s.dist} қашықтықта</span></span>
              <span style={{ fontWeight: 800, fontSize: 13 }}>{s.price}</span>
              {active && <span style={{ color: '#00B8D4' }}>✓</span>}
            </button>
          );
        })}
      </div>

      <div style={{ fontSize: 12, color: '#888', marginTop: 10, lineHeight: 1.6 }}>💡 Картадан самокатты таңдап, QR кодын сканерле. Шлем киюді ұмытпа!</div>

      <button onClick={() => alert(`🛴 Самокат №${selectedId} брондалды!\nКод: 4821\n60₸/мин`)} style={{ marginTop: 12, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#00B8D4', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}>
        🛴 Самокатты брондау • Код: 4821
      </button>
    </>
  );
}