// Stand-in for the backend in demo builds (VITE_DEMO=true): answers the same requests from memory.
// Nothing is sent or saved, and everything resets when the page reloads.
// The rules below are a copy of backend/schedule.js; when opening hours change, change both.
import { ApiError, type Appointment, type AvailabilityResponse, type BlockedDay, type DayAvailability } from './api';

const TIME_ZONE = 'Europe/Athens';
const SLOT_MINUTES = 20;
const SPLIT_DAY = [[10 * 60, 14 * 60 + 30], [17 * 60 + 30, 21 * 60]];
// Keyed by JS weekday (0 = Sunday), in minutes since midnight. Missing day = closed.
const WORKING_HOURS: Record<number, number[][]> = {
  2: SPLIT_DAY, 3: SPLIT_DAY, 4: SPLIT_DAY, 5: SPLIT_DAY, 6: [[10 * 60, 18 * 60]],
};

const pad = (n: number) => String(n).padStart(2, '0');
const utc = (key: string) => new Date(`${key}T00:00:00Z`);
const weekday = (key: string) => utc(key).getUTCDay();
const addDays = (key: string, days: number) =>
  new Date(utc(key).getTime() + days * 86_400_000).toISOString().slice(0, 10);

const athensKey = (instant: Date) => new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(instant);
const athensTime = new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// Athens wall-clock time -> instant. Athens is UTC+2 or UTC+3, so try both.
const athensToDate = (key: string, time: string) => {
  const summer = new Date(`${key}T${time}:00+03:00`);
  return athensTime.format(summer) === time ? summer : new Date(`${key}T${time}:00+02:00`);
};

// Orthodox Easter Sunday (Meeus' Julian algorithm; +13 days to the Gregorian calendar until 2099).
const easter = (year: number) => {
  const d = (19 * (year % 19) + 15) % 30;
  const e = (2 * (year % 4) + 4 * (year % 7) - d + 34) % 7;
  const n = d + e + 114;
  return addDays(`${year}-${pad(Math.floor(n / 31))}-${pad((n % 31) + 1)}`, 13);
};

const holidayName = (key: string): string | undefined => {
  const sunday = easter(Number(key.slice(0, 4)));
  return {
    [addDays(sunday, -48)]: 'Καθαρά Δευτέρα',
    [addDays(sunday, -2)]: 'Μεγάλη Παρασκευή',
    [sunday]: 'Πάσχα',
    [addDays(sunday, 1)]: 'Δευτέρα του Πάσχα',
    [addDays(sunday, 49)]: 'Πεντηκοστή',
    [addDays(sunday, 50)]: 'Αγίου Πνεύματος',
  }[key] ?? {
    '01-01': 'Πρωτοχρονιά',
    '01-06': 'Θεοφάνεια',
    '03-25': 'Ευαγγελισμός, Εθνική Εορτή',
    '05-01': 'Εργατική Πρωτομαγιά',
    '08-15': 'Κοίμηση της Θεοτόκου',
    '10-28': 'Επέτειος του Όχι',
    '12-25': 'Χριστούγεννα',
    '12-26': 'Δεύτερη μέρα των Χριστουγέννων',
  }[key.slice(5)];
};

const bookingWindow = () => {
  const today = athensKey(new Date());
  const first = addDays(today, -((weekday(today) + 6) % 7));
  return { first, last: addDays(first, 13) };
};

