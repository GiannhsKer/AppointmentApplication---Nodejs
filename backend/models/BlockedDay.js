const mongoose = require('mongoose');

// A day the admin closed manually (vacation, sick day, ...). No bookings are accepted on it.
const blockedDaySchema = new mongoose.Schema({
  // Athens calendar date, 'YYYY-MM-DD'
  date: {
    type: String,
    required: true,
    unique: true,
    match: /^\d{4}-\d{2}-\d{2}$/
  },
  reason: {
    type: String,
    trim: true,
    maxlength: 80
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('BlockedDay', blockedDaySchema);
