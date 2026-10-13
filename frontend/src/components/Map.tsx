import './Map.css';

interface MapProps {
  query: string; // what Google Maps searches for, e.g. the shop's address
}

// Google Maps embed (no API key needed for the basic search embed).
const Map: React.FC<MapProps> = ({ query }) => {
  const src = `https://maps.google.com/maps?q=${encodeURIComponent(query)}&z=17&hl=el&output=embed`;

  return (
    <div className="map-container">
      <iframe
        className="map"
        src={src}
        title="Χάρτης: RawChisel Barbershop"
        loading="lazy"
        referrerPolicy="no-referrer-when-downgrade"
        allowFullScreen
      />
    </div>
  );
};

export default Map;
