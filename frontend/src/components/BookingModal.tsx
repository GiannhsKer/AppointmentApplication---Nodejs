import { useEffect, useRef, useState } from 'react';
import { apiService, ApiError, type Slot } from '../services/api';
import './BookingModal.css';

interface BookingModalProps {
  dayLabel: string; // e.g. "Τρίτη 13 Οκτωβρίου"
  slots: Slot[]; // free slots of that day
  trial: boolean; // server in TRIAL mode: no payment step
  onClose: () => void;
  onSlotTaken: () => void; // the chosen slot was booked by someone else meanwhile
  onConfirmed: (date: string) => void; // trial bookings are confirmed immediately
}

const PHONE_PATTERN = /^\+?[0-9 ]{10,15}$/;
const PHONE_ERROR = 'Μη έγκυρος αριθμός τηλεφώνου. Γράψε 10 ψηφία, π.χ. 69xxxxxxxx.';

// Pop-up with the time and the customer's details. Submitting holds the slot and sends the
// customer to Revolut's checkout page (or, in trial mode, confirms the booking directly).
const BookingModal: React.FC<BookingModalProps> = ({ dayLabel, slots, trial, onClose, onSlotTaken, onConfirmed }) => {
  const [slotStart, setSlotStart] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [slotError, setSlotError] = useState('');
  const [nameError, setNameError] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const selectRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    selectRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !submitting && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, submitting]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    const slotOk = slots.some((s) => s.start === slotStart);
    const nameOk = name.trim().length > 0;
    const phoneOk = PHONE_PATTERN.test(phone.trim());
    setSlotError(slotOk ? '' : 'Διάλεξε ώρα.');
    setNameError(nameOk ? '' : 'Συμπλήρωσε το ονοματεπώνυμό σου.');
    setPhoneError(phoneOk ? '' : PHONE_ERROR);
    if (!slotOk || !nameOk || !phoneOk) return;

    setSubmitting(true);
    try {
      const result = await apiService.createBooking(name.trim(), phone.trim(), slotStart);
      if (result.confirmed) {
        onConfirmed(result.date);
      } else {
        window.location.assign(result.checkoutUrl); // Revolut redirects back to /?booking=<id> after paying
      }
    } catch (error) {
      setSubmitting(false);
      if (error instanceof ApiError && error.field === 'phone') {
        setPhoneError(PHONE_ERROR);
      } else if (error instanceof ApiError && error.field === 'name') {
        setNameError(error.message);
      } else if (error instanceof ApiError && error.status === 409) {
        onSlotTaken();
      } else {
        setFormError(error instanceof Error ? error.message : 'Κάτι πήγε στραβά. Δοκίμασε ξανά.');
      }
    }
  };

  return (
    <div className="bm-overlay" onClick={() => !submitting && onClose()}>
      <div
        className="bm-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bm-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bm-header">
          <div>
            <h2 id="bm-title">Κράτηση ραντεβού</h2>
            <p className="bm-when">{dayLabel}</p>
          </div>
          <button className="bm-close" onClick={onClose} disabled={submitting} aria-label="Κλείσιμο">×</button>
        </div>

        <form className="bm-form" onSubmit={handleSubmit} noValidate>
          <div className={`field ${slotError ? 'has-error' : ''}`}>
            <label htmlFor="bm-slot">Ώρα</label>
            <select
              id="bm-slot"
              ref={selectRef}
              className="bm-select"
              value={slotStart}
              onChange={(e) => { setSlotStart(e.target.value); setSlotError(''); }}
              aria-invalid={Boolean(slotError)}
              aria-describedby={slotError ? 'bm-slot-error' : undefined}
            >
              <option value="" disabled>Διάλεξε ώρα</option>
              {slots.map((slot) => (
                <option key={slot.start} value={slot.start}>{slot.time}</option>
              ))}
            </select>
            {slotError && <p className="field-error" id="bm-slot-error">{slotError}</p>}
          </div>

          <div className={`field ${nameError ? 'has-error' : ''}`}>
            <label htmlFor="bm-name">Ονοματεπώνυμο</label>
            <input
              id="bm-name"
              value={name}
              onChange={(e) => { setName(e.target.value); setNameError(''); }}
              autoComplete="name"
              maxLength={80}
              aria-invalid={Boolean(nameError)}
              aria-describedby={nameError ? 'bm-name-error' : undefined}
            />
            {nameError && <p className="field-error" id="bm-name-error">{nameError}</p>}
          </div>

          <div className={`field ${phoneError ? 'has-error' : ''}`}>
            <label htmlFor="bm-phone">Τηλέφωνο</label>
            <input
              id="bm-phone"
              type="tel"
              value={phone}
              onChange={(e) => { setPhone(e.target.value); setPhoneError(''); }}
              onBlur={() => phone.trim() && !PHONE_PATTERN.test(phone.trim()) && setPhoneError(PHONE_ERROR)}
              autoComplete="tel"
              inputMode="tel"
              aria-invalid={Boolean(phoneError)}
              aria-describedby={phoneError ? 'bm-phone-error' : undefined}
            />
            {phoneError && <p className="field-error" id="bm-phone-error">{phoneError}</p>}
          </div>

          {formError && <p className="alert">{formError}</p>}

          <button className="btn bm-submit" type="submit" disabled={submitting}>
            {submitting ? (trial ? 'Καταχώρηση…' : 'Μεταφορά στην πληρωμή…') : 'Κράτηση και πληρωμή'}
          </button>
          <p className="bm-note">
            {trial
              ? 'Δοκιμαστική λειτουργία: η κράτηση ολοκληρώνεται χωρίς πληρωμή.'
              : 'Η πληρωμή γίνεται με ασφάλεια μέσω Revolut. Η κράτηση ολοκληρώνεται μόλις ολοκληρωθεί η πληρωμή.'}
          </p>
        </form>
      </div>
    </div>
  );
};

export default BookingModal;
