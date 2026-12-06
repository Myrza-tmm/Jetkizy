import { useState } from 'react';
import './App.css';
import Login from './screens/Login';
import Registration from './screens/Registration';
import DriverRegistration from './screens/DriverRegistration';
import Mainpage from './screens/Mainpage';

type User = { 
  name: string; 
  phone: string; 
  password: string;
  role?: string;
  carModel?: string;
  carNumber?: string;
  license?: string;
};

export default function App() {
  const [page, setPage] = useState<'login' | 'register' | 'driver-register' | 'taxi'>('login');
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
      setCurrentUser(data.user);
      setPage('taxi');
    } catch (e) {
      alert('Бэкенд істемей тұр! Терминалда backend-те npm start тұрғанын тексер');
    }
  };

  // ЖҮРГІЗУШІНІ ТІРКЕУ - ЖАҢА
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
      setCurrentUser(data.user);
      setPage('taxi');
    } catch (e) {
      alert('Бэкенд істемей тұр! Терминалда backend-те npm start тұрғанын тексер');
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
      setCurrentUser(data.user);
      setPage('taxi');
    } catch (e) {
      alert('Бэкендке қосыла алмады!');
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setPage('login');
  };

  return (
    <div className="page">
      {page === 'login' && <Login onLogin={handleLogin} goRegister={() => setPage('register')} goDriverRegister={() => setPage('driver-register')} />}
      {page === 'register' && <Registration onRegister={handleRegister} goLogin={() => setPage('login')} />}
      {page === 'driver-register' && <DriverRegistration onDriverRegister={handleDriverRegister} goLogin={() => setPage('login')} />}
      {page === 'taxi' && <Mainpage currentUser={currentUser} onLogout={handleLogout} />}
    </div>
  );
}