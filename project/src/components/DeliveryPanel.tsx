import { useState } from 'react';

type Props = {
  distance: number;
  timeMin: number;
  hasDestination: boolean;
  onOrder: (price: number, deliveryType: string, weight: string) => void;
};

export default function DeliveryPanel({ distance, timeMin, hasDestination, onOrder }: Props) {
  const [deliveryType, setDeliveryType] = useState('food');
  const [weight, setWeight] = useState('light');

  const price = hasDestination
    ? Math.round(500 + distance * 200 + (weight === 'heavy' ? 500 : 0))
    : 500;

  return (
    <>
      <div style={{ fontWeight: 700, fontSize: 14, margin: '14px 0 8px' }}>Не жеткіземіз?</div>
      <div style={{ display: 'flex', gap: 7 }}>
        {[
          { id: 'food', label: '🍔 Тамақ', desc: '30 мин' },
          { id: 'doc', label: '📄 Құжат', desc: 'Тез' },
          { id: 'parcel', label: '📦 Сәлемдеме', desc: 'Абайлап' },
        ].map(d => (
          <button
            key={d.id}
            onClick={() => setDeliveryType(d.id)}
            style={{
              flex: 1, padding: '11px 6px', borderRadius: 13,
              border: deliveryType === d.id ? '2px solid #00A651' : '1px solid #EDEDED',
              background: deliveryType === d.id ? '#EAFBF2' : '#fff',
              cursor: 'pointer',
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 13 }}>{d.label}</div>
            <div style={{ fontSize: 11, color: '#888', marginTop: 2 }}>{d.desc}</div>
          </button>
        ))}
      </div>

      <div style={{ fontWeight: 700, fontSize: 14, margin: '13px 0 8px' }}>Салмағы</div>
      <div style={{ display: 'flex', gap: 7 }}>
        <button
          onClick={() => setWeight('light')}
          style={{
            flex: 1, padding: '10px 0', borderRadius: 12,
            border: weight === 'light' ? '2px solid #00A651' : '1px solid #EDEDED',
            background: weight === 'light' ? '#EAFBF2' : '#fff',
            fontWeight: 700, cursor: 'pointer', fontSize: 13,
          }}
        >
          🪶 Жеңіл • 2кг дейін
        </button>
        <button
          onClick={() => setWeight('heavy')}
          style={{
            flex: 1, padding: '10px 0', borderRadius: 12,
            border: weight === 'heavy' ? '2px solid #00A651' : '1px solid #EDEDED',
            background: weight === 'heavy' ? '#EAFBF2' : '#fff',
            fontWeight: 700, cursor: 'pointer', fontSize: 13,
          }}
        >
          🏋️ Ауыр • +500₸
        </button>
      </div>

      {hasDestination && (
        <div style={{ background: '#EAFBF2', borderRadius: 14, padding: '12px 13px', marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 700 }}>📍 {distance.toFixed(1)} км • ~{timeMin} мин</div>
            <div style={{ fontSize: 12, color: '#666' }}>Курьер жолда</div>
          </div>
          <div style={{ fontWeight: 800, fontSize: 18, color: '#00A651' }}>{price}₸</div>
        </div>
      )}

      <button
        onClick={() => onOrder(price, deliveryType, weight)}
        style={{ marginTop: 12, width: '100%', padding: '14px 0', borderRadius: 13, border: 'none', background: '#00A651', color: '#fff', fontWeight: 800, fontSize: 15, cursor: 'pointer' }}
      >
        {hasDestination ? `Курьер шақыру — ${price}₸` : 'Баратын жерді енгізіңіз'}
      </button>
    </>
  );
}