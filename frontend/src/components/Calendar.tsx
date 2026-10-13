import { useState, useEffect, useCallback, useRef } from 'react';
import { Calendar as BigCalendar, momentLocalizer, type Event, type SlotInfo } from 'react-big-calendar';
// Both from moment's ESM build so the Greek locale registers on the same instance we use
// (with `moment` + `moment/locale/el`, Vite ends up with two copies and the locale is lost).
import moment from 'moment/dist/moment';
import 'moment/dist/locale/el';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { apiService, ApiError, type Appointment } from '../services/api';
import TimeSlotModal from './TimeSlotModal';
import CloseDaysModal from './CloseDaysModal';
import './Calendar.css';

moment.locale('el');
const localizer = momentLocalizer(moment);

const MESSAGES = {
  today: 'Σήμερα',
  previous: '‹',
  next: '›',
  date: 'Ημερομηνία',
  time: 'Ώρα',
  event: 'Ραντεβού',
  noEventsInRange: 'Δεν υπάρχουν ραντεβού σε αυτό το διάστημα.',
  showMore: (count: number) => `+${count} ακόμη`,
};

// 24-hour times, as on the public page.
const timeRange = ({ start, end }: { start: Date; end: Date }) =>
  `${moment(start).format('HH:mm')} – ${moment(end).format('HH:mm')}`;
const FORMATS = {
  timeGutterFormat: 'HH:mm',
  eventTimeRangeFormat: timeRange,
  agendaTimeRangeFormat: timeRange,
  selectRangeFormat: timeRange,
};

// Visible hours: opening (10:00) to closing (21:00), so each hour block starts on the hour.
const DAY_MIN = new Date(1970, 0, 1, 10, 0);
const DAY_MAX = new Date(1970, 0, 1, 21, 0);

// Week view only: the arrows move one week, "Σήμερα" jumps back to the current week.
const VIEWS = ['week' as const];

const dateKey = (date: Date) => moment(date).format('YYYY-MM-DD');

interface CalendarProps {
  isAuthenticated: boolean;
  onSessionExpired: () => void;
}

interface DayRange {
  from: string; // 'YYYY-MM-DD'
  to: string;
}

interface CalendarEvent extends Event {
  resource: Appointment;
}

