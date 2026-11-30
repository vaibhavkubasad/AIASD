const router = require('express').Router();
const c = require('../controllers/admin.controller');
const authorizeAdmin = require('../middleware/authorizeAdmin');
const validate = require('../middleware/validate');

router.post('/route/:id', authorizeAdmin, validate({
  action: { required: true, type: 'string', max: 10 },
  details: { type: 'object' },
}), c.manageRoute);

module.exports = router;
