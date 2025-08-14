const express = require('express')
const router = express.Router()
const { pgPool } = require('./dbConnector')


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
    const values = [req.body.date, req.params.id ]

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


router.route('/appointments/').get(getAllAppointments).post(postAppointment)
router.route('/appointments/:id').get(getAppointment).delete(deleteAppointment).patch(updateAppointment)

module.exports = router