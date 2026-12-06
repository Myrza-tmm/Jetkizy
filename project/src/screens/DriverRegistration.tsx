import { useState } from 'react';

type Props = {
  onDriverRegister: (name: string, phone: string, password: string, carModel: string, carNumber: string, license: string) => void;
  goLogin: () => void;
};

const CARS = [
  'Chevrolet Cobalt', 'Chevrolet Nexia', 'Chevrolet Spark', 'Chevrolet Lacetti', 'Chevrolet Gentra',
  'Chevrolet Malibu', 'Chevrolet Tracker', 'Chevrolet Onix', 'Chevrolet Equinox', 'Chevrolet Traverse',
  'Kia Rio', 'Kia K5', 'Kia Cerato', 'Kia Sportage', 'Kia Sorento', 'Kia Seltos', 'Kia Picanto', 'Kia Soul', 'Kia Stinger', 'Kia Carnival',
  'Hyundai Accent', 'Hyundai Elantra', 'Hyundai Sonata', 'Hyundai Tucson', 'Hyundai Santa Fe', 'Hyundai Creta', 'Hyundai Solaris', 'Hyundai Palisade', 'Hyundai Kona', 'Hyundai i30',
  'Toyota Camry', 'Toyota Corolla', 'Toyota Land Cruiser Prado', 'Toyota Land Cruiser 200', 'Toyota RAV4', 'Toyota Hilux', 'Toyota Yaris', 'Toyota C-HR', 'Toyota Highlander', 'Toyota Fortuner',
  'Lada Granta', 'Lada Vesta', 'Lada Priora', 'Lada Niva', 'Lada Largus', 'Lada XRAY', 'Lada Kalina', 'Lada 2107', 'Lada 2114', 'Lada 2110',
  'Nissan Almera', 'Nissan Sentra', 'Nissan Qashqai', 'Nissan X-Trail', 'Nissan Patrol', 'Nissan Terrano', 'Nissan Juke', 'Nissan Leaf', 'Nissan Murano', 'Nissan Pathfinder',
  'Volkswagen Polo', 'Volkswagen Passat', 'Volkswagen Tiguan', 'Volkswagen Touareg', 'Volkswagen Jetta', 'Volkswagen Golf', 'Volkswagen Teramont', 'Volkswagen T-Roc', 'Volkswagen Arteon', 'Volkswagen Taos',
  'Renault Logan', 'Renault Sandero', 'Renault Duster', 'Renault Kaptur', 'Renault Arkana', 'Renault Megane', 'Renault Fluence', 'Renault Koleos', 'Renault Clio', 'Renault Symbol',
  'Daewoo Nexia', 'Daewoo Matiz', 'Daewoo Gentra', 'Ravon R2', 'Ravon R4', 'Ravon Nexia R3',
  'Chery Tiggo 4', 'Chery Tiggo 7', 'Chery Tiggo 8', 'Chery Arrizo 6', 'Haval Jolion', 'Haval F7', 'Haval H6', 'Geely Coolray', 'Geely Atlas', 'Geely Emgrand', 'Changan CS35', 'Changan CS55', 'Changan CS75', 'EXEED TXL', 'EXEED VX',
  'Mercedes-Benz C-Class', 'Mercedes-Benz E-Class', 'Mercedes-Benz S-Class', 'Mercedes-Benz GLE', 'Mercedes-Benz GLC', 'BMW 3 Series', 'BMW 5 Series', 'BMW X5', 'BMW X6', 'Audi A4', 'Audi A6', 'Audi Q5', 'Lexus RX', 'Lexus LX', 'Lexus ES', 'Mazda 3', 'Mazda 6', 'Mazda CX-5', 'Honda Accord', 'Honda CR-V', 'Mitsubishi Outlander', 'Mitsubishi Pajero', 'Subaru Forester', 'Skoda Octavia', 'Skoda Kodiaq', 'Skoda Rapid', 'Peugeot 301', 'Peugeot 408', 'Citroen C4', 'Opel Astra', 'Opel Mokka', 'JAC J7', 'JAC S3', 'Jetour X70', 'Jetour X90', 'Tank 300', 'LiXiang L7', 'Zeekr 001', 'BYD Song Plus', 'BYD Han',
];

