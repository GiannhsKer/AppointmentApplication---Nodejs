import { useEffect, useState } from 'react';
import { apiService, type Appointment, type DayAvailability, type Slot } from '../services/api';
import './TimeSlotModal.css';

interface TimeSlotModalProps {
  appointment: Appointment;
  isOpen: boolean;
  onClose: () => void;
  onSlotSelected: (date: Date) => void;
  onCancelAppointment: () => void;
}

// 'YYYY-MM-DD' of a moment in Athens time.
const athensKey = (date: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens' }).format(date);
const todayKey = () => athensKey(new Date());

const TimeSlotModal: React.FC<TimeSlotModalProps> = ({
  appointment,
  isOpen,
  onClose,
  onSlotSelected,
  onCancelAppointment,
}) => {
  // Starts on the appointment's current day, with that day's free slots loaded.
  const [dateKey, setDateKey] = useState(() => athensKey(new Date(appointment.date)));
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  // Availability of the last loaded date; it only counts while that date is still the picked one.
  const [loaded, setLoaded] = useState<{ key: string; day: DayAvailability | null; error: string } | null>(null);
  const current = loaded?.key === dateKey ? loaded : null;
  const day = current?.day ?? null;
  const error = current?.error ?? '';
  const loadingDay = Boolean(dateKey) && !current;

  // Slots come from the backend, so opening hours and holidays match the public booking page.
  useEffect(() => {
    if (!isOpen || !dateKey) return;
    let active = true;
    apiService.getAvailability(dateKey, dateKey)
      .then((data) => { if (active) setLoaded({ key: dateKey, day: data.days[0] ?? null, error: '' }); })
      .catch((err) => {
        if (active) setLoaded({ key: dateKey, day: null, error: err instanceof Error ? err.message : 'Αποτυχία φόρτωσης διαθεσιμότητας' });
      });
    return () => { active = false; };
  }, [isOpen, dateKey]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    if (selectedSlot) onSlotSelected(new Date(selectedSlot.start));
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content light" role="dialog" aria-modal="true" aria-labelledby="reschedule-title" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2 id="reschedule-title">Αλλαγή ραντεβού</h2>
          <button className="close-btn" onClick={onClose} aria-label="Κλείσιμο">×</button>
        </div>
        <div className="modal-body">
          <div className="appointment-info">
            <strong>{appointment.name}</strong>
            {appointment.phone && (
              <> · <a href={`tel:${appointment.phone.replace(/\s/g, '')}`}>{appointment.phone}</a></>
            )}
            <div className="appointment-when">
              {new Date(appointment.date).toLocaleString('el-GR', {
                weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
              })}
            </div>
          </div>

          <div className="field">
            <label htmlFor="date-picker">Νέα ημερομηνία</label>
            <input id="date-picker" type="date" min={todayKey()} value={dateKey} onChange={(e) => { setDateKey(e.target.value); setSelectedSlot(null); }} />
          </div>

          {loadingDay && <p className="modal-note">Φόρτωση…</p>}
          {error && <p className="alert">{error}</p>}
          {day?.closed && <p className="modal-note">Κλειστά: {day.reason}</p>}
          {day && !day.closed && (
            <div className="modal-slots">
              <p className="modal-label">Ελεύθερες ώρες</p>
              {day.slots.some((s) => s.available) ? (
                <div className="time-slots-grid">
                  {day.slots.filter((s) => s.available).map((slot) => (
                    <button
                      key={slot.start}
                      className={`time-slot-btn ${selectedSlot?.start === slot.start ? 'selected' : ''}`}
                      onClick={() => setSelectedSlot(slot)}
                    >
                      {slot.time}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="modal-note">Δεν υπάρχουν ελεύθερες ώρες.</p>
              )}
            </div>
          )}

          <div className="modal-actions">
            <button className="btn-danger" onClick={onCancelAppointment}>
              Ακύρωση ραντεβού
            </button>
            <div className="modal-actions-right">
              <button className="btn btn-outline" onClick={onClose}>
                Κλείσιμο
              </button>
              <button className="btn" onClick={handleConfirm} disabled={!selectedSlot}>
                Αποθήκευση
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TimeSlotModal;
