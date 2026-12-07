import { useState } from 'react';

type Props = {
  distance: number;
  timeMin: number;
  hasDestination: boolean;
  onOrder: (price: number, name: string, loaders: boolean) => void;
};

const CARGO_TYPES = [
  { id: 'porter', name: 'Porter', desc: '1 тоннаға дейін', price: 3500, icon: '🚚' },
  { id: 'gazel', name: 'Газель', desc: '1.5 тонна, мебель', price: 5500, icon: '🚛' },
  { id: 'truck', name: 'Жүк көлігі', desc: '3 тонна, көшу', price: 8500, icon: '🚚' },
];

export default function CargoPanel({ distance, timeMin, hasDestination, onOrder }: Props) {
  const [cargoType, setCargoType] = useState('porter');
  const [needLoaders, setNeedLoaders] = useState(false);

  const selected = CARGO_TYPES.find(c => c.id === cargoType)!;
  const price = hasDestination
    ? Math.round(selected.price + distance * 300 + (needLoaders ? 3000 : 0))
    : selected.price;

  return (
    <>
      <div style={{ fontWeight: 700, fontSize: 14, margin: '14px 0 8px' }}>Көлік түрі</div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {CARGO_TYPES.map(c => {
          const active = cargoType === c.id;
          return (
            <button
              key={c.id}
              onClick={() => setCargoType(c.id)}
              style={{
                display: 'flex', alignItems: 'center', gap: 11, padding: '11px', borderRadius: 13,
                border: active ? '2px solid #7C4DFF' : '1px solid #EDEDED',
                background: active ? '#F1EDFF' : '#fff',
                cursor: 'pointer', textAlign: 'left', width: '100%',
              }}
            >
              <span style={{ fontSize: 26 }}>{c.icon}</span>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontWeight: 700 }}>{c.name}</span>
                <span style={{ display: 'block', fontSize: 12, color: '#888' }}>{c.desc}</span>
              </span>
              <span style={{ fontWeight: 800 }}>{c.price}₸-ден</span>
              {active && <span style={{ color: '#7C4DFF', fontWeight: 800 }}>✓</span>}
            </button>
          );
        })}
      </div>

      <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 11, background: '#F7F8FA', padding: '11px 12px', borderRadius: 12, cursor: 'pointer' }}>
        <input
          type="checkbox"
          checked={needLoaders}
          onChange={(e) => setNeedLoaders(e.target.checked)}
          style={{ width: 16, height: 16, accentColor: '#7C4DFF' }}
        />
        💪 Жүк тиеуші керек (+3000₸) — 2 адам
      </label>

      {hasDestination && (
        <div style={{ background: '#F1EDFF', borderRadius: 14, padding: '12px 13px', marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 700 }}>📍 {distance.toFixed(1)} км • ~{timeMin} мин</div>
            <div style={{ fontSize: 12, color: '#666' }}>{selected.name}</div>
          </div>
          <div style={{ fontWeight: 800, fontSize: 18, color: '#7C4DFF' }}>{price}₸</div>
        </div>
      )}

      <button
        onClick={() => onOrder(price, selected.name, needLoaders)}
        style={{ marginTop: 12, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#7C4DFF', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}
      >
        {hasDestination ? `Жүк көлігі шақыру — ${price}₸` : 'Баратын жерді енгізіңіз'}
      </button>
    </>
  );
}