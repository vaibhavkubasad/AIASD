class AppError extends Error {
  constructor(message, status = 500, code = 'AppError') {
    super(message);
    this.name = code;
    this.code = code;
    this.status = status;
  }
}
module.exports = AppError;
