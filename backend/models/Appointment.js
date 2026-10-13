const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true,
    maxlength: 80
  },
  phone: {
    type: String,
    trim: true,
    maxlength: 20
  },
  date: {
    type: Date,
    required: true,
    // One appointment per slot; also guards against two simultaneous bookings.
    unique: true
  },
  // Public bookings start as `pending` (slot held while the customer pays on Revolut) and become
  // `confirmed` once the payment completes. Admin-created and older appointments are `confirmed`.
  status: {
    type: String,
    enum: ['pending', 'confirmed'],
    default: 'confirmed'
  },
  // Until when a pending booking holds its slot. Expired holds count as free and are deleted
  // when someone else books the slot.
  holdExpiresAt: Date,
  revolutOrderId: {
    type: String,
    index: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Appointment', appointmentSchema);
