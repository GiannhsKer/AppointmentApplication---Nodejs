require('dotenv').config();

const express = require('express');
const cors = require('cors');
const app = express();
const routes = require('./endpoints');
const { connectMongo } = require('./dbConnector');
const { errorHandler, notFound } = require('./errorHandler');
const { trialEnabled, paymentsConfigured, clientOrigin } = require('./payments');
const { scheduleCleanup } = require('./cleanup');

// middleware

app.use(cors({
  // Browsers send only scheme and host, so drop the path (GitHub Pages: /rawchisel-booking).
  origin: new URL(clientOrigin()).origin,
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.static('./public'));
// Keep the raw body too: Revolut webhook signatures are computed over the exact bytes received.
app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf } }));

// routes

app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);

const port = process.env.PORT || 5000;

const start = async () => {
  try {
    await connectMongo();
    scheduleCleanup();
    app.listen(port, () =>
      console.log(`Server is listening on port ${port}...` +
        (!trialEnabled() ? '' : paymentsConfigured()
          ? ' TRIAL mode: payments go to the Revolut sandbox.'
          : ' TRIAL mode: bookings are confirmed without payment.'))
    );
  } catch (error) {
    console.log(error);
  }
};

start();
