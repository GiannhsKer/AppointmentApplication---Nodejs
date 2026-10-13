// Shop details shown on the public page. Opening hours here are display-only;
// the bookable slots come from the backend (backend/schedule.js).
export const SHOP = {
  name: 'RawChisel Barbershop',
  address: 'Κοντάρη 1, Κοζάνη 501 00',
  phone: '2461 050151',
  phoneHref: 'tel:+302461050151',
  // What the Google Maps embed searches for.
  mapQuery: 'RawChisel Barbershop, Κοντάρη 1, Κοζάνη 501 00',
  hours: [
    { days: 'Τρίτη – Παρασκευή', time: ['10:00 – 14:30', '17:30 – 21:00'] },
    { days: 'Σάββατο', time: ['10:00 – 18:00'] },
    { days: 'Κυριακή – Δευτέρα', time: ['Κλειστά'] },
  ],
};
