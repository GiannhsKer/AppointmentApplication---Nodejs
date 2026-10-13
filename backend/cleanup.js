const Appointment = require('./models/Appointment');

// Appointments are kept for this many months after their date, then deleted automatically.
const KEEP_MONTHS = 2;
const RUN_EVERY_MS = 24 * 60 * 60 * 1000;

const deleteOldAppointments = async () => {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - KEEP_MONTHS);
  try {
    const { deletedCount } = await Appointment.deleteMany({ date: { $lt: cutoff } });
    if (deletedCount) console.log(`Deleted ${deletedCount} appointment(s) older than ${KEEP_MONTHS} months`);
  } catch (error) {
    console.error('Deleting old appointments failed:', error);
  }
};

// Runs once now and then once a day while the server is up.
const scheduleCleanup = () => {
  deleteOldAppointments();
  setInterval(deleteOldAppointments, RUN_EVERY_MS).unref();
};

module.exports = { scheduleCleanup, deleteOldAppointments };
