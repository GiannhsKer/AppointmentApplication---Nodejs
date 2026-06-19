import { useState, useEffect } from 'react';
import { apiService } from './services/api';
import Calendar from './components/Calendar';
import Map from './components/Map';
import Footer from './components/Footer';
import Login from './components/Login';
import './App.css';

function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  // Barbershop location (you can change these coordinates)
  const barbershopLocation = {
    latitude: 40.7128, // Example: New York City
    longitude: -74.0060,
    address: '123 Main Street, Downtown, NY 10001',
    phone: '(555) 123-4567',
  };

  useEffect(() => {
    // Check if user is already authenticated
    setIsAuthenticated(apiService.isAuthenticated());
    setLoading(false);
  }, []);

  const handleLogin = () => {
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    apiService.logout();
    setIsAuthenticated(false);
  };

  if (loading) {
    return (
      <div style={{ 
        minHeight: '100vh', 
        display: 'flex', 
        justifyContent: 'center', 
        alignItems: 'center',
        background: '#000',
        color: '#fff',
        fontSize: '1.5rem'
      }}>
        Loading...
      </div>
    );
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-content">
          <h1 className="logo">
            ✂️ Raw Chisel
            <span className="logo-emoji">🔨⚒️</span>
          </h1>
          <p className="tagline">Premium Barbershop Experience</p>
          {isAuthenticated && (
            <button className="logout-btn" onClick={handleLogout}>
              Logout
            </button>
          )}
        </div>
      </header>

      <main className="app-main">
        {!isAuthenticated ? (
          <Login onLogin={handleLogin} />
        ) : (
          <>
            <section className="calendar-section">
              <h2 className="section-title">📅 Appointments Calendar</h2>
              <p className="section-subtitle">Click on any appointment to reschedule</p>
              <Calendar isAuthenticated={isAuthenticated} />
            </section>

            <section className="map-section">
              <Map
                latitude={barbershopLocation.latitude}
                longitude={barbershopLocation.longitude}
                address={barbershopLocation.address}
              />
            </section>
          </>
        )}
      </main>

      <Footer address={barbershopLocation.address} phone={barbershopLocation.phone} />
    </div>
  );
}

export default App;
