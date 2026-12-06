import { useState } from 'react';
import './App.css';
import Login from './screens/Login';
import Registration from './screens/Registration';
import DriverRegistration from './screens/DriverRegistration';
import DriverLogin from './screens/DriverLogin';
import Mainpage from './screens/Mainpage';
import DriverDashboard from './screens/DriverDashboard';

type User = { 
  id?: number;
  name: string; 
  phone: string; 
  password: string;
  role?: string;
  carModel?: string;
  carNumber?: string;
  license?: string;
};

export default function App() {
  const [page, setPage] = useState<'login' | 'register' | 'driver-register' | 'driver-login' | 'taxi'>('login');
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const handleRegister = async (name: string, phone: string, password: string) => {
    if (!name || !phone || !password) return alert('Барлығын толтыр!');
    try {
      const res = await fetch('https://jetkizy.onrender.com/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, password }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.message || 'Қате!');
      setCurrentUser({ ...data.user, password, role: 'passenger' });
      setPage('taxi');
    } catch (e) {
      alert('Бэкенд істемей тұр!');
    }
  };

  const handleDriverRegister = async (name: string, phone: string, password: string, carModel: string, carNumber: string, license: string) => {
    if (!name || !phone || !password || !carModel || !carNumber || !license) return alert('Барлығын толтыр!');
    try {
      const res = await fetch('https://jetkizy.onrender.com/api/driver-register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone, password, carModel, carNumber, license }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.message || 'Қате!');
      setCurrentUser({ ...data.user, password, role: 'driver', carModel, carNumber, license });
      setPage('taxi');
    } catch (e) {
      alert('Бэкенд істемей тұр!');
    }
  };

  const handleLogin = async (phone: string, password: string) => {
    try {
      const res = await fetch('https://jetkizy.onrender.com/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.message || 'Нөмір немесе құпия сөз қате!');

      let role = 'passenger';
      try {
        const dRes = await fetch('https://jetkizy.onrender.com/api/drivers');
        const drivers = await dRes.json();
        const found = Array.isArray(drivers) ? drivers.find((d: any) => d.phone === phone) : null;
        if (found) {
          role = 'driver';
          setCurrentUser({ ...data.user, password, role, carModel: found.car_model, carNumber: found.car_number, license: found.license });
        } else {
          setCurrentUser({ ...data.user, password, role });
        }
      } catch {
        setCurrentUser({ ...data.user, password, role });
      }
      setPage('taxi');
    } catch (e) {
      alert('Бэкендке қосыла алмады!');
    }
  };

  // ЖҮРГІЗУШІГЕ АРНАЛҒАН БӨЛЕК КІРУ
  const handleDriverLogin = async (phone: string, password: string) => {
    if (!phone || !password) return alert('Барлығын толтыр!');
    try {
      const res = await fetch('https://jetkizy.onrender.com/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, password }),
      });
      const data = await res.json();
      if (!res.ok) return alert(data.message || 'Нөмір немесе құпия сөз қате!');

      const dRes = await fetch('https://jetkizy.onrender.com/api/drivers');
      const drivers = await dRes.json();
      const found = Array.isArray(drivers) ? drivers.find((d: any) => d.phone === phone) : null;
      if (!found) return alert('Бұл нөмір жүргізуші ретінде тіркелмеген! Алдымен жүргізуші болып тіркел.');

      setCurrentUser({ ...data.user, password, role: 'driver', carModel: found.car_model, carNumber: found.car_number, license: found.license });
      setPage('taxi');
    } catch {
      alert('Бэкендке қосыла алмады!');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setPage('login');
  };

  return (
    <div className="page">
      {page === 'login' && <Login onLogin={handleLogin} goRegister={() => setPage('register')} goDriverRegister={() => setPage('driver-register')} goDriverLogin={() => setPage('driver-login')} />}
      {page === 'register' && <Registration onRegister={handleRegister} goLogin={() => setPage('login')} />}
      {page === 'driver-register' && <DriverRegistration onDriverRegister={handleDriverRegister} goLogin={() => setPage('login')} />}
      {page === 'driver-login' && <DriverLogin onLogin={handleDriverLogin} goLogin={() => setPage('login')} />}
      {page === 'taxi' && currentUser?.role === 'driver' && (
        <DriverDashboard user={currentUser} onLogout={handleLogout} />
      )}
      {page === 'taxi' && currentUser?.role !== 'driver' && (
        <Mainpage currentUser={currentUser} onLogout={handleLogout} />
      )}
    </div>
  );
}