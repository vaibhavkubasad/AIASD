const cardService = require('../services/card.service');
const rechargeService = require('../services/recharge.service');
const { asyncHandler } = require('../middleware/errorHandler');

exports.verifyPin = asyncHandler(async (req, res) => {
  res.json(await cardService.verifyCardPin({ claims: req.auth, card_id: req.params.id, pin: req.body.pin }));
});

// req.card set by requireCardVerified
exports.balance = asyncHandler(async (req, res) => {
  res.json(cardService.viewBalance(req.card));
});

exports.recharge = asyncHandler(async (req, res) => {
  const out = await rechargeService.rechargeCard({
    claims: req.auth,
    card_id: req.params.id,
    amount_paise: req.body.amount_paise,
    idempotencyKey: req.get('Idempotency-Key'),
  });
  res.json(out);
});
