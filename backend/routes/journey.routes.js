const router = require('express').Router();
const c = require('../controllers/journey.controller');
const operatingHours = require('../middleware/operatingHours');
const authenticateUser = require('../middleware/authenticateUser');
const validate = require('../middleware/validate');
const { sensitiveLimiter } = require('../middleware/rateLimiter');

const journeyFields = {
  source_stop_id: { required: true, max: 64 },
  dest_stop_id: { required: true, max: 64 },
  passenger_count: { required: true },
};

router.get('/routes', authenticateUser, c.routes);

router.post('/fare', operatingHours, authenticateUser, validate(journeyFields), c.fare);

router.post('/pay', sensitiveLimiter, operatingHours, authenticateUser, validate({
  ...journeyFields,
  payment_method: { required: true, type: 'string', max: 20 },
}), c.pay);

module.exports = router;
