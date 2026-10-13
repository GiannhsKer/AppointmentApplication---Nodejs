import { useState } from 'react';
import { apiService, ApiError } from '../services/api';
import './TimeSlotModal.css';

interface CloseDaysModalProps {
  from: string; // 'YYYY-MM-DD'
  to: string;   // 'YYYY-MM-DD', same as `from` for a single day
  blocked: Record<string, string>; // already closed days → reason
  onClose: () => void;
  onChanged: () => void; // refetch the calendar
  onSessionExpired: () => void;
}

const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens' }).format(new Date());

const addDays = (key: string, n: number) => {
  const d = new Date(`${key}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

// Every 'YYYY-MM-DD' from `a` to `b`, in either order.
const daysBetween = (a: string, b: string) => {
  const [first, last] = a <= b ? [a, b] : [b, a];
  const days: string[] = [];
  for (let d = first; d <= last && days.length < 366; d = addDays(d, 1)) days.push(d);
  return days;
};

const formatKey = (key: string) =>
  new Intl.DateTimeFormat('el-GR', { weekday: 'short', day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(new Date(`${key}T12:00:00Z`));

// Admin dialog to close one day or a range of days (vacation, sick day, ...), or reopen closed ones.
const CloseDaysModal: React.FC<CloseDaysModalProps> = ({ from, to, blocked, onClose, onChanged, onSessionExpired }) => {
  const [start, setStart] = useState(from <= to ? from : to);
  const [end, setEnd] = useState(from <= to ? to : from);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');

  const today = todayKey();
  const days = start && end ? daysBetween(start, end) : [];
  const closable = days.filter((d) => d >= today);
  const alreadyClosed = days.filter((d) => d in blocked);
  const single = days.length === 1;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (err) {
      if (err instanceof ApiError && (err.status === 401 || err.status === 403)) onSessionExpired();
      else setError(err instanceof Error ? err.message : 'Κάτι πήγε στραβά');
    } finally {
      setBusy(false);
    }
  };

  const handleClose = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      let appointments = 0;
      for (const day of closable) {
        const { appointmentsOnDay } = await apiService.blockDay(day, reason.trim());
        appointments += appointmentsOnDay;
      }
      onChanged();
      if (appointments > 0) {
        setWarning(`Οι ημέρες έκλεισαν. Προσοχή: υπάρχουν ήδη ${appointments} ραντεβού σε αυτές, ενημέρωσε τους πελάτες.`);
      } else {
        onClose();
      }
    });
  };

  const handleReopen = () =>
    run(async () => {
      for (const day of alreadyClosed) await apiService.unblockDay(day);
      onChanged();
      onClose();
    });

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content light" role="dialog" aria-modal="true" aria-labelledby="close-days-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="close-days-title">{single ? 'Κλείσιμο ημέρας' : 'Κλείσιμο ημερών'}</h2>
          <button className="close-btn" onClick={onClose} aria-label="Κλείσιμο">×</button>
        </div>

        {warning ? (
          <div className="modal-body">
            <p className="alert">{warning}</p>
            <div className="modal-actions">
              <span />
              <button className="btn" onClick={onClose}>OK</button>
            </div>
          </div>
        ) : (
          <form className="modal-body" onSubmit={handleClose}>
            <div className="close-days-dates">
              <div className="field">
                <label htmlFor="close-from">Από</label>
                <input id="close-from" type="date" value={start} onChange={(e) => setStart(e.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="close-to">Έως</label>
                <input id="close-to" type="date" value={end} min={start} onChange={(e) => setEnd(e.target.value)} required />
              </div>
            </div>

            <div className="field">
              <label htmlFor="close-reason">Αιτία (προαιρετικά)</label>
              <input id="close-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={80} placeholder="π.χ. Άδεια" />
            </div>

            {alreadyClosed.length > 0 && (
              <p className="modal-note">
                Ήδη κλειστές: {alreadyClosed.map((d) => `${formatKey(d)}${blocked[d] ? ` (${blocked[d]})` : ''}`).join(', ')}
              </p>
            )}
            {days.length > 0 && closable.length === 0 && (
              <p className="modal-note">Δεν μπορείς να κλείσεις ημέρες που έχουν περάσει.</p>
            )}
            {error && <p className="alert">{error}</p>}

            <div className="modal-actions">
              {alreadyClosed.length > 0 ? (
                <button type="button" className="btn-danger" onClick={handleReopen} disabled={busy}>
                  {alreadyClosed.length === 1 ? 'Άνοιγμα ημέρας' : `Άνοιγμα ${alreadyClosed.length} ημερών`}
                </button>
              ) : <span />}
              <div className="modal-actions-right">
                <button type="button" className="btn btn-outline" onClick={onClose}>Άκυρο</button>
                <button type="submit" className="btn" disabled={busy || closable.length === 0}>
                  {single ? 'Κλείσιμο ημέρας' : `Κλείσιμο ${closable.length} ημερών`}
                </button>
              </div>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default CloseDaysModal;
