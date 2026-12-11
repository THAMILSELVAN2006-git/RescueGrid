const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/rescuegrid',
  jwtSecret: process.env.JWT_SECRET || '',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  uploadDir: process.env.UPLOAD_DIR || 'uploads',
  hospitalStaleHours: parseInt(process.env.HOSPITAL_STALE_HOURS || '6', 10),
};

if (!env.jwtSecret && env.nodeEnv !== 'test') {
  throw new Error('FATAL: JWT_SECRET environment variable is required');
}

module.exports = env;
