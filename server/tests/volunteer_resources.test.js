const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const {
  EmergencyRequest,
  Volunteer,
  VolunteerTask,
  ResourceItem,
  ResourceTransaction,
  Notification,
} = require('../src/models');
const {
  STOCK_STATUS,
  VOLUNTEER_SKILLS,
  VOLUNTEER_TASK_STATUS,
} = require('../src/utils/constants');

describe('Phase 5 - Volunteer Tasks & Resource Inventory/Distribution', () => {
  let adminToken;
  let citizenToken;
  let vol1Token;
  let vol2Token;
  let resourceToken;

  let createdTaskId;
  let createdResourceId;
  let existingEmergencyId;
  let vol1Original;

  beforeAll(async () => {
    await connectDB();

    const [adminRes, citRes, v1Res, v2Res, rmRes] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'citizen1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'volunteer1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'volunteer2@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'resource@rescuegrid.in', password: 'Password@123' }),
    ]);

    adminToken = adminRes.body.token;
    citizenToken = citRes.body.token;
    vol1Token = v1Res.body.token;
    vol2Token = v2Res.body.token;
    resourceToken = rmRes.body.token;

    const em = await EmergencyRequest.findOne().select('_id');
    existingEmergencyId = em._id.toString();

    const vol1Me = await request(app)
      .get('/api/volunteers/me')
      .set('Authorization', `Bearer ${vol1Token}`);
    vol1Original = {
      skills: vol1Me.body.volunteer.skills,
      isAvailable: vol1Me.body.volunteer.isAvailable,
      serviceArea: vol1Me.body.volunteer.serviceArea,
    };
  });

  afterAll(async () => {
    if (createdTaskId) {
      await VolunteerTask.deleteOne({ _id: createdTaskId });
    }
    if (createdResourceId) {
      await ResourceTransaction.deleteMany({ item: createdResourceId });
      await ResourceItem.deleteOne({ _id: createdResourceId });
    }
    if (vol1Original) {
      const v1 = await Volunteer.findOne({ serviceArea: { $exists: true } }).sort({
        createdAt: 1,
      });
      if (v1) {
        await Volunteer.findByIdAndUpdate(v1._id, vol1Original);
      }
    }
    await Notification.deleteMany({
      createdAt: { $gte: new Date(Date.now() - 120000) },
      title: {
        $regex: /^(Volunteer Task|Low Stock|Out of Stock|New Volunteer)/,
      },
    });
    await disconnectDB();
  });

  test('Volunteer profile update and task lifecycle with atomic claim and ownership checks', async () => {
    const updateProfile = await request(app)
      .patch('/api/volunteers/me')
      .set('Authorization', `Bearer ${vol1Token}`)
      .send({
        skills: [VOLUNTEER_SKILLS.FIRST_AID, VOLUNTEER_SKILLS.RESCUE, VOLUNTEER_SKILLS.TRANSPORT],
        isAvailable: true,
      });
    expect(updateProfile.status).toBe(200);
    expect(updateProfile.body.volunteer.skills).toContain(VOLUNTEER_SKILLS.TRANSPORT);

    // Citizen denied volunteer tasks
    const citizenDenied = await request(app)
      .get('/api/volunteers/tasks')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(citizenDenied.status).toBe(403);

    // Admin creates open task
    const createTask = await request(app)
      .post('/api/volunteers/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'P5 Test Field First-Aid Support',
        description: 'Assist at Peelamedu emergency staging area',
        relatedEmergency: existingEmergencyId,
        requiredSkills: [VOLUNTEER_SKILLS.FIRST_AID],
        district: 'Coimbatore',
        locationAddress: 'Peelamedu, Coimbatore',
      });
    expect(createTask.status).toBe(201);
    createdTaskId = createTask.body.task._id;

    // Concurrent accept attempt by volunteer1 & volunteer2: only one succeeds
    const [claim1, claim2] = await Promise.all([
      request(app)
        .patch(`/api/volunteers/tasks/${createdTaskId}/status`)
        .set('Authorization', `Bearer ${vol1Token}`)
        .send({ status: VOLUNTEER_TASK_STATUS.ACCEPTED }),
      request(app)
        .patch(`/api/volunteers/tasks/${createdTaskId}/status`)
        .set('Authorization', `Bearer ${vol2Token}`)
        .send({ status: VOLUNTEER_TASK_STATUS.ACCEPTED }),
    ]);

    expect([claim1.status, claim2.status].sort((a, b) => a - b)).toEqual([200, 409]);

    const winnerToken = claim1.status === 200 ? vol1Token : vol2Token;
    const loserToken = claim1.status === 200 ? vol2Token : vol1Token;

    // Loser cannot see or progress the claimed task
    const loserList = await request(app)
      .get('/api/volunteers/tasks')
      .set('Authorization', `Bearer ${loserToken}`);
    expect(loserList.body.items.some((t) => t._id === createdTaskId)).toBe(false);

    const loserProgress = await request(app)
      .patch(`/api/volunteers/tasks/${createdTaskId}/status`)
      .set('Authorization', `Bearer ${loserToken}`)
      .send({ status: VOLUNTEER_TASK_STATUS.IN_PROGRESS });
    expect(loserProgress.status).toBe(403);

    // Winner cannot jump directly to COMPLETED from ACCEPTED
    const badJump = await request(app)
      .patch(`/api/volunteers/tasks/${createdTaskId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: VOLUNTEER_TASK_STATUS.COMPLETED });
    expect(badJump.status).toBe(409);

    // Valid progression: ACCEPTED -> IN_PROGRESS -> COMPLETED
    const startRes = await request(app)
      .patch(`/api/volunteers/tasks/${createdTaskId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: VOLUNTEER_TASK_STATUS.IN_PROGRESS });
    expect(startRes.status).toBe(200);

    const completeRes = await request(app)
      .patch(`/api/volunteers/tasks/${createdTaskId}/status`)
      .set('Authorization', `Bearer ${winnerToken}`)
      .send({ status: VOLUNTEER_TASK_STATUS.COMPLETED });
    expect(completeRes.status).toBe(200);
    expect(completeRes.body.task.status).toBe(VOLUNTEER_TASK_STATUS.COMPLETED);
  });

  test('Resource inventory, low-stock status, atomic distribution, over-stock rejection, and privacy', async () => {
    const citizenDenied = await request(app)
      .get('/api/resources')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(citizenDenied.status).toBe(403);

    // Create item with qty 15, minThreshold 10 -> AVAILABLE
    const createRes = await request(app)
      .post('/api/resources')
      .set('Authorization', `Bearer ${resourceToken}`)
      .send({
        name: 'P5 Test Burn Trauma Pack',
        category: 'MEDICAL_SUPPLIES',
        quantity: 15,
        unit: 'packs',
        storageLocation: 'Coimbatore Central Depot',
        minThreshold: 10,
      });
    expect(createRes.status).toBe(201);
    expect(createRes.body.item.stockStatus).toBe(STOCK_STATUS.AVAILABLE);
    createdResourceId = createRes.body.item._id;

    // Distribute 7 -> qty becomes 8 (<= 10 -> LOW)
    const dist1 = await request(app)
      .post(`/api/resources/${createdResourceId}/distribute`)
      .set('Authorization', `Bearer ${resourceToken}`)
      .send({
        quantity: 7,
        destination: 'Peelamedu Staging Post',
        relatedEmergency: existingEmergencyId,
        notes: 'P5 test distribution',
      });
    expect(dist1.status).toBe(200);
    expect(dist1.body.item.quantity).toBe(8);
    expect(dist1.body.item.stockStatus).toBe(STOCK_STATUS.LOW);

    // Low-stock endpoint includes the item
    const lowStockRes = await request(app)
      .get('/api/resources/low-stock')
      .set('Authorization', `Bearer ${resourceToken}`);
    expect(lowStockRes.status).toBe(200);
    expect(lowStockRes.body.items.some((i) => i._id === createdResourceId)).toBe(
      true
    );

    // Reject over-stock distribution (requesting 10 when only 8 available)
    const overDist = await request(app)
      .post(`/api/resources/${createdResourceId}/distribute`)
      .set('Authorization', `Bearer ${resourceToken}`)
      .send({
        quantity: 10,
        destination: 'Gandhipuram Post',
      });
    expect(overDist.status).toBe(409);

    // Concurrent distribution of 5 and 5 when only 8 remain -> strictly one 200 and one 409
    const [c1, c2] = await Promise.all([
      request(app)
        .post(`/api/resources/${createdResourceId}/distribute`)
        .set('Authorization', `Bearer ${resourceToken}`)
        .send({ quantity: 5, destination: 'Site A' }),
      request(app)
        .post(`/api/resources/${createdResourceId}/distribute`)
        .set('Authorization', `Bearer ${resourceToken}`)
        .send({ quantity: 5, destination: 'Site B' }),
    ]);
    expect([c1.status, c2.status].sort((a, b) => a - b)).toEqual([200, 409]);

    // Distribute remaining 3 -> stockStatus becomes OUT
    const distFinal = await request(app)
      .post(`/api/resources/${createdResourceId}/distribute`)
      .set('Authorization', `Bearer ${resourceToken}`)
      .send({ quantity: 3, destination: 'Site C' });
    expect(distFinal.status).toBe(200);
    expect(distFinal.body.item.quantity).toBe(0);
    expect(distFinal.body.item.stockStatus).toBe(STOCK_STATUS.OUT);

    // Transaction history omits citizen/patient personal details on relatedEmergency
    const txRes = await request(app)
      .get(`/api/resources/transactions?itemId=${createdResourceId}`)
      .set('Authorization', `Bearer ${resourceToken}`);
    expect(txRes.status).toBe(200);
    const emergencyTx = txRes.body.items.find((t) => t.relatedEmergency);
    expect(emergencyTx).toBeTruthy();
    expect(emergencyTx.relatedEmergency.requestId).toBeTruthy();
    expect(emergencyTx.relatedEmergency.reportedBy).toBeUndefined();
    expect(emergencyTx.relatedEmergency.contactPhone).toBeUndefined();
    expect(emergencyTx.relatedEmergency.description).toBeUndefined();
  });
});
