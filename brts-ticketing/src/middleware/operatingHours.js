const config = require('../config');
const { isOpenNow } = require('../utils/time');
const { ServiceUnavailableError } = require('../errors');

// NFR3: bookings and card services only 6am-10pm
module.exports = function operatingHours(req, res, next) {
  if (config.ENFORCE_HOURS && !isOpenNow()) return next(new ServiceUnavailableError('Open 6am-10pm'));
  next();
};
