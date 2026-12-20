const authService = require('../services/auth.service');
const { asyncHandler } = require('./errorHandler');

// AC7: runs BEFORE any change. sets req.auth and req.adminId
module.exports = asyncHandler(async (req, res, next) => {
  req.auth = await authService.authorizeAdmin(req.get('Authorization'));
  req.adminId = req.auth.sub;
  next();
});
