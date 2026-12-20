const { withTransaction } = require('../config/db');
const routeRepo = require('../repositories/route.repo');
const stopRepo = require('../repositories/stop.repo');
const fareRepo = require('../repositories/fare.repo');
const paymentRepo = require('../repositories/payment.repo');
const ticketRepo = require('../repositories/ticket.repo');
const audit = require('../repositories/audit.repo');
const {
  AppError, InvalidRouteError, InvalidStopError, InvalidFareError, RouteUpdateError,
  RouteNotFoundError, StopNotFoundError,
} = require('../errors');

const ID_RE = /^[A-Za-z0-9_-]{1,32}$/;
const isId = (v) => typeof v === 'string' && ID_RE.test(v);
const isName = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 100;
const isArr = (v) => Array.isArray(v) && v.length <= 200;

function validateStops(stops) {
  if (!isArr(stops)) throw new InvalidStopError('stops must be an array');
  for (const s of stops) {
    if (!s || !isId(s.stop_id) || !isName(s.stopname)) throw new InvalidStopError();
  }
}
function validateFares(fares) {
  if (!isArr(fares)) throw new InvalidFareError('fares must be an array');
  for (const f of fares) {
    if (!f || !isId(f.source_id) || !isId(f.dest_id) || f.source_id === f.dest_id) throw new InvalidFareError();
    if (!Number.isInteger(f.amount_paise) || f.amount_paise < 0) throw new InvalidFareError();
  }
}

// whitelist fields, type + range check (runs BEFORE any change)
function validateDetails(action, d) {
  if (action === 'REMOVE') return;
  if (!d || typeof d !== 'object' || Array.isArray(d)) throw new InvalidRouteError('details required');
  const allowed = action === 'ADD'
    ? ['route_name', 'stops', 'fares']
    : ['new_route_id', 'route_name', 'service_status', 'stops', 'fares', 'remove_stops', 'remove_fares'];
  for (const k of Object.keys(d)) {
    if (!allowed.includes(k)) throw new InvalidRouteError(`Unknown field: ${k}`);
  }
  if (d.new_route_id !== undefined && !isId(d.new_route_id)) throw new InvalidRouteError('Invalid new_route_id');
  if (action === 'ADD' && !isName(d.route_name)) throw new InvalidRouteError('route_name required');
  if (d.route_name !== undefined && !isName(d.route_name)) throw new InvalidRouteError('Invalid route_name');
  if (d.service_status !== undefined && !['ACTIVE', 'INACTIVE'].includes(d.service_status)) {
    throw new InvalidRouteError('Invalid service_status');
  }
  if (d.stops !== undefined) validateStops(d.stops);
  if (d.fares !== undefined) validateFares(d.fares);
  if (d.remove_stops !== undefined) {
    if (!isArr(d.remove_stops) || !d.remove_stops.every(isId)) throw new InvalidStopError('remove_stops must be stop ids');
  }
  if (d.remove_fares !== undefined) {
    if (!isArr(d.remove_fares) || !d.remove_fares.every((f) => f && isId(f.source_id) && isId(f.dest_id))) {
      throw new InvalidFareError('remove_fares must be {source_id, dest_id}');
    }
  }
}

async function requireStops(ids, db) {
  for (const id of ids) {
    if (!(await stopRepo.exists(id, db))) throw new StopNotFoundError();
  }
}

async function addRoute(routeId, d, db) {
  if (await routeRepo.exists(routeId, db)) throw new RouteUpdateError('Route already exists');
  await routeRepo.insert(routeId, d.route_name, db);
  for (const s of d.stops || []) {
    const existing = await stopRepo.get(s.stop_id, db);
    if (existing && existing.route_id !== null) throw new RouteUpdateError('Stop id already used');
    if (existing) await stopRepo.assignRoute(s.stop_id, routeId, s.stopname, db);
    else await stopRepo.insert({ stop_id: s.stop_id, route_id: routeId, stopname: s.stopname }, db);
  }
  for (const f of d.fares || []) {
    await requireStops([f.source_id, f.dest_id], db);
    await fareRepo.insert(f, db); // duplicate pair -> unique violation -> RouteUpdateError
  }
}

