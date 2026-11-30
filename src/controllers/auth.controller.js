const authService = require('../services/auth.service');
const { asyncHandler } = require('../middleware/errorHandler');

exports.register = asyncHandler(async (req, res) => {
  const { user_id, password, name, phone } = req.body;
  const out = await authService.registerUser({ user_id, password, name, phone });
  res.status(201).json(out);
});

exports.login = asyncHandler(async (req, res) => {
  res.json(await authService.login(req.body.user_id, req.body.password));
});

exports.logout = asyncHandler(async (req, res) => {
  await authService.logout(req.auth);
  res.json({ message: 'Logged out' });
});