const Calendar: React.FC<CalendarProps> = ({ isAuthenticated, onSessionExpired }) => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [blocked, setBlocked] = useState<Record<string, string>>({}); // closed day → reason
  const [date, setDate] = useState(() => new Date()); // any day of the week shown
  // Highlighted columns, and the range the "close days" dialog is open for.
  const [selection, setSelection] = useState<DayRange | null>(null);
  const [closeDialog, setCloseDialog] = useState<DayRange | null>(null);
  // Days clicked in the grid; a double click selects from the previously clicked day to this one.
  const clicks = useRef<string[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [loading, setLoading] = useState(true);

  // Rejected credentials (401): drop back to the login form.
  const handleError = useCallback((error: unknown, fallback: string) => {
    if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
      onSessionExpired();
      return;
    }
    console.error(fallback, error);
    alert(error instanceof Error ? `${fallback}: ${error.message}` : fallback);
  }, [onSessionExpired]);

  // Bump to refetch after a change.
  const [reloadKey, setReloadKey] = useState(0);
  const reload = () => setReloadKey((k) => k + 1);

  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    Promise.all([apiService.getAppointments(), apiService.getBlockedDays()])
      .then(([data, days]) => {
        if (!active) return;
        setAppointments(data);
        setBlocked(Object.fromEntries(days.map((d) => [d.date, d.reason ?? ''])));
      })
      .catch((error) => { if (active) handleError(error, 'Αποτυχία φόρτωσης ραντεβού'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [isAuthenticated, reloadKey, handleError]);

  const closeModal = () => setSelectedAppointment(null);

  const handleSlotSelected = async (newDate: Date) => {
    if (!selectedAppointment) return;

    try {
      await apiService.updateAppointment(selectedAppointment._id, newDate.toISOString());
      closeModal();
      reload();
    } catch (error) {
      handleError(error, 'Αποτυχία αλλαγής ραντεβού');
    }
  };

  const handleCancelAppointment = async () => {
    if (!selectedAppointment) return;
    if (!window.confirm(`Ακύρωση του ραντεβού του/της ${selectedAppointment.name};`)) return;

    try {
      await apiService.deleteAppointment(selectedAppointment._id);
      closeModal();
      reload();
    } catch (error) {
      handleError(error, 'Αποτυχία ακύρωσης ραντεβού');
    }
  };

  // Click a column once to mark it; double-click another to select every day in between.
  const handleSelectSlot = ({ start, action }: SlotInfo) => {
    const key = dateKey(start);
    if (action === 'click') {
      clicks.current = [...clicks.current, key].slice(-2);
      setSelection({ from: key, to: key });
    } else if (action === 'doubleClick') {
      // The double click's first click was already recorded, so the anchor is the one before it.
      const anchor = clicks.current.length >= 2 ? clicks.current[0] : key;
      const range = anchor <= key ? { from: anchor, to: key } : { from: key, to: anchor };
      clicks.current = [];
      setSelection(range);
      setCloseDialog(range);
    }
  };

  // Clicking a day's header opens the dialog for that day.
  const handleHeaderClick = (date: Date) => {
    const key = dateKey(date);
    clicks.current = [];
    setSelection({ from: key, to: key });
    setCloseDialog({ from: key, to: key });
  };

  const closeCloseDialog = () => {
    setCloseDialog(null);
    setSelection(null);
  };

  const dayClassName = (date: Date) => {
    const key = dateKey(date);
    return [
      key in blocked && 'rbc-blocked-day',
      selection && key >= selection.from && key <= selection.to && 'rbc-selected-day',
    ].filter(Boolean).join(' ');
  };

  // Day header: the date, plus "Κλειστά" on closed days. The whole header is a button (drill-down).
  const DayHeader = ({ date, label }: { date: Date; label: string }) => (
    <span className="day-header" title="Κλείσιμο ημέρας">
      {label}
      {dateKey(date) in blocked && <span className="day-header-closed">{blocked[dateKey(date)] || 'Κλειστά'}</span>}
    </span>
  );

  const events: CalendarEvent[] = appointments.map((apt) => ({
    title: apt.name, // shown under the time; the phone is in the tooltip and the appointment dialog
    start: new Date(apt.date),
    end: new Date(new Date(apt.date).getTime() + 20 * 60 * 1000), // 20 minutes
    resource: apt,
  }));

  if (loading && appointments.length === 0) {
    return (
      <div className="calendar-placeholder light">
        <p>Φόρτωση ραντεβού…</p>
      </div>
    );
  }

  return (
    <>
      <div className="calendar-container light">
        <BigCalendar
          localizer={localizer}
          culture="el"
          messages={MESSAGES}
          formats={FORMATS}
          events={events}
          startAccessor="start"
          endAccessor="end"
          views={VIEWS}
          view="week"
          onView={() => {}}
          date={date}
          onNavigate={setDate}
          selectable
          onSelectSlot={handleSelectSlot}
          onDrillDown={handleHeaderClick}
          components={{ week: { header: DayHeader } }}
          min={DAY_MIN}
          max={DAY_MAX}
          step={20}
          dayLayoutAlgorithm="no-overlap"
          timeslots={3}
          style={{ height: 760 }}
          tooltipAccessor={(event: CalendarEvent) =>
            event.resource.phone ? `${event.resource.name} · ${event.resource.phone}` : event.resource.name}
          onSelectEvent={(event: CalendarEvent) => setSelectedAppointment(event.resource)}
          dayPropGetter={(date: Date) => ({ className: dayClassName(date) })}
        />
      </div>
      {closeDialog && (
        <CloseDaysModal
          from={closeDialog.from}
          to={closeDialog.to}
          blocked={blocked}
          onClose={closeCloseDialog}
          onChanged={reload}
          onSessionExpired={onSessionExpired}
        />
      )}
      {selectedAppointment && (
        <TimeSlotModal
          appointment={selectedAppointment}
          isOpen
          onClose={closeModal}
          onSlotSelected={handleSlotSelected}
          onCancelAppointment={handleCancelAppointment}
        />
      )}
    </>
  );
};

export default Calendar;
