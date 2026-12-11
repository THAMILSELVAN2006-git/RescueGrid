/**
 * Wraps an async Express route/controller function so rejected promises
 * are forwarded directly to the centralized error handler.
 */
function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = asyncHandler;
