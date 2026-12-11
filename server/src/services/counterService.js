const Counter = require('../models/Counter');

/**
 * Generates an atomic, human-readable Emergency Request ID: RG-YYYY-000001
 */
async function getNextRequestId(date = new Date()) {
  const year = date.getUTCFullYear();
  const counterKey = `emergency_request_${year}`;

  const counter = await Counter.findOneAndUpdate(
    { _id: counterKey },
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );

  const padded = String(counter.seq).padStart(6, '0');
  return `RG-${year}-${padded}`;
}

module.exports = { getNextRequestId };
