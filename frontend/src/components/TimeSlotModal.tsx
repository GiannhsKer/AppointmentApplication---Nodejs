import { useState } from 'react';
import type { Appointment } from '../services/api';
import './TimeSlotModal.css';

interface TimeSlotModalProps {
  appointment: Appointment;
  isOpen: boolean;
  onClose: () => void;
  onSlotSelected: (date: Date) => void;
}

const TimeSlotModal: React.FC<TimeSlotModalProps> = ({
  appointment,
  isOpen,
  onClose,
  onSlotSelected,
}) => {
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string>('');

  if (!isOpen) return null;

  // Generate 20-minute time slots for the selected date
  const generateTimeSlots = (): string[] => {
    const slots: string[] = [];
    const startHour = 9; // 9 AM
    const endHour = 18; // 6 PM

    for (let hour = startHour; hour < endHour; hour++) {
      for (let minute = 0; minute < 60; minute += 20) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`;
        slots.push(timeString);
      }
    }
    return slots;
  };

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const date = new Date(e.target.value);
    setSelectedDate(date);
    setSelectedTime('');
  };

  const handleTimeSelect = (time: string) => {
    setSelectedTime(time);
  };

  const handleConfirm = () => {
    if (!selectedDate || !selectedTime) {
      alert('Please select both date and time');
      return;
    }

    const [hours, minutes] = selectedTime.split(':').map(Number);
    const newDate = new Date(selectedDate);
    newDate.setHours(hours, minutes, 0, 0);

    onSlotSelected(newDate);
  };


  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h2>✂️ Reschedule Appointment</h2>
          <button className="close-btn" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <p className="appointment-info">
            <strong>Current:</strong> {appointment.name} - {new Date(appointment.date).toLocaleString()}
          </p>
          
          <div className="form-group">
            <label htmlFor="date-picker">Select Date:</label>
            <input
              id="date-picker"
              type="date"
              min={new Date().toISOString().split('T')[0]}
              onChange={handleDateChange}
              className="date-input"
            />
          </div>

          {selectedDate && (
            <div className="form-group">
              <label>Select 20-minute Time Slot:</label>
              <div className="time-slots-grid">
                {generateTimeSlots().map((slot) => (
                  <button
                    key={slot}
                    className={`time-slot-btn ${selectedTime === slot ? 'selected' : ''}`}
                    onClick={() => handleTimeSelect(slot)}
                  >
                    {slot}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="modal-actions">
            <button className="btn-cancel" onClick={onClose}>
              Cancel
            </button>
            <button className="btn-confirm" onClick={handleConfirm} disabled={!selectedDate || !selectedTime}>
              Confirm Reschedule
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TimeSlotModal;

