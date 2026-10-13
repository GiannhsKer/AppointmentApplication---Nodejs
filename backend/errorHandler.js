
const notFound = (req, res) => {
  res.status(404).json({ error: 'Route does not exist', statusCode: 404 })
}

const errorHandler = (err, req, res, next) => {
  // If we've already started sending the response, don't try to send another one 
  // — instead, pass the error to the default Express error handler.
  if (res.headersSent) return next(err)


  // Centralized logging only
  console.error('Error caught by error handler:', {
    message: err.message,
    stack: err.stack,
    code: err.code,
    name: err.name,
    statusCode: err.statusCode || 500
  })

  // Malformed JSON request body
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body', statusCode: 400 })
  }

  // Mongoose validation errors
  if (err.name === 'ValidationError') {
    return res.status(400).json({ error: err.message, statusCode: 400 })
  }

  // Mongoose cast errors (invalid ObjectId)
  if (err.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid appointment ID format', statusCode: 400 })
  }

  // MongoDB duplicate key error
  if (err.code === 11000) {
    return res.status(400).json({ error: 'Duplicate entry', statusCode: 400 })
  }

  // MongoDB connection errors
  if (err.name === 'MongoServerError' || err.name === 'MongoNetworkError') {
    return res.status(500).json({ error: 'Database connection error', statusCode: 500 })
  }

  return res.status(500).json({ error: 'Something went wrong, please try again', statusCode: 500 })
}

module.exports = {
  notFound,
  errorHandler
}
