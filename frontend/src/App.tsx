import PublicPage from './components/PublicPage';
import AdminPage from './components/AdminPage';

// The admin area is only reachable by typing /admin; nothing on the public page links to it.
// BASE_URL is the path the site is served under ('/' or '/rawchisel-booking/').
const isAdminRoute = window.location.pathname.replace(/\/+$/, '') === `${import.meta.env.BASE_URL}admin`;

function App() {
  return isAdminRoute ? <AdminPage /> : <PublicPage />;
}

export default App;
