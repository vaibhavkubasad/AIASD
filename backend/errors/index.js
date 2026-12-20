const AppError = require('./AppError');

function make(name, status, defaultMessage) {
  const C = class extends AppError {
    constructor(message) { super(message || defaultMessage, status, name); }
  };
  Object.defineProperty(C, 'name', { value: name });
  return C;
}

module.exports = {
  AppError,
  // 400
  InvalidStopError: make('InvalidStopError', 400, 'Invalid stop'),
  SameStopError: make('SameStopError', 400, 'Source and destination must differ'),
  InvalidPassengerCountError: make('InvalidPassengerCountError', 400, 'Invalid passenger count'),
  InvalidFareError: make('InvalidFareError', 400, 'Invalid fare'),
  InvalidRechargeAmountError: make('InvalidRechargeAmountError', 400, 'Invalid recharge amount'),
  InvalidRouteError: make('InvalidRouteError', 400, 'Invalid route details'),
  InvalidRequestError: make('InvalidRequestError', 400, 'Invalid request'),
  // 401
  CardAuthenticationError: make('CardAuthenticationError', 401, 'Authentication failed'),
  // 402
  PaymentFailedError: make('PaymentFailedError', 402, 'Payment failed'),
  // 403
  UnauthorizedAdminError: make('UnauthorizedAdminError', 403, 'Admin access required'),
  UnauthorizedCardAccessError: make('UnauthorizedCardAccessError', 403, 'Card access denied'),
  CardRestrictedError: make('CardRestrictedError', 403, 'Card is blocked or expired'),
  // 404
  RouteNotFoundError: make('RouteNotFoundError', 404, 'Route not found'),
  StopNotFoundError: make('StopNotFoundError', 404, 'Stop not found'),
  FareUnavailableError: make('FareUnavailableError', 404, 'Fare unavailable for this journey'),
  NotFoundError: make('NotFoundError', 404, 'Not found'),
  // 409
  RouteUpdateError: make('RouteUpdateError', 409, 'Route update failed'),
  // 202 (outcome unknown, client retries with the same Idempotency-Key)
  PaymentStatusVerificationError: make('PaymentStatusVerificationError', 202, 'Payment status being verified, retry with the same key'),
  RechargeStatusVerificationError: make('RechargeStatusVerificationError', 202, 'Recharge status being verified, retry with the same key'),
  // 500
  TicketGenerationError: make('TicketGenerationError', 500, 'Ticket generation failed, retry with the same payment_id'),
  TicketIDGenerationError: make('TicketIDGenerationError', 500, 'Ticket ID generation failed'),
  RechargeFailedError: make('RechargeFailedError', 500, 'Recharge failed'),
  // 503
  ServiceUnavailableError: make('ServiceUnavailableError', 503, 'Open 6am-10pm'),
};
