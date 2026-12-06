import { useState } from 'react';
import './App.css';
import Login from './screens/Login';
import Registration from './screens/Registration';
import DriverRegistration from './screens/DriverRegistration';
import DriverLogin from './screens/DriverLogin';
import Mainpage from './screens/Mainpage';
import DriverDashboard from './screens/DriverDashboard';
import { supabase } from './supabaseClient';

type User = { 
  id?: number;
  name: string; 
  phone: string; 
  password: string;
  role?: string;
  carModel?: string;
  carNumber?: string;
  car_number?: string;
  car_model?: string;
  license?: string;
};

export default function App() {
  const [page, setPage] = useState<'login' | 'register' | 'driver-register' | 'driver-login' | 'taxi'>('login');
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  const handleRegister = async (name: string, phone: string, password: string) => {
    if (!name || !phone || !password) return alert('Барлығын толтыр!');
    try {
      const { data: existing } = await supabase.from('users').select('id').eq('phone', phone).maybeSingle();
      if (existing) return alert('Бұл нөмірмен аккаунт бар, кіріңіз!');

      const { data, error } = await supabase.from('users').insert([{ name, phone, password }]).select().single();
      if (error) throw error;
      setCurrentUser({ ...data, password, role: 'passenger' });
      setPage('taxi');
    } catch (e: any) {
      alert('Қате: ' + e.message);
    }
  };

  const handleDriverRegister = async (name: string, phone: string, password: string, carModel: string, carNumber: string, license: string) => {
    if (!name || !phone || !password || !carModel || !carNumber || !license) return alert('Барлығын толтыр!');
    try {
      const { data: userData, error: userError } = await supabase.from('users').insert([{ name, phone, password }]).select().single();
      if (userError) throw userError;

      const { error: driverError } = await supabase.from('drivers').insert([{ phone, car_model: carModel, car_number: carNumber, license }]);
      if (driverError) throw driverError;

      setCurrentUser({ ...userData, password, role: 'driver', carModel, carNumber, car_number: carNumber, car_model: carModel, license });
      setPage('taxi');
    } catch (e: any) {
      alert('Қате: ' + e.message);
    }
  };

  const handleLogin = async (phone: string, password: string) => {
    try {
      const { data: user, error } = await supabase.from('users').select('*').eq('phone', phone).maybeSingle();
      if (error) throw error;
      if (!user) return alert('Бұл нөмірмен аккаунт табылмады!');
      if (user.password !== password) return alert('Нөмір немесе құпия сөз қате!');

      const { data: driver } = await supabase.from('drivers').select('*').eq('phone', phone).maybeSingle();
      if (driver) {
        setCurrentUser({ ...user, password, role: 'driver', carModel: driver.car_model, carNumber: driver.car_number, car_number: driver.car_number, car_model: driver.car_model, license: driver.license });
      } else {
        setCurrentUser({ ...user, password, role: 'passenger' });
      }
      setPage('taxi');
    } catch (e: any) {
      alert('Қате: ' + e.message);
    }
  };

  const handleDriverLogin = async (phone: string, password: string) => {
    if (!phone || !password) return alert('Барлығын толтыр!');
    try {
      const { data: user, error } = await supabase.from('users').select('*').eq('phone', phone).maybeSingle();
      if (error) throw error;
      if (!user) return alert('Бұл нөмірмен аккаунт табылмады!');
      if (user.password !== password) return alert('Нөмір немесе құпия сөз қате!');

      const { data: driver } = await supabase.from('drivers').select('*').eq('phone', phone).maybeSingle();
      if (!driver) return alert('Бұл нөмір жүргізуші ретінде тіркелмеген! Алдымен жүргізуші болып тіркел.');

      setCurrentUser({ ...user, password, role: 'driver', carModel: driver.car_model, carNumber: driver.car_number, car_number: driver.car_number, car_model: driver.car_model, license: driver.license });
      setPage('taxi');
    } catch (e: any) {
      alert('Қате: ' + e.message);
    }
  };

  const handleLogout = () => {
    setCurrentUser(null);
    setPage('login');
  };

  return (
    // ✅ ЛОГИНДЕ - бұрынғыдай 'page' (көк), ТАКСИДЕ - 'app-root' (толық экран)
    <div className={page === 'taxi' ? 'app-root' : 'page'}>
      {page === 'login' && <Login onLogin={handleLogin} goRegister={() => setPage('register')} goDriverRegister={() => setPage('driver-register')} goDriverLogin={() => setPage('driver-login')} />}
      {page === 'register' && <Registration onRegister={handleRegister} goLogin={() => setPage('login')} />}
      {page === 'driver-register' && <DriverRegistration onDriverRegister={handleDriverRegister} goLogin={() => setPage('login')} />}
      {page === 'driver-login' && <DriverLogin onLogin={handleDriverLogin} goLogin={() => setPage('login')} />}
      {page === 'taxi' && currentUser?.role === 'driver' && (
        <DriverDashboard currentUser={currentUser} onLogout={handleLogout} />
      )}
      {page === 'taxi' && currentUser?.role !== 'driver' && (
        <Mainpage currentUser={currentUser} onLogout={handleLogout} />
      )}
    </div>
  );
}