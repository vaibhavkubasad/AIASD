const fareService = require('../services/fare.service');
const paymentService = require('../services/payment.service');
const { asyncHandler } = require('../middleware/errorHandler');

exports.fare = asyncHandler(async (req, res) => {
  res.json(await fareService.previewFare(req.body));
});

exports.pay = asyncHandler(async (req, res) => {
  const out = await paymentService.processJourney({
    claims: req.auth,
    idempotencyKey: req.get('Idempotency-Key'),
    source_stop_id: req.body.source_stop_id,
    dest_stop_id: req.body.dest_stop_id,
    passenger_count: req.body.passenger_count,
    payment_method: req.body.payment_method,
  });
  res.json(out);
});
