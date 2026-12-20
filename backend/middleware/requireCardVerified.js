const cardService = require('../services/card.service');
const { asyncHandler } = require('./errorHandler');

// card services need 2 checks: logged-in session (authenticateUser) + card PIN verified for this session.
// ownership is checked first so a foreign card never learns anything. sets req.card
module.exports = asyncHandler(async (req, res, next) => {
  req.card = await cardService.loadOwnedCard(req.auth, req.params.id);
  await cardService.requireCardVerified(req.auth, req.params.id);
  next();
});
