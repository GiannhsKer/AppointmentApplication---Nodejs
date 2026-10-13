import { useEffect, useState } from 'react';
import { apiService, ApiError, type DayAvailability } from '../services/api';
import { SHOP } from '../shopInfo';
import BookingModal from './BookingModal';
import './BookingCalendar.css';

const TIME_ZONE = 'Europe/Athens';
const WEEKDAYS = ['Δευ', 'Τρί', 'Τετ', 'Πέμ', 'Παρ', 'Σάβ', 'Κυρ'];

const pad = (n: number) => String(n).padStart(2, '0');
const todayKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(new Date());

const addDaysKey = (key: string, days: number) => {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
};

// Formats a 'YYYY-MM-DD' key without letting the browser's timezone shift the day.
const formatKey = (key: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat('el-GR', { ...options, timeZone: 'UTC' }).format(new Date(`${key}T12:00:00Z`));

const formatInstant = (iso: string) =>
  new Intl.DateTimeFormat('el-GR', {
    timeZone: TIME_ZONE, weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(new Date(iso));

// Customers can book this week and next (Monday-Sunday). The backend enforces it and returns the
// window with every availability response; this local copy only covers the first render.
const localWindow = (today: string) => {
  const [y, m, d] = today.split('-').map(Number);
  const first = addDaysKey(today, -((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7));
  return { first, last: addDaysKey(first, 13) };
};

// The whole month is shown; visitors can page from the current month to the next one.
const MAX_MONTHS_AHEAD = 1;

const monthIndex = (year: number, month: number) => year * 12 + month - 1;

// After paying, Revolut sends the customer back to /?booking=<id>.
type PaymentReturn =
  | { state: 'checking' }
  | { state: 'confirmed'; date?: string }
  | { state: 'pending' }
  | { state: 'failed' };

const readBookingParam = () => new URLSearchParams(window.location.search).get('booking');

const BookingCalendar: React.FC = () => {
  const [today] = useState(todayKey);
  const firstMonth = monthIndex(Number(today.slice(0, 4)), Number(today.slice(5, 7)));
  const [shownMonth, setShownMonth] = useState(firstMonth);
  const [bookingWindow, setBookingWindow] = useState(() => localWindow(today));
  const [days, setDays] = useState<Record<string, DayAvailability>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [trial, setTrial] = useState(false);
  const [selectedDay, setSelectedDay] = useState<string | null>(null); // its pop-up is open
  const [notice, setNotice] = useState('');
  const [returnedBooking] = useState(readBookingParam);
  const [payment, setPayment] = useState<PaymentReturn | null>(() => (returnedBooking ? { state: 'checking' } : null));

  // Bump to refetch (e.g. after a slot turned out to be taken).
  const [reloadKey, setReloadKey] = useState(0);

  const year = Math.floor(shownMonth / 12);
  const month = (shownMonth % 12) + 1;
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthStart = `${year}-${pad(month)}-01`;
  const monthEnd = `${year}-${pad(month)}-${pad(daysInMonth)}`;

  useEffect(() => {
    let active = true;
    apiService.getAvailability(monthStart, monthEnd)
      .then((data) => {
        if (!active) return;
        setDays(Object.fromEntries(data.days.map((d) => [d.date, d])));
        setBookingWindow(data.window);
        setTrial(data.trial);
        setLoadError('');
      })
      .catch(() => {
        if (active) setLoadError('Δεν ήταν δυνατή η φόρτωση της διαθεσιμότητας. Δοκίμασε ξανά ή κάλεσέ μας.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [monthStart, monthEnd, reloadKey]);

  // Returning from Revolut: ask the backend (which checks with Revolut) whether the payment went through.
  // A just-completed payment can take a moment to settle, so retry a few times.
  useEffect(() => {
    if (!returnedBooking) return;
    window.history.replaceState(null, '', window.location.pathname);
    let active = true;
    let attempt = 0;
    const check = async () => {
      try {
        const result = await apiService.getBookingStatus(returnedBooking);
        if (!active) return;
        if (result.status === 'confirmed') setPayment({ state: 'confirmed', date: result.date });
        else if (result.status === 'pending' && ++attempt < 5) window.setTimeout(check, 2000);
        else setPayment({ state: result.status === 'pending' ? 'pending' : 'failed' });
      } catch (error) {
        if (active) setPayment({ state: error instanceof ApiError && error.status === 404 ? 'failed' : 'pending' });
      }
    };
    check();
    return () => { active = false; };
  }, [returnedBooking]);

  const changeMonth = (delta: number) => {
    setShownMonth((m) => m + delta);
    setLoading(true);
    setSelectedDay(null);
  };

  const selectDay = (key: string) => {
    setSelectedDay(key);
    setNotice('');
  };

  const handleSlotTaken = () => {
    setSelectedDay(null);
    setNotice('Η ώρα αυτή μόλις κλείστηκε από κάποιον άλλο. Διάλεξε άλλη ώρα.');
    setReloadKey((k) => k + 1);
  };

  if (payment) {
    const finish = () => { setPayment(null); setReloadKey((k) => k + 1); };
    return (
      <div className="booking-card booking-confirmed" role="status">
        {payment.state === 'checking' && (
          <>
            <p className="eyebrow">Πληρωμή</p>
            <h3>Έλεγχος πληρωμής…</h3>
          </>
        )}
        {payment.state === 'confirmed' && (
          <>
            <p className="eyebrow">Επιβεβαίωση</p>
            <h3>Η κράτηση ολοκληρώθηκε!</h3>
            {payment.date && <p className="confirmed-when">{formatInstant(payment.date)}</p>}
            <p className="booking-hint">
              {trial ? '' : 'Η πληρωμή έγινε δεκτή. '}Αν χρειαστεί να αλλάξεις το ραντεβού, κάλεσέ μας στο {SHOP.phone}.
            </p>
          </>
        )}
        {payment.state === 'pending' && (
          <>
            <p className="eyebrow">Πληρωμή</p>
            <h3>Η πληρωμή δεν έχει ολοκληρωθεί ακόμη</h3>
            <p className="booking-hint">
              Αν πλήρωσες, η κράτηση θα επιβεβαιωθεί σε λίγα λεπτά. Για οποιαδήποτε απορία κάλεσέ μας στο {SHOP.phone}.
            </p>
          </>
        )}
        {payment.state === 'failed' && (
          <>
            <p className="eyebrow">Πληρωμή</p>
            <h3>Η πληρωμή δεν ολοκληρώθηκε</h3>
            <p className="booking-hint">Η κράτηση δεν έγινε. Μπορείς να δοκιμάσεις ξανά.</p>
          </>
        )}
        {payment.state !== 'checking' && (
          <button className="btn btn-outline" onClick={finish}>
            {payment.state === 'failed' ? 'Νέα προσπάθεια' : 'Νέα κράτηση'}
          </button>
        )}
      </div>
    );
  }

  const day = selectedDay ? days[selectedDay] : null;
  const freeSlots = (d: DayAvailability | undefined) => d?.slots.filter((s) => s.available).length ?? 0;
  const availableSlots = day?.slots.filter((s) => s.available) ?? [];
  const dayLabel = (key: string) => formatKey(key, { weekday: 'long', day: 'numeric', month: 'long' });

  // Monday-first grid: leading blanks, then each day of the month.
  const leadingBlanks = (new Date(Date.UTC(year, month - 1, 1)).getUTCDay() + 6) % 7;
  const cells: (string | null)[] = [
    ...Array<null>(leadingBlanks).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${year}-${pad(month)}-${pad(i + 1)}`),
  ];

  return (
    <div className="booking-card">
      <div className="calendar-head">
        <h2 className="calendar-title">Κλείσε ραντεβού</h2>
        <p className="calendar-range">Κρατήσεις για αυτή και την επόμενη εβδομάδα</p>
      </div>

      <div className="month-head">
        <button
          className="month-nav"
          onClick={() => changeMonth(-1)}
          disabled={shownMonth <= firstMonth}
          aria-label="Προηγούμενος μήνας"
        >
          ‹
        </button>
        <h3 className="month-title">{formatKey(monthStart, { month: 'long', year: 'numeric' })}</h3>
        <button
          className="month-nav"
          onClick={() => changeMonth(1)}
          disabled={shownMonth >= firstMonth + MAX_MONTHS_AHEAD}
          aria-label="Επόμενος μήνας"
        >
          ›
        </button>
      </div>

      <div className="weekdays" aria-hidden="true">
        {WEEKDAYS.map((w) => <span key={w}>{w}</span>)}
      </div>

      <div className={`days ${loading ? 'is-loading' : ''}`}>
        {cells.map((key, i) => {
          if (!key) return <span key={`blank-${i}`} />;
          const info = days[key];
          const free = freeSlots(info);
          const outsideWindow = key < bookingWindow.first || key > bookingWindow.last;
          const status =
            key < today ? 'past' :
            info?.closed ? 'closed' :
            outsideWindow ? 'later' :
            free > 0 ? 'open' : 'full';
          const label =
            status === 'open' ? `${free} ελεύθερα` :
            status === 'closed' && info?.reason !== 'Κλειστά' ? info?.reason ?? '' :
            status === 'full' && info ? 'Πλήρες' : '';
          return (
            <button
              key={key}
              className={`day day-${status} ${key === selectedDay ? 'is-selected' : ''} ${key === today ? 'is-today' : ''}`}
              disabled={status !== 'open'}
              onClick={() => selectDay(key)}
              title={info?.reason ?? undefined}
              aria-label={`${dayLabel(key)}${info?.reason ? `, ${info.reason}` : ''}${label && label !== info?.reason ? `, ${label}` : ''}`}
            >
              <span className="day-num">{Number(key.slice(8))}</span>
              {label && <span className="day-label">{label}</span>}
            </button>
          );
        })}
      </div>

      <div className="legend">
        <span><i className="dot dot-open" /> Διαθέσιμη</span>
        <span><i className="dot dot-full" /> Πλήρης</span>
        <span><i className="dot dot-closed" /> Κλειστά / αργία / εκτός κρατήσεων</span>
      </div>

      {loadError && <p className="alert">{loadError}</p>}
      {notice && <p className="alert">{notice}</p>}

      {day && (
        <BookingModal
          dayLabel={dayLabel(day.date)}
          slots={availableSlots}
          trial={trial}
          onClose={() => setSelectedDay(null)}
          onSlotTaken={handleSlotTaken}
          onConfirmed={(date) => {
            setSelectedDay(null);
            setPayment({ state: 'confirmed', date });
          }}
        />
      )}
    </div>
  );
};

export default BookingCalendar;