async function updateRoute(routeId, d, db) {
  const route = await routeRepo.getForUpdate(routeId, db);
  if (!route) throw new RouteNotFoundError();

  let targetRouteId = routeId;
  if (d.new_route_id && d.new_route_id !== routeId) {
    if (await routeRepo.exists(d.new_route_id, db)) throw new RouteUpdateError('Route already exists');
    await routeRepo.insert(d.new_route_id, d.route_name || route.route_name, db);
    if (d.service_status) await routeRepo.setStatus(d.new_route_id, d.service_status, db);
    else if (route.service_status !== 'ACTIVE') await routeRepo.setStatus(d.new_route_id, route.service_status, db);
    await db.query('UPDATE stops SET route_id = $2 WHERE route_id = $1', [routeId, d.new_route_id]);
    await routeRepo.delete(routeId, db);
    targetRouteId = d.new_route_id;
  } else if (d.route_name !== undefined || d.service_status !== undefined) {
    await routeRepo.update(routeId, { route_name: d.route_name, service_status: d.service_status }, db);
  }

  for (const s of d.stops || []) {
    const existing = await stopRepo.get(s.stop_id, db);
    if (!existing) await stopRepo.insert({ stop_id: s.stop_id, route_id: targetRouteId, stopname: s.stopname }, db);
    else if (existing.route_id === null) await stopRepo.assignRoute(s.stop_id, targetRouteId, s.stopname, db);
    else if (existing.route_id !== targetRouteId) throw new RouteUpdateError('Stop belongs to another route');
    else await stopRepo.updateName(s.stop_id, s.stopname, db); // old tickets keep their snapshot
  }
  for (const stopId of d.remove_stops || []) {
    const stop = await stopRepo.get(stopId, db);
    if (!stop || stop.route_id !== targetRouteId) throw new StopNotFoundError();
    if (await stopRepo.isReferenced(stopId, db)) throw new RouteUpdateError('Stop has journey history, cannot remove');
    await fareRepo.deleteForStop(stopId, db);
    await stopRepo.unassignRoute(stopId, db);
  }
  for (const f of d.fares || []) {
    await requireStops([f.source_id, f.dest_id], db);
    await fareRepo.upsert(f, db);
  }
  for (const f of d.remove_fares || []) {
    await fareRepo.deletePair(f.source_id, f.dest_id, db);
  }
}

async function removeRoute(routeId, db) {
  if (!(await routeRepo.exists(routeId, db))) throw new RouteNotFoundError();
  if ((await ticketRepo.refsRoute(routeId, db)) || (await paymentRepo.refsRoute(routeId, db))) {
    await routeRepo.setStatus(routeId, 'INACTIVE', db); // soft delete, keep history
    return true;
  }
  await fareRepo.deleteByRoute(routeId, db);
  await stopRepo.deleteByRoute(routeId, db);
  await routeRepo.delete(routeId, db);
  return false;
}

// FR3 / AC7 (admin already authorized by middleware)
async function manageRoute({ adminId, route_id, action, details }) {
  if (!isId(route_id)) throw new InvalidRouteError('Invalid route id');
  if (!['ADD', 'UPDATE', 'REMOVE'].includes(action)) throw new RouteUpdateError('Unknown action');
  validateDetails(action, details);

  let softDeleted = false;
  try {
    await withTransaction(async (db) => {
      if (action === 'ADD') await addRoute(route_id, details, db);
      else if (action === 'UPDATE') await updateRoute(route_id, details, db);
      else softDeleted = await removeRoute(route_id, db);
      await audit.log(`ADMIN_ROUTE_${action}`, adminId, { route_id }, db); // every admin action logged
    });
  } catch (e) {
    if (e instanceof AppError) throw e;  // typed error passes through, tx already rolled back
    throw new RouteUpdateError();
  }
  const result = { route_id, action, success: true };
  if (action === 'REMOVE') result.soft_deleted = softDeleted;
  return result;
}

module.exports = { manageRoute };
