import { useState, useEffect } from 'react';
import { Calendar as BigCalendar, momentLocalizer, type Event } from 'react-big-calendar';
import moment from 'moment';
import 'react-big-calendar/lib/css/react-big-calendar.css';
import { apiService, type Appointment } from '../services/api';
import TimeSlotModal from './TimeSlotModal';
import './Calendar.css';

const localizer = momentLocalizer(moment);

interface CalendarProps {
  isAuthenticated: boolean;
}

interface CalendarEvent extends Event {
  resource: Appointment;
}

const Calendar: React.FC<CalendarProps> = ({ isAuthenticated }) => {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (isAuthenticated) {
      loadAppointments();
    }
  }, [isAuthenticated]);

  const loadAppointments = async () => {
    try {
      setLoading(true);
      const data = await apiService.getAppointments();
      setAppointments(data);
    } catch (error) {
      console.error('Failed to load appointments:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectEvent = (event: CalendarEvent) => {
    setSelectedAppointment(event.resource);
    setIsModalOpen(true);
  };

  const handleSlotSelected = async (newDate: Date) => {
    if (!selectedAppointment) return;

    try {
      await apiService.updateAppointment(selectedAppointment._id, newDate.toISOString());
      await loadAppointments();
      setIsModalOpen(false);
      setSelectedAppointment(null);
    } catch (error) {
      console.error('Failed to update appointment:', error);
      alert('Failed to update appointment. Please try again.');
    }
  };

  const events = appointments.map((apt) => ({
    id: apt._id,
    title: apt.name,
    start: new Date(apt.date),
    end: new Date(new Date(apt.date).getTime() + 20 * 60 * 1000), // 20 minutes
    resource: apt,
  }));

  if (!isAuthenticated) {
    return (
      <div className="calendar-placeholder">
        <p>🔒 Please log in to view appointments</p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="calendar-placeholder">
        <p>Loading appointments...</p>
      </div>
    );
  }

  return (
    <>
      <div className="calendar-container">
        <BigCalendar
          localizer={localizer}
          events={events}
          startAccessor="start"
          endAccessor="end"
          style={{ height: 600 }}
          onSelectEvent={handleSelectEvent}
          eventPropGetter={() => ({
            style: {
              backgroundColor: '#dc2626',
              borderColor: '#000',
              borderWidth: '2px',
              color: '#fff',
              fontWeight: 'bold',
            },
          })}
        />
      </div>
      {isModalOpen && selectedAppointment && (
        <TimeSlotModal
          appointment={selectedAppointment}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedAppointment(null);
          }}
          onSlotSelected={handleSlotSelected}
        />
      )}
    </>
  );
};

export default Calendar;

