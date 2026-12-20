const authService = require('../services/auth.service');
const { asyncHandler } = require('./errorHandler');

// AC2, AC3: sets req.auth = verified claims { sub, role, jti, exp }
module.exports = asyncHandler(async (req, res, next) => {
  req.auth = await authService.authenticateUser(req.get('Authorization'));
  next();
});
