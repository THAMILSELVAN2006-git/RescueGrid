const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const { Counter, EmergencyRequest, User } = require('../src/models');
const { getNextRequestId } = require('../src/services/counterService');

describe('Phase 1 - Foundation', () => {
  beforeAll(async () => {
    await connectDB();
  });

  afterAll(async () => {
    await disconnectDB();
  });

  test('GET /api/health returns 200 and connected status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.database).toBe('connected');
    expect(res.body.service).toBe('rescuegrid-api');
  });

  test('Unknown route returns consistent JSON 404 error', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toMatch(/Route not found/);
  });

  test('Seeded collections and atomic counter exist in rescuegrid', async () => {
    const userCount = await User.countDocuments();
    const emergencyCount = await EmergencyRequest.countDocuments();
    const counter = await Counter.findById(`emergency_request_${new Date().getUTCFullYear()}`);

    expect(userCount).toBeGreaterThanOrEqual(19);
    expect(emergencyCount).toBe(8);
    expect(counter).toBeTruthy();
    expect(counter.seq).toBe(8);
  });

  test('getNextRequestId increments atomically and formats RG-YYYY-000001', async () => {
    const testDate = new Date('2099-01-01T00:00:00Z');
    await Counter.deleteOne({ _id: 'emergency_request_2099' });
    const id1 = await getNextRequestId(testDate);
    const id2 = await getNextRequestId(testDate);
    expect(id1).toBe('RG-2099-000001');
    expect(id2).toBe('RG-2099-000002');
    await Counter.deleteOne({ _id: 'emergency_request_2099' });
  });
});
