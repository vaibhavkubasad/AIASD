const routeService = require('../services/route.service');
const routeRepo = require('../repositories/route.repo');
const stopRepo = require('../repositories/stop.repo');
const { InvalidStopError, RouteUpdateError } = require('../errors');
const { asyncHandler } = require('../middleware/errorHandler');

exports.listRoutes = asyncHandler(async (req, res) => {
  res.json({ routes: await routeRepo.listAll() });
});

exports.listStops = asyncHandler(async (req, res) => {
  res.json({ stops: await stopRepo.listAll() });
});

exports.addStop = asyncHandler(async (req, res) => {
  const stopname = String(req.body.stopname || '').trim();
  if (!stopname || stopname.length > 100) throw new InvalidStopError('Valid stopname required');
  const rawId = req.body.stop_id ? String(req.body.stop_id).trim() : stopname.replace(/[^A-Za-z0-9_-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(rawId)) throw new InvalidStopError('Invalid stop id');
  if (await stopRepo.exists(rawId)) throw new RouteUpdateError('Stop already exists');
  await stopRepo.insert({ stop_id: rawId, route_id: null, stopname });
  res.status(201).json({ stop_id: rawId, stopname, route_id: null });
});

exports.manageRoute = asyncHandler(async (req, res) => {
  const out = await routeService.manageRoute({
    adminId: req.adminId,
    route_id: req.params.id,
    action: req.body.action,
    details: req.body.details,
  });
  res.json(out);
});
