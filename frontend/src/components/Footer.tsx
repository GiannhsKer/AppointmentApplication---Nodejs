import { SHOP } from '../shopInfo';
import Map from './Map';
import './Footer.css';

const Footer: React.FC = () => {
  const year = new Date().getFullYear();

  return (
    <footer className="footer" id="location">
      <div className="container footer-content">
        <div className="footer-info">
          <div className="footer-brand">
            <img src={`${import.meta.env.BASE_URL}favicon-192.png`} alt="" className="footer-logo logo-on-dark" />
            <div>
              <p className="footer-name">RawChisel Barbershop</p>
              <p className="footer-muted">Κοζάνη</p>
            </div>
          </div>

          <div className="footer-columns">
            <div>
              <h4>Επικοινωνία</h4>
              <p>{SHOP.address}</p>
              <p><a href={SHOP.phoneHref}>{SHOP.phone}</a></p>
            </div>

            <div>
              <h4>Ωράριο</h4>
              {/* Two columns: all time ranges start on the same line; "Κλειστά" is centred under them. */}
              <div className="footer-hours">
                {SHOP.hours.map((h) => (
                  <div className="footer-hours-row" key={h.days}>
                    <span className="footer-muted">{h.days}</span>
                    <span className={h.time[0] === 'Κλειστά' ? 'footer-closed' : ''}>
                      {h.time.map((t) => <span key={t} className="footer-range">{t}</span>)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <Map query={SHOP.mapQuery} />
      </div>

      <div className="container footer-bottom">
        <p>© {year} RawChisel Barbershop. Με επιφύλαξη παντός δικαιώματος.</p>
      </div>
    </footer>
  );
};

export default Footer;
