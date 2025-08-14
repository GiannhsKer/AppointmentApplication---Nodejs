
const notFound = (req, res) => {
  res.status(404).json({ error: 'Route does not exist', statusCode: 404 })
}

const errorHandler = (err, req, res, next) => {
  // If we’ve already started sending the response, don’t try to send another one 
  // — instead, pass the error to the default Express error handler.
  if (res.headersSent) return next(err)


  // Centralized logging only
  console.error('Error caught by error handler:', {
    message: err.message,
    stack: err.stack,
    code: err.code,
    detail: err.detail,
    statusCode: err.statusCode || 500
  })

  // Postgres common constraint errors
  switch (err.code) {
    case '23505':
      return res.status(400).json({ error: err.detail, statusCode: 400 })
    case '22008':
      return res.status(400).json({ error: err.stack.split('\n')[0], statusCode: 400 })
    case '22P02':
      return res.status(400).json({ error: err.stack.split('\n')[0], statusCode: 400 })
    default:
      break;
  }

  if (err.code && /^(22|23)/.test(err.code)) {
    return res.status(400).json({ error: 'Database constraint error', statusCode: 400 })
  }

  return res.status(500).json({ error: 'Something went wrong, please try again', statusCode: 500 })
}

module.exports = {
  notFound,
  errorHandler
}
