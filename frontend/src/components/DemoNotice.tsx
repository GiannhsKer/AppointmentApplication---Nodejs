import './DemoNotice.css';

// Always visible in demo builds, so nobody takes a demo booking for a real one.
const DemoNotice: React.FC<{ admin: boolean }> = ({ admin }) => (
  <p className="demo-notice" role="note">
    <strong>Demo:</strong> οι κρατήσεις δεν είναι πραγματικές και τίποτα δεν αποθηκεύεται.
    {admin && ' Σύνδεση με οποιοδήποτε όνομα και κωδικό.'}
  </p>
);

export default DemoNotice;
