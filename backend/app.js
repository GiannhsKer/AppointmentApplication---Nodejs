require('dotenv').config();

const express = require('express');
const cors = require('cors');
const app = express();
const routes = require('./endpoints');
const { connectMongo } = require('./dbConnector');
const { errorHandler, notFound } = require('./errorHandler');

// middleware

app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));
app.use(express.static('./public'));
app.use(express.json());

// routes

app.use('/api/v1', routes);

app.use(notFound);
app.use(errorHandler);

const port = process.env.PORT || 5000;

const start = async () => {
  try {
    await connectMongo();
    app.listen(port, () =>
      console.log(`Server is listening on port ${port}...`)
    );
  } catch (error) {
    console.log(error);
  }
};

start();
