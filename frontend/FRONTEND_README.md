# Raw Chisel Frontend

React + TypeScript frontend for the Raw Chisel Barbershop appointment system.

## Features

- ✂️ **Raw Chisel Theme**: Black, white, red, and blue color scheme with barbershop aesthetics
- 📅 **Interactive Calendar**: View all appointments in a calendar view
- ⏰ **20-Minute Time Slots**: Click any appointment to reschedule with 20-minute slot selection
- 🗺️ **Location Map**: Interactive map showing barbershop location
- 📞 **Contact Footer**: Address and phone number at the bottom
- 🔐 **Authentication**: Login/Register system to access appointments

## Running the Frontend

```bash
cd frontend
npm install  # If not already done
npm run dev
```

The frontend will run on `http://localhost:5173` (or another port if 5173 is taken).

## Backend Connection

The frontend is configured to connect to the backend at `http://localhost:5000/api/v1`.

Make sure your backend is running before using the frontend:

```bash
# In the root directory
npm start
```

## Customization

### Barbershop Location

Edit `src/App.tsx` to change the barbershop location:

```typescript
const barbershopLocation = {
  latitude: 40.7128,  // Your latitude
  longitude: -74.0060, // Your longitude
  address: 'Your Address Here',
  phone: '(555) 123-4567',
};
```

## Tech Stack

- **React 19** with TypeScript
- **Vite** for build tooling
- **react-big-calendar** for calendar component
- **react-leaflet** for map integration
- **Moment.js** for date handling


