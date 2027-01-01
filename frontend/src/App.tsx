import PublicPage from './components/PublicPage';
import AdminPage from './components/AdminPage';
import DemoNotice from './components/DemoNotice';
import { IS_DEMO } from './services/api';

// The admin area is only reachable by typing /admin; nothing on the public page links to it.
// BASE_URL is the path the site is served under ('/' or '/rawchisel-booking/').
const isAdminRoute = window.location.pathname.replace(/\/+$/, '') === `${import.meta.env.BASE_URL}admin`;

function App() {
  return (
    <>
      {isAdminRoute ? <AdminPage /> : <PublicPage />}
      {IS_DEMO && <DemoNotice admin={isAdminRoute} />}
    </>
  );
}

export default App;
