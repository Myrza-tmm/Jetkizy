import { useState } from 'react';

type Props = {
  onLogin: (phone: string, password: string) => void;
  goRegister: () => void;
  goDriverRegister: () => void;
  goDriverLogin: () => void;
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

export default function Login({ onLogin, goRegister, goDriverRegister, goDriverLogin }: Props) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="phone">
      <div className="auth-top">
        <div className="logo">🚕</div>
        <h1>Jetkizy</h1>
        <p>Жылдам. Қауіпсіз. Ыңғайлы.</p>
      </div>
      <div className="card">
        <h2>Кіру</h2>
        <p className="sub">Аккаунтыңызға кіріңіз</p>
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
        <button className="main-btn" onClick={() => onLogin(phone, password)}>Кіру →</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '14px 0' }}>
          <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />
          <span style={{ fontSize: 12, color: '#9ca3af' }}>немесе</span>
          <div style={{ flex: 1, height: 1, background: '#e5e7eb' }} />
        </div>
        <button onClick={goDriverLogin} style={{ width: '100%', padding: 13, borderRadius: 12, border: '2px solid #0f172a', background: '#0f172a', color: '#facc15', fontWeight: 'bold', fontSize: 15, cursor: 'pointer' }}>
          🚕 Жүргізуші болып кіру
        </button>
        <p className="link">Аккаунт жоқ па? <b onClick={goRegister}>Тіркелу</b></p>
        <p className="link">Жүргізушісің бе? <b onClick={goDriverRegister} style={{ color: '#8B5CF6' }}>Жүргізуші ретінде тіркелу</b></p>
      </div>
    </div>
  );
}