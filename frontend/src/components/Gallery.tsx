import { useEffect, useState } from 'react';
import interior1 from '../assets/raw-chisel-interior-1.jpg';
import interior2 from '../assets/raw-chisel-interior-2.jpg';
import './Gallery.css';

// Add more photos here; the slideshow adapts to any number.
const PHOTOS = [
  { src: interior2, alt: 'Η καρέκλα κουρέματος δίπλα στη βιτρίνα' },
  { src: interior1, alt: 'Ο χώρος υποδοχής του RawChisel' },
];

const AUTOPLAY_MS = 5000;

const Gallery: React.FC = () => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const go = (next: number) => setIndex((next + PHOTOS.length) % PHOTOS.length);

  useEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (paused || reducedMotion || PHOTOS.length < 2) return;
    const timer = window.setTimeout(() => setIndex((i) => (i + 1) % PHOTOS.length), AUTOPLAY_MS);
    return () => window.clearTimeout(timer);
  }, [index, paused]);

  return (
    <div
      className="gallery"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="gallery-frame">
        {PHOTOS.map((photo, i) => (
          <div key={photo.src} className={`gallery-slide ${i === index ? 'is-active' : ''}`} aria-hidden={i !== index}>
            {/* Blurred copy fills the frame so portrait photos don't float in black bars. */}
            <img src={photo.src} alt="" className="gallery-backdrop" loading={i === 0 ? 'eager' : 'lazy'} />
            <img src={photo.src} alt={photo.alt} className="gallery-photo" loading={i === 0 ? 'eager' : 'lazy'} />
          </div>
        ))}

        <button className="gallery-arrow prev" onClick={() => go(index - 1)} aria-label="Προηγούμενη φωτογραφία">
          ‹
        </button>
        <button className="gallery-arrow next" onClick={() => go(index + 1)} aria-label="Επόμενη φωτογραφία">
          ›
        </button>
      </div>

      <div className="gallery-dots">
        {PHOTOS.map((photo, i) => (
          <button
            key={photo.src}
            className={`gallery-dot ${i === index ? 'is-active' : ''}`}
            onClick={() => go(i)}
            aria-label={`Φωτογραφία ${i + 1} από ${PHOTOS.length}`}
            aria-current={i === index}
          />
        ))}
      </div>
    </div>
  );
};

export default Gallery;
