const router = require('express').Router();
const c = require('../controllers/card.controller');
const operatingHours = require('../middleware/operatingHours');
const authenticateUser = require('../middleware/authenticateUser');
const requireCardVerified = require('../middleware/requireCardVerified');
const validate = require('../middleware/validate');
const { sensitiveLimiter } = require('../middleware/rateLimiter');

router.post('/:id/verify-pin', sensitiveLimiter, operatingHours, authenticateUser, validate({
  pin: { required: true, type: 'string', pattern: /^[0-9]{4,6}$/ }, // ASSUMPTION: 4-6 digit PIN
}), c.verifyPin);

router.get('/:id/balance', operatingHours, authenticateUser, requireCardVerified, c.balance);

router.post('/:id/recharge', sensitiveLimiter, operatingHours, authenticateUser, requireCardVerified, validate({
  amount_paise: { required: true },
}), c.recharge);

module.exports = router;
