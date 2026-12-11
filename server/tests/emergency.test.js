const fs = require('fs');
const path = require('path');
const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const { EmergencyRequest, Notification, Counter } = require('../src/models');
const {
  EMERGENCY_CATEGORIES,
  EMERGENCY_STATUS,
  PRIORITY_LEVELS,
} = require('../src/utils/constants');

describe('Phase 3 - Emergency Module, Transitions, Uploads, Geospatial & Notifications', () => {
  let adminToken;
  let citizen1Token;
  let citizen2Token;
  let resourceToken;
  let createdEmergencyId;
  const uploadedFilesToCleanup = [];
  let initialCounterSeq = 8;

  beforeAll(async () => {
    await connectDB();

    const counter = await Counter.findById(
      `emergency_request_${new Date().getUTCFullYear()}`
    );
    if (counter) initialCounterSeq = counter.seq;

    const [adminRes, cit1Res, cit2Res, rmRes] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'citizen1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'citizen2@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'resource@rescuegrid.in', password: 'Password@123' }),
    ]);

    adminToken = adminRes.body.token;
    citizen1Token = cit1Res.body.token;
    citizen2Token = cit2Res.body.token;
    resourceToken = rmRes.body.token;
  });

  afterAll(async () => {
    if (createdEmergencyId) {
      await EmergencyRequest.deleteOne({ _id: createdEmergencyId });
    }
    await Notification.deleteMany({
      title: { $regex: /^New Emergency: RG-|^RG-.*(Verified|Status|Rejected)/ },
      createdAt: { $gte: new Date(Date.now() - 120000) },
    });
    await Counter.findByIdAndUpdate(
      `emergency_request_${new Date().getUTCFullYear()}`,
      { seq: initialCounterSeq }
    );
    for (const filePath of uploadedFilesToCleanup) {
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    await disconnectDB();
  });

  test('Citizen creates emergency with PNG attachment and generates RG-YYYY-XXXXXX', async () => {
    // Minimal valid 1x1 PNG buffer
    const pngBuffer = Buffer.from(
      '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
      'hex'
    );

    const res = await request(app)
      .post('/api/emergencies')
      .set('Authorization', `Bearer ${citizen1Token}`)
      .field('category', EMERGENCY_CATEGORIES.ROAD_ACCIDENT)
      .field('description', 'Test collision near Peelamedu junction')
      .field('contactPhone', '+91-98422-20001')
      .field('district', 'Coimbatore')
      .field('address', 'Avinashi Road, Peelamedu, Coimbatore')
      .field('landmark', 'Near PSG Tech')
      .field('coordinates', JSON.stringify([77.0028, 11.0247]))
      .field('isLocationSimulated', 'true')
      .attach('attachments', pngBuffer, {
        filename: 'scene.png',
        contentType: 'image/png',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.emergency.requestId).toMatch(/^RG-\d{4}-\d{6}$/);
    expect(res.body.emergency.status).toBe(EMERGENCY_STATUS.SUBMITTED);
    expect(res.body.emergency.attachments).toHaveLength(1);
    expect(res.body.emergency.isLocationSimulated).toBe(true);

    createdEmergencyId = res.body.emergency._id;
    const savedFilename = res.body.emergency.attachments[0].filename;
    uploadedFilesToCleanup.push(
      path.resolve(__dirname, '../uploads', savedFilename)
    );
  });

  test('Upload rejects disallowed file types', async () => {
    const res = await request(app)
      .post('/api/emergencies')
      .set('Authorization', `Bearer ${citizen1Token}`)
      .field('category', EMERGENCY_CATEGORIES.MEDICAL)
      .field('description', 'Test disallowed file upload')
      .field('contactPhone', '+91-98422-20001')
      .field('address', 'Gandhipuram')
      .field('coordinates', '[76.96, 11.01]')
      .attach('attachments', Buffer.from('bad file'), {
        filename: 'malware.exe',
        contentType: 'application/x-msdownload',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Ownership & RBAC rules enforced on emergencies', async () => {
    // Citizen cannot list all emergencies
    const listDenied = await request(app)
      .get('/api/emergencies')
      .set('Authorization', `Bearer ${citizen1Token}`);
    expect(listDenied.status).toBe(403);

    // Citizen1 can list /mine and see own emergency without operatorNotes
    const mineRes = await request(app)
      .get('/api/emergencies/mine')
      .set('Authorization', `Bearer ${citizen1Token}`);
    expect(mineRes.status).toBe(200);
    expect(
      mineRes.body.items.some((e) => String(e._id) === String(createdEmergencyId))
    ).toBe(true);
    expect(mineRes.body.items[0].operatorNotes).toBeUndefined();

    // Citizen2 cannot view Citizen1 emergency
    const otherCitizenDenied = await request(app)
      .get(`/api/emergencies/${createdEmergencyId}`)
      .set('Authorization', `Bearer ${citizen2Token}`);
    expect(otherCitizenDenied.status).toBe(403);

    // Resource Manager cannot view emergency details
    const rmDenied = await request(app)
      .get(`/api/emergencies/${createdEmergencyId}`)
      .set('Authorization', `Bearer ${resourceToken}`);
    expect(rmDenied.status).toBe(403);
  });

  test('Strict emergency status transitions reject invalid jumps with 409', async () => {
    // Cannot resolve directly from SUBMITTED
    const badResolve = await request(app)
      .patch(`/api/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: EMERGENCY_STATUS.RESOLVED });
    expect(badResolve.status).toBe(409);

    // Verify emergency
    const verifyRes = await request(app)
      .patch(`/api/emergencies/${createdEmergencyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priority: PRIORITY_LEVELS.HIGH, note: 'Caller confirmed' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.emergency.status).toBe(EMERGENCY_STATUS.VERIFIED);
    expect(verifyRes.body.emergency.priority).toBe(PRIORITY_LEVELS.HIGH);

    // Cannot resolve from VERIFIED (must go through IN_PROGRESS)
    const badResolveVerified = await request(app)
      .patch(`/api/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: EMERGENCY_STATUS.RESOLVED });
    expect(badResolveVerified.status).toBe(409);

    // Update priority + add operator note
    const prioRes = await request(app)
      .patch(`/api/emergencies/${createdEmergencyId}/priority`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priority: PRIORITY_LEVELS.CRITICAL });
    expect(prioRes.status).toBe(200);
    expect(prioRes.body.emergency.priority).toBe(PRIORITY_LEVELS.CRITICAL);

    const noteRes = await request(app)
      .post(`/api/emergencies/${createdEmergencyId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Coordinating nearest ambulance unit' });
    expect(noteRes.status).toBe(201);
    expect(noteRes.body.emergency.operatorNotes.length).toBeGreaterThanOrEqual(1);
  });

  test('Geospatial $geoNear suggestions return sorted ambulances and hospitals with stale flag', async () => {
    const res = await request(app)
      .get(`/api/emergencies/${createdEmergencyId}/suggestions`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.advisory).toMatch(/human operator/i);
    expect(res.body.ambulances.length).toBeGreaterThanOrEqual(1);
    expect(res.body.ambulances.every((a) => a.status === 'AVAILABLE')).toBe(true);
    expect(res.body.hospitals.length).toBe(4);
    expect(res.body.hospitals.some((h) => h.isCapacityStale === true)).toBe(true);

    // Verify ascending distance sorting
    for (let i = 1; i < res.body.hospitals.length; i += 1) {
      expect(res.body.hospitals[i].distanceMeters).toBeGreaterThanOrEqual(
        res.body.hospitals[i - 1].distanceMeters
      );
    }
  });

  test('Valid full status progression to RESOLVED and reject guard', async () => {
    const step1 = await request(app)
      .patch(`/api/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: EMERGENCY_STATUS.RESOURCE_ASSIGNED });
    expect(step1.status).toBe(200);

    const step2 = await request(app)
      .patch(`/api/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: EMERGENCY_STATUS.IN_PROGRESS });
    expect(step2.status).toBe(200);

    const step3 = await request(app)
      .patch(`/api/emergencies/${createdEmergencyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: EMERGENCY_STATUS.RESOLVED, note: 'Scene cleared' });
    expect(step3.status).toBe(200);
    expect(step3.body.emergency.status).toBe(EMERGENCY_STATUS.RESOLVED);
    expect(step3.body.emergency.resolvedBy).toBeTruthy();

    // Cannot reject an already RESOLVED emergency
    const badReject = await request(app)
      .patch(`/api/emergencies/${createdEmergencyId}/reject`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Too late' });
    expect(badReject.status).toBe(409);
  });

  test('Notifications list, mark read, and mark all read work for citizen', async () => {
    const listRes = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${citizen1Token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(1);
    expect(listRes.body.unreadCount).toBeGreaterThanOrEqual(1);

    const firstId = listRes.body.items[0]._id;
    const readOne = await request(app)
      .patch(`/api/notifications/${firstId}/read`)
      .set('Authorization', `Bearer ${citizen1Token}`);
    expect(readOne.status).toBe(200);
    expect(readOne.body.notification.isRead).toBe(true);

    // Other citizen cannot mark citizen1's notification read
    const forbiddenRead = await request(app)
      .patch(`/api/notifications/${firstId}/read`)
      .set('Authorization', `Bearer ${citizen2Token}`);
    expect(forbiddenRead.status).toBe(403);

    const readAll = await request(app)
      .patch('/api/notifications/read-all')
      .set('Authorization', `Bearer ${citizen1Token}`);
    expect(readAll.status).toBe(200);
  });
});
