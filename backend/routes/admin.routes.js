const router = require('express').Router();
const c = require('../controllers/admin.controller');
const authorizeAdmin = require('../middleware/authorizeAdmin');
const validate = require('../middleware/validate');

router.get('/routes', authorizeAdmin, c.listRoutes);
router.get('/stops', authorizeAdmin, c.listStops);
router.post('/stops', authorizeAdmin, validate({
  stopname: { required: true, type: 'string', max: 100 },
  stop_id: { type: 'string', max: 32 },
}), c.addStop);

router.post('/route/:id', authorizeAdmin, validate({
  action: { required: true, type: 'string', max: 10 },
  details: { type: 'object' },
}), c.manageRoute);

module.exports = router;
