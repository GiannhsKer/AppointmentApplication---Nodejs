// Tightly cropped emblem, so its left edge lines up with the calendar card.
import logo from '../assets/rawchisel-emblem.jpg';
import BookingCalendar from './BookingCalendar';
import Gallery from './Gallery';
import Footer from './Footer';
import '../App.css';

const PublicPage: React.FC = () => {
  return (
    <>
      <header className="site-header">
        <div className="container">
          <div className="brand" aria-label="RawChisel Barbershop">
            <img src={`${import.meta.env.BASE_URL}favicon-192.png`} alt="" className="logo-on-dark" />
            <span className="brand-name">RawChisel</span>
          </div>
        </div>
      </header>

      <main id="top">
        <div className="top-brand">
          <div className="container">
            <img className="top-brand-logo logo-on-dark" src={logo} alt="RawChisel Barbershop logo" />
            <h1 className="top-brand-text">
              <span>Barbershop</span>
              <span className="top-brand-city">Κοζάνη</span>
            </h1>
          </div>
        </div>

        <section id="booking" className="section section-booking">
          <div className="container">
            <BookingCalendar />
          </div>
        </section>

        <section id="gallery" className="section">
          <div className="container">
            <div className="section-head">
              <p className="eyebrow">Ο χώρος μας</p>
              <h2 className="section-title">Γκαλερί</h2>
            </div>
            <Gallery />
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
};

export default PublicPage;
