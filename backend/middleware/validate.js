const { InvalidRequestError } = require('../errors');

/**
 * Whitelist validator. Unknown fields rejected.
 * schema: { field: { required?, type?: 'string'|'object', min?, max?, pattern?, enum? } }
 * No `type` = any value passes here (service does the domain check and throws its typed error).
 */
module.exports = function validate(schema) {
  return (req, res, next) => {
    const data = req.body === undefined ? {} : req.body;
    if (data === null || typeof data !== 'object' || Array.isArray(data)) {
      return next(new InvalidRequestError('Body must be a JSON object'));
    }
    for (const key of Object.keys(data)) {
      if (!Object.prototype.hasOwnProperty.call(schema, key)) {
        return next(new InvalidRequestError(`Unknown field: ${key}`));
      }
    }
    for (const [key, rule] of Object.entries(schema)) {
      const v = data[key];
      if (v === undefined || v === null) {
        if (rule.required) return next(new InvalidRequestError(`Missing field: ${key}`));
        continue;
      }
      if (rule.type === 'string') {
        if (typeof v !== 'string') return next(new InvalidRequestError(`${key} must be a string`));
        if (rule.min && v.length < rule.min) return next(new InvalidRequestError(`${key} too short`));
        if (rule.max && v.length > rule.max) return next(new InvalidRequestError(`${key} too long`));
        if (rule.pattern && !rule.pattern.test(v)) return next(new InvalidRequestError(`${key} has invalid format`));
        if (rule.enum && !rule.enum.includes(v)) return next(new InvalidRequestError(`${key} not allowed`));
      }
      if (rule.type === 'object' && (typeof v !== 'object' || Array.isArray(v))) {
        return next(new InvalidRequestError(`${key} must be an object`));
      }
    }
    next();
  };
};
