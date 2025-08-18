require('dotenv').config();
const express = require('express')
const bcrypt = require('bcrypt')
const router = express.Router()
const { pgPool } = require('./dbConnector')
const { jwtSign, authorizeToken } = require('./authentication')

const getAllAppointments = async (req, res, next) => {
  try {
    const appointments = await pgPool.query('SELECT * FROM appointments')
    res.status(200).json(appointments.rows)
  } catch (error) {
    next(error)
  }
}

const postAppointment = async (req, res, next) => {
  try {
    const { name, date } = req.body

    const queryText = 'INSERT INTO appointments(name, date) VALUES($1, $2) RETURNING *'
    const values = [name, date]

    const appointments = await pgPool.query(queryText, values)
    res.status(201).json(appointments.rows[0])
  } catch (error) {
    next(error)
  }
}

const getAppointment = async (req, res, next) => {
  try {
    const appointment = await pgPool.query('SELECT * FROM appointments WHERE id = $1', [req.params.id])

    if (appointment.rows.length === 0) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.status(200).json(appointment.rows[0]);
  } catch (error) {
    next(error)
  }
}

const deleteAppointment = async (req, res, next) => {
  try {
    const appointment = await pgPool.query('DELETE FROM appointments WHERE id = $1 RETURNING *', [req.params.id])

    if (appointment.rowCount === 0) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.status(204)
  } catch (error) {
    next(error)
  }
}

const updateAppointment = async (req, res, next) => {
  try {
    const values = [req.body.date, req.params.id]

    if (values[0] == undefined) {
      return res.status(400).json({ message: 'No fields provided to update' })
    }

    const queryText = `UPDATE appointments SET date = $1 WHERE id = $2 RETURNING *`

    const appointment = await pgPool.query(queryText, values)

    if (appointment.rowCount === 0) {
      return res.status(404).json({ message: 'Appointment not found' })
    }

    res.status(200).json({ message: 'Appointment updated successfully', appointment: appointment.rows[0], statusCode: 200 })

  } catch (error) {
    next(error)
  }
}

const registerUser = async (req, res, next) => {
  try {
    const username = req.body.username;
    const hashedPassword = await bcrypt.hash(req.body.password, 10)
    const credentials = [username, hashedPassword]

    if (credentials.length < 2) {
      return res.status(400).json({ message: 'No credentials provided' });
    }

    const queryText = `INSERT INTO users(username, password) VALUES($1, $2)`;
    const registerSuccessful = await pgPool.query(queryText, credentials);
    if (registerSuccessful) {
      return res.status(201).json({ message: `User registered successfully : ${username}`, statusCode: 201 });
    }

    return res.status(401).json({ message: `Error registering user : ${username}`, statusCode: 401 });
  } catch (error) {
    next(error)
  }
}

const loginUser = async (req, res, next) => {
  try {

    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'No credentials provided' });
    }

    const { rows } = await pgPool.query('SELECT password FROM users WHERE username = $1', [username]);

    const { password: hashedPassword } = rows[0];

    if (!hashedPassword) {
      return res.status(401).json({ message: `${username} not found`, statusCode: 401 })
    }
    const isMatch = await bcrypt.compare(password, hashedPassword);

    if (isMatch) {
      const token = jwtSign(username)

      return res.status(201).json({ message: `Welcome ${username}! here is your token : ${token} Expires in 1h !!`, statusCode: 201 })
    }

    return res.status(401).json({ message: `Verification failed for username = ${username}`, statusCode: 401 })
  } catch (error) {
    next(error)
  }
}

router.route('/users/register').post(registerUser)
router.route('/users/login').post(loginUser)

router.use(authorizeToken);

router.route('/appointments').get(getAllAppointments).post(postAppointment)
router.route('/appointments/:id').get(getAppointment).delete(deleteAppointment).patch(updateAppointment)

module.exports = router