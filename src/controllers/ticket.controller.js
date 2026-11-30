const ticketService = require('../services/ticket.service');
const { asyncHandler } = require('../middleware/errorHandler');

exports.generate = asyncHandler(async (req, res) => {
  const ticket = await ticketService.generateTicket({ claims: req.auth, payment_id: req.body.payment_id });
  res.json({ ticket });
});
