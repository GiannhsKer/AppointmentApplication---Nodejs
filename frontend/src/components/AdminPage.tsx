import { useCallback, useState } from 'react';
import { apiService } from '../services/api';
import Calendar from './Calendar';
import Login from './Login';
import '../App.css';

const AdminPage: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(() => apiService.isAuthenticated());

  const handleLogout = useCallback(() => {
    apiService.logout();
    setIsAuthenticated(false);
  }, []);

  return (
    <>
      <header className="site-header">
        <div className="container">
          <div className="brand">
            <img src={`${import.meta.env.BASE_URL}favicon-192.png`} alt="" className="logo-on-dark" />
            <span className="brand-name">RawChisel · Admin</span>
          </div>
          {isAuthenticated && (
            <button className="btn btn-outline" onClick={handleLogout}>Αποσύνδεση</button>
          )}
        </div>
      </header>

      <main className="admin-main">
        <div className="container">
          {!isAuthenticated ? (
            <Login onLogin={() => setIsAuthenticated(true)} />
          ) : (
            <>
              <div className="section-head">
                <p className="eyebrow">Διαχείριση</p>
                <h1 className="section-title">Ραντεβού</h1>
                <p className="section-lead">
                  Πάτησε σε ένα ραντεβού για αλλαγή ώρας ή ακύρωση. Πάτησε στην ημερομηνία μιας ημέρας για να την κλείσεις,
                  ή πάτησε μια στήλη και κάνε διπλό κλικ σε άλλη για να κλείσεις όλες τις ημέρες ανάμεσα.
                </p>
              </div>
              <Calendar isAuthenticated={isAuthenticated} onSessionExpired={handleLogout} />
            </>
          )}
        </div>
      </main>
    </>
  );
};

export default AdminPage;
