const mongoose = require('mongoose');

// MongoDB connection for appointments. The address comes only from MONGO_URI in backend/.env.
const connectMongo = async () => {
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is not set: add the MongoDB connection string to backend/.env');
  }
  try {
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB connection error:', err.stack);
    throw err;
  }
}

module.exports = { connectMongo }
