const routeService = require('../services/route.service');
const { asyncHandler } = require('../middleware/errorHandler');

exports.manageRoute = asyncHandler(async (req, res) => {
  const out = await routeService.manageRoute({
    adminId: req.adminId,
    route_id: req.params.id,
    action: req.body.action,
    details: req.body.details,
  });
  res.json(out);
});
