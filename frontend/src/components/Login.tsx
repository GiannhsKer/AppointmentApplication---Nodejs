import { useState } from 'react';
import { apiService, ApiError } from '../services/api';
import './Login.css';

interface LoginProps {
  onLogin: () => void;
}

// Admin sign-in. The single admin account is ADMIN_USERNAME / ADMIN_PASSWORD in backend/.env.
const Login: React.FC<LoginProps> = ({ onLogin }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      await apiService.login(username, password);
      onLogin();
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 401 ? 'Λάθος όνομα χρήστη ή κωδικός.' :
        err instanceof ApiError && err.status === 429 ? 'Πολλές αποτυχημένες προσπάθειες. Δοκίμασε ξανά σε 15 λεπτά.' :
        err instanceof ApiError && err.status === 503 ? 'Η σύνδεση διαχειριστή δεν έχει ρυθμιστεί στον server.' :
        'Αποτυχία σύνδεσης. Δοκίμασε ξανά.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-box light">
        <div className="login-header">
          <p className="eyebrow">Μόνο για διαχειριστές</p>
          <h1>Σύνδεση</h1>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="field">
            <label htmlFor="username">Όνομα χρήστη</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              autoComplete="username"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Κωδικός</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
          </div>

          {error && <div className="alert">{error}</div>}

          <button type="submit" className="btn" disabled={loading}>
            {loading ? 'Σύνδεση…' : 'Σύνδεση'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default Login;
