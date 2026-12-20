const config = require('../config');
const fareRepo = require('../repositories/fare.repo');
const stopRepo = require('../repositories/stop.repo');
const {
  FareUnavailableError, InvalidFareError, InvalidStopError, SameStopError, InvalidPassengerCountError,
} = require('../errors');

// integer paise only
async function calculateFare(sourceId, destId, passengerCount, db) {
  const fare = await fareRepo.find(sourceId, destId, db);
  if (!fare) throw new FareUnavailableError();
  if (!Number.isInteger(fare.amount_paise) || fare.amount_paise < 0) throw new InvalidFareError();
  return fare.amount_paise * passengerCount;
}

async function validateJourney(sourceId, destId, passengerCount) {
  if (typeof sourceId !== 'string' || typeof destId !== 'string' || !sourceId || !destId) {
    throw new InvalidStopError();
  }
  const [source, dest] = await Promise.all([stopRepo.get(sourceId), stopRepo.get(destId)]);
  // stops of an INACTIVE (soft-deleted) route cannot be booked
  if (!source || !dest || source.service_status !== 'ACTIVE' || dest.service_status !== 'ACTIVE') {
    throw new InvalidStopError();
  }
  if (sourceId === destId) throw new SameStopError();
  if (!Number.isInteger(passengerCount) || passengerCount < 1 || passengerCount > config.MAX_PASSENGERS) {
    throw new InvalidPassengerCountError();
  }
  return { source, dest };
}

// FR1 / AC4
async function previewFare({ source_stop_id, dest_stop_id, passenger_count }) {
  const { source, dest } = await validateJourney(source_stop_id, dest_stop_id, passenger_count);
  const fare_paise = await calculateFare(source_stop_id, dest_stop_id, passenger_count);
  return {
    source_stop: { stop_id: source.stop_id, stopname: source.stopname },
    destination_stop: { stop_id: dest.stop_id, stopname: dest.stopname },
    passenger_count,
    fare_paise,
  };
}

module.exports = { calculateFare, validateJourney, previewFare };
