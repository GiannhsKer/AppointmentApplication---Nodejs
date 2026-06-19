import './Footer.css';

interface FooterProps {
  address: string;
  phone: string;
}

const Footer: React.FC<FooterProps> = ({ address, phone }) => {
  return (
    <footer className="footer">
      <div className="footer-content">
        <div className="footer-section">
          <h3>✂️ Raw Chisel</h3>
          <p>Premium Barbershop Experience</p>
        </div>
        
        <div className="footer-section">
          <h4>📍 Address</h4>
          <p>{address}</p>
        </div>
        
        <div className="footer-section">
          <h4>📞 Contact</h4>
          <p>
            <a href={`tel:${phone}`} className="footer-link">
              {phone}
            </a>
          </p>
        </div>
        
        <div className="footer-section">
          <h4>🕐 Hours</h4>
          <p>Mon - Sat: 9:00 AM - 6:00 PM</p>
          <p>Sun: Closed</p>
        </div>
      </div>
      
      <div className="footer-bottom">
        <p>&copy; 2024 Raw Chisel Barbershop. All rights reserved.</p>
      </div>
    </footer>
  );
};

export default Footer;


