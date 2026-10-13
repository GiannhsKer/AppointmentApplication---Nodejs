import PublicPage from './components/PublicPage';
import AdminPage from './components/AdminPage';

// The admin area is only reachable by typing /admin; nothing on the public page links to it.
const isAdminRoute = window.location.pathname.replace(/\/+$/, '') === '/admin';

function App() {
  return isAdminRoute ? <AdminPage /> : <PublicPage />;
}

export default App;