const slotTimes = (key: string) =>
  (WORKING_HOURS[weekday(key)] ?? []).flatMap(([open, close]) => {
    const times: string[] = [];
    for (let t = open; t + SLOT_MINUTES <= close; t += SLOT_MINUTES) times.push(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`);
    return times;
  });

let nextId = 1;
const newId = () => `demo-${nextId++}`;

const blocked = new Map<string, BlockedDay>();
const closedReason = (key: string): string | null => {
  const day = blocked.get(key);
  if (day) return day.reason || 'Κλειστά';
  return holidayName(key) ?? (WORKING_HOURS[weekday(key)] ? null : 'Κλειστά');
};

// Made-up appointments in this week and the next, so the calendars are not empty.
const sampleAppointments = (): Appointment[] => {
  const names = ['Γιώργος Π.', 'Νίκος Α.', 'Δημήτρης Κ.', 'Κώστας Μ.', 'Παναγιώτης Σ.', 'Αλέξανδρος Τ.'];
  const { first } = bookingWindow();
  const result: Appointment[] = [];
  for (let i = 0; i < 14; i++) {
    const key = addDays(first, i);
    if (closedReason(key)) continue;
    const times = slotTimes(key);
    for (const index of new Set([1, 4, 5, 9, 14, 18].map((n) => (n + i * 3) % times.length))) {
      result.push({
        _id: newId(),
        name: names[result.length % names.length],
        phone: '6900000000',
        date: athensToDate(key, times[index]).toISOString(),
      });
    }
  }
  return result;
};
let appointments = sampleAppointments();

const isTaken = (time: number) => appointments.some((a) => new Date(a.date).getTime() === time);

const availability = (from: string, to: string, isAdmin: boolean): AvailabilityResponse => {
  const window = bookingWindow();
  const days: DayAvailability[] = [];
  for (let key = from; key <= to; key = addDays(key, 1)) {
    const reason = closedReason(key);
    const bookable = isAdmin || (key >= window.first && key <= window.last);
    const slots = reason ? [] : slotTimes(key).map((time) => {
      const start = athensToDate(key, time);
      return {
        time,
        start: start.toISOString(),
        available: bookable && start.getTime() > Date.now() && !isTaken(start.getTime()),
      };
    });
    days.push({ date: key, closed: Boolean(reason), reason, slots });
  }
  return { slotMinutes: SLOT_MINUTES, window, trial: true, days };
};

const createBooking = ({ name, phone, start }: { name: string; phone: string; start: string }) => {
  const key = athensKey(new Date(start));
  const slot = availability(key, key, false).days[0].slots.find((s) => s.start === start);
  if (!slot?.available) throw new ApiError('Η ώρα αυτή δεν είναι διαθέσιμη για κράτηση', 409);
  const appointment: Appointment = { _id: newId(), name, phone, date: start };
  appointments.push(appointment);
  return { bookingId: appointment._id, confirmed: true, date: start };
};

const handle = (method: string, endpoint: string, body: Record<string, string>, isAdmin: boolean): unknown => {
  const url = new URL(endpoint, 'http://demo');
  const [, resource, rawId = ''] = url.pathname.split('/');
  const id = decodeURIComponent(rawId);

  switch (`${method} /${resource}`) {
    case 'GET /availability':
      return availability(url.searchParams.get('from')!, url.searchParams.get('to')!, isAdmin);
    case 'POST /bookings':
      return createBooking(body as { name: string; phone: string; start: string });
    case 'GET /admin': // any username and password are accepted
      return { username: 'demo' };
    case 'GET /appointments':
      return appointments;
    case 'PATCH /appointments': {
      const appointment = appointments.find((a) => a._id === id);
      if (!appointment) break;
      if (isTaken(new Date(body.date).getTime())) throw new ApiError('Duplicate entry', 400);
      appointment.date = body.date;
      return { message: 'Appointment updated successfully', appointment, statusCode: 200 };
    }
    case 'DELETE /appointments':
      appointments = appointments.filter((a) => a._id !== id);
      return undefined;
    case 'GET /blocked-days':
      return [...blocked.values()];
    case 'POST /blocked-days': {
      const blockedDay: BlockedDay = { _id: newId(), date: body.date, reason: body.reason };
      blocked.set(body.date, blockedDay);
      const appointmentsOnDay = appointments.filter((a) => athensKey(new Date(a.date)) === body.date).length;
      return { blockedDay, appointmentsOnDay };
    }
    case 'DELETE /blocked-days':
      blocked.delete(id);
      return undefined;
  }
  throw new ApiError('Not found', 404);
};

export const demoRequest = async (endpoint: string, options: RequestInit, isAdmin: boolean): Promise<unknown> => {
  await new Promise((resolve) => setTimeout(resolve, 300)); // so loading states are visible
  const body = options.body ? JSON.parse(options.body as string) : {};
  // Copied, as a real response would be, so the UI never shares objects with this store.
  return structuredClone(handle(options.method ?? 'GET', endpoint, body, isAdmin));
};
