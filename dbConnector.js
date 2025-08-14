const { Pool } = require('pg')

// PostgreSQL pool
const pgPool = new Pool({
  host: process.env.PG_HOST,
  port: process.env.PG_PORT,
  user: process.env.PG_USER,
  password: process.env.PG_PASSWORD,
  database: process.env.PG_DATABASE
});

const connectPg = async () => {
  await pgPool.connect()
  .then(client => {
    console.log('Connected to PostgreSQL');
    client.release(); // release connection back to the pool
  })
  .catch(err => console.error('Connection error', err.stack));
}

module.exports = { connectPg, pgPool }
