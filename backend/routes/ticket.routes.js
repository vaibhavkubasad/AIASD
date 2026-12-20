const router = require('express').Router();
const c = require('../controllers/ticket.controller');
const authenticateUser = require('../middleware/authenticateUser');
const validate = require('../middleware/validate');

router.post('/', authenticateUser, validate({
  payment_id: { required: true, type: 'string', max: 64 },
}), c.generate);

module.exports = router;
