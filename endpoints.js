require('dotenv').config();
const express = require('express')
const bcrypt = require('bcrypt')
const router = express.Router()
const Appointment = require('./models/Appointment')
const User = require('./models/User')
const { jwtSign, authorizeToken } = require('./authentication')

const getAllAppointments = async (req, res, next) => {
  try {
    const appointments = await Appointment.find()
    res.status(200).json(appointments)
  } catch (error) {
    next(error)
  }
}

const postAppointment = async (req, res, next) => {
  try {
    const { name, date } = req.body

    const appointment = new Appointment({ name, date })
    const savedAppointment = await appointment.save()
    res.status(201).json(savedAppointment)
  } catch (error) {
    next(error)
  }
}

const getAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id)

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.status(200).json(appointment);
  } catch (error) {
    next(error)
  }
}

const deleteAppointment = async (req, res, next) => {
  try {
    const appointment = await Appointment.findByIdAndDelete(req.params.id)

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    res.status(204).send()
  } catch (error) {
    next(error)
  }
}

const updateAppointment = async (req, res, next) => {
  try {
    const { date } = req.body

    if (date == undefined) {
      return res.status(400).json({ message: 'No fields provided to update' })
    }

    const appointment = await Appointment.findByIdAndUpdate(
      req.params.id,
      { date },
      { new: true, runValidators: true }
    )

    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' })
    }

    res.status(200).json({ message: 'Appointment updated successfully', appointment, statusCode: 200 })

  } catch (error) {
    next(error)
  }
}

const registerUser = async (req, res, next) => {
  try {
    const { username, password } = req.body;

    if (!username || !password) {
      return res.status(400).json({ message: 'No credentials provided' });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, password: hashedPassword });
    await user.save();

    return res.status(201).json({ message: `User registered successfully : ${username}`, statusCode: 201 });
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

    const user = await User.findOne({ username });

    if (!user) {
      return res.status(401).json({ message: `${username} not found`, statusCode: 401 })
    }

    const isMatch = await bcrypt.compare(password, user.password);

    if (isMatch) {
      const token = jwtSign(username)
      return res.status(201).json({
        message: `Welcome ${username}!`,
        username,
        token,
        expiresIn: 3600,
        statusCode: 201
      })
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