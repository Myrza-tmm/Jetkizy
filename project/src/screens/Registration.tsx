import { useState } from 'react';

type Props = {
  onRegister: (name: string, phone: string, password: string) => void;
  goLogin: () => void;
};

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

export default function Registration({ onRegister, goLogin }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="phone">
      <div className="auth-top">
        <div className="logo">🚕</div>
        <h1>Jetkizy</h1>
        <p></p>
      </div>

      <div className="card">
        <h2>Тіркелу</h2>
        <p className="sub"></p>

        <label>Есіміңіз</label>
        <div className="input-wrap">
          <span>👤</span>
          <input value={name} onChange={e => setName(e.target.value)} placeholder="" maxLength={30} />
        </div>

        <label>Телефон нөмірі</label>
        <div className="input-wrap">
          <span>📱</span>
          <input
            value={phone}
            onChange={e => setPhone(formatPhone(e.target.value))}
            placeholder="+7 777 123 45 67"
            inputMode="numeric"
            maxLength={17}
          />
        </div>

        <label>Құпия сөз</label>
        <div className="input-wrap" style={{ position: 'relative' }}>
          <span>🔒</span>
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Кемінде 6 таңба"
            maxLength={20}
            style={{ paddingRight: '40px' }}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', fontSize: '18px', padding: 0 }}
          >
            {showPassword ? "🙈" : "👁️"}
          </button>
        </div>

        <button className="main-btn" onClick={() => onRegister(name, phone, password)}>Тіркелу →</button>
        <p className="link">Аккаунтыңыз бар ма? <b onClick={goLogin}>Кіру</b></p>
      </div>
    </div>
  );
}