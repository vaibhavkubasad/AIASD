const router = require('express').Router();
const c = require('../controllers/auth.controller');
const authenticateUser = require('../middleware/authenticateUser');
const validate = require('../middleware/validate');
const { loginLimiter, sensitiveLimiter } = require('../middleware/rateLimiter');

router.post('/register', sensitiveLimiter, validate({
  user_id: { required: true, type: 'string', min: 3, max: 64, pattern: /^[A-Za-z0-9_.-]+$/ },
  password: { required: true, type: 'string', min: 8, max: 128 },
  name: { type: 'string', max: 100 },
  phone: { type: 'string', max: 20, pattern: /^[0-9+\- ]*$/ },
}), c.register);

router.post('/login', loginLimiter, validate({
  user_id: { required: true, type: 'string', max: 64 },
  password: { required: true, type: 'string', max: 128 },
}), c.login);

router.post('/logout', authenticateUser, c.logout);

module.exports = router;
