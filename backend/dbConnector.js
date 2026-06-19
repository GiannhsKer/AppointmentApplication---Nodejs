const mongoose = require('mongoose');

// MongoDB connection for appointments
const connectMongo = async () => {
  try {
    const mongoUri = process.env.MONGO_URI || `mongodb://${process.env.MONGO_HOST || 'localhost'}:${process.env.MONGO_PORT || '27017'}/${process.env.MONGO_DATABASE || 'appointments'}`;
    await mongoose.connect(mongoUri);
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB connection error:', err.stack);
    throw err;
  }
}

module.exports = { connectMongo }
