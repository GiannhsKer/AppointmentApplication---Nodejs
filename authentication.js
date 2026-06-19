require('dotenv').config();
const jwt = require('jsonwebtoken')

const authorizeToken = (req, res, next) => {
   const authToken = req.headers['authorization']

   if (!authToken) {
      return res.status(401).json({ error: 'No authorization header' });
   }

   const token = authToken.split(' ')[1];

   if (!token) {
      return res.status(401).json({ error: 'Token missing' });
   }

   jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
      if (err) return res.status(403).json({ error: 'Authorization failed' });
      req.user = user;
      return next();
   })
}

const jwtSign = (username) => {
   return jwt.sign({ username: username }, process.env.JWT_SECRET, { expiresIn: '1h' })
}

module.exports = { authorizeToken, jwtSign }