function formatPhone(value: string) {
  const digits = value.replace(/\D/g, '');
  let clean = digits;
  if (clean.startsWith('8')) clean = '7' + clean.slice(1);
  if (!clean.startsWith('7')) clean = '7' + clean;
  clean = clean.slice(0, 11);
  let result = '+7';
  if (clean.length > 1) result += ' ' + clean.slice(1, 4);
  if (clean.length > 4) result += ' ' + clean.slice(4, 7);
  if (clean.length > 7) result += ' ' + clean.slice(7, 9);
  if (clean.length > 9) result += ' ' + clean.slice(9, 11);
  return result;
}

function formatCarNumber(value: string) {
  const clean = value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  let result = '';
  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if ((i < 3 || i >= 6) && /[0-9]/.test(ch)) result += ch;
    if (i >= 3 && i < 6 && /[A-Z]/.test(ch)) result += ch;
  }
  return result;
}

function formatLicense(value: string) {
  return value.replace(/\D/g, '').slice(0, 9);
}

export default function DriverRegistration({ onDriverRegister, goLogin }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [carModel, setCarModel] = useState('');
  const [carNumber, setCarNumber] = useState('');
  const [license, setLicense] = useState('');

  return (
    <div className="phone">
      <div className="auth-top">
        <div className="logo">🚕</div>
        <h1>Jetkizy</h1>
        <p>Жылдам. Қауіпсіз. Ыңғайлы.</p>
      </div>

      <div className="card">
        <h2>Жүргізуші ретінде тіркелу</h2>
        <p className="sub">Жолаушыларды тасып, табыс тап</p>

        <label>Аты-жөнің</label>
        <div className="input-wrap">
          <span>👤</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="Аты-жөнің" />
        </div>

        <label>Телефон нөмірі</label>
        <div className="input-wrap">
          <span>📱</span>
          <input value={phone} onChange={e => setPhone(formatPhone(e.target.value))} placeholder="+7 777 123 45 67" inputMode="numeric" maxLength={17} />
        </div>

        <label>Құпия сөз</label>
        <div className="input-wrap" style={{ position: 'relative' }}>
          <span>🔒</span>
          <input type={showPassword ? "text" : "password"} value={password} onChange={e => setPassword(e.target.value)} placeholder="••••••••" maxLength={20} style={{ paddingRight: '40px' }} />
          <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '18px', padding: 0 }}>
            {showPassword ? "🙈" : "👁️"}
          </button>
        </div>

        <label>Көлік маркасы</label>
        {/* БАСҚА ЖОЛДАРМЕН БІРДЕЙ БОЛУ ҮШІН input-wrap ЕМЕС, ӨЗ СТИЛІМЕН */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          background: '#F1F5F9',
          borderRadius: '12px',
          padding: '0 14px',
          marginBottom: '12px',
          width: '100%',
          boxSizing: 'border-box',
          minHeight: '48px',
        }}>
          <span style={{ fontSize: '18px', flexShrink: 0, lineHeight: 1 }}>🚗</span>
          <select
            value={carModel}
            onChange={e => setCarModel(e.target.value)}
            style={{
              flex: 1,
              minWidth: 0,
              width: '100%',
              border: 'none',
              outline: 'none',
              background: 'transparent',
              fontSize: '15px',
              fontFamily: 'inherit',
              padding: '14px 0',
              cursor: 'pointer',
              color: carModel ? '#111827' : '#9CA3AF',
            }}
          >
            <option value="" disabled>Көлігіңізді таңдаңыз</option>
            {CARS.map(car => <option key={car} value={car} style={{ color: '#111827' }}>{car}</option>)}
          </select>
          <span style={{ fontSize: '12px', color: '#9CA3AF', flexShrink: 0 }}></span>
        </div>

        <label>Мемлекеттік нөмір</label>
        <div className="input-wrap">
          <span>🔢</span>
          <input value={carNumber} onChange={e => setCarNumber(formatCarNumber(e.target.value))} placeholder="123ABC02" maxLength={8} style={{ textTransform: 'uppercase' }} />
        </div>

        <label>Куәлік нөмірі</label>
        <div className="input-wrap">
          <span>🪪</span>
          <input value={license} onChange={e => setLicense(formatLicense(e.target.value))} placeholder="123456789" inputMode="numeric" maxLength={9} />
        </div>

        <button className="main-btn" onClick={() => onDriverRegister(name, phone, password, carModel, carNumber, license)}>Тіркелу →</button>
        <p className="link">Аккаунтың бар ма? <b onClick={goLogin}>Кіру</b></p>
      </div>
    </div>
  );
}