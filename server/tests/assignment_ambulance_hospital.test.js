const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const {
  EmergencyRequest,
  Ambulance,
  Hospital,
  Assignment,
  Notification,
  Counter,
} = require('../src/models');
const {
  EMERGENCY_CATEGORIES,
  EMERGENCY_STATUS,
  AMBULANCE_STATUS,
  ASSIGNMENT_STATUS,
  REFERRAL_STATUS,
} = require('../src/utils/constants');

describe('Phase 4 - Assignment, Ambulance & Hospital Module', () => {
  let adminToken;
  let citizenToken;
  let amb1Token;
  let amb2Token;
  let hosp1Token;
  let hosp2Token;

  let amb1Id;
  let hosp1Id;
  let hosp1OriginalCapacity;

  let submittedEmergencyId;
  let verifiedEmergency1Id;
  let verifiedEmergency2Id;
  let initialCounterSeq = 8;

  beforeAll(async () => {
    await connectDB();

    const counter = await Counter.findById(
      `emergency_request_${new Date().getUTCFullYear()}`
    );
    if (counter) initialCounterSeq = counter.seq;

    const [adminRes, citRes, a1Res, a2Res, h1Res, h2Res] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'citizen1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'ambulance1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'ambulance2@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'hospital1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'hospital2@rescuegrid.in', password: 'Password@123' }),
    ]);

    adminToken = adminRes.body.token;
    citizenToken = citRes.body.token;
    amb1Token = a1Res.body.token;
    amb2Token = a2Res.body.token;
    hosp1Token = h1Res.body.token;
    hosp2Token = h2Res.body.token;

    const amb1 = await Ambulance.findOne({ unitId: 'AMB-CBE-01' });
    amb1Id = amb1._id.toString();

    const hosp1 = await Hospital.findOne({ registrationNumber: 'TN-HOSP-CBE-001' });
    hosp1Id = hosp1._id.toString();
    hosp1OriginalCapacity = {
      capacity: { ...hosp1.capacity.toObject() },
      capacityUpdatedAt: hosp1.capacityUpdatedAt,
    };

    // Create 3 test emergencies (1 SUBMITTED, 2 VERIFIED)
    const createEm = async (desc) => {
      const res = await request(app)
        .post('/api/emergencies')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          category: EMERGENCY_CATEGORIES.ROAD_ACCIDENT,
          description: desc,
          contactPhone: '+91-98422-20001',
          district: 'Coimbatore',
          address: 'Avinashi Road, Coimbatore',
          coordinates: [76.98, 11.02],
          isLocationSimulated: true,
        });
      return res.body.emergency._id;
    };

    submittedEmergencyId = await createEm('P4 test submitted incident');
    verifiedEmergency1Id = await createEm('P4 test verified incident 1');
    verifiedEmergency2Id = await createEm('P4 test verified incident 2');

    await request(app)
      .patch(`/api/emergencies/${verifiedEmergency1Id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priority: 'HIGH' });

    await request(app)
      .patch(`/api/emergencies/${verifiedEmergency2Id}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ priority: 'CRITICAL' });
  });

  afterAll(async () => {
    const testEmIds = [
      submittedEmergencyId,
      verifiedEmergency1Id,
      verifiedEmergency2Id,
    ].filter(Boolean);

    await Assignment.deleteMany({ emergency: { $in: testEmIds } });
    await EmergencyRequest.deleteMany({ _id: { $in: testEmIds } });
    await Ambulance.findByIdAndUpdate(amb1Id, { status: AMBULANCE_STATUS.AVAILABLE });
    await Hospital.findByIdAndUpdate(hosp1Id, hosp1OriginalCapacity);
    await Notification.deleteMany({
      createdAt: { $gte: new Date(Date.now() - 120000) },
      title: {
        $regex: /^(New Emergency|New Dispatch|Incoming Referral|Referral |Assignment |RG-)/,
      },
    });
    await Counter.findByIdAndUpdate(
      `emergency_request_${new Date().getUTCFullYear()}`,
      { seq: initialCounterSeq }
    );
    await disconnectDB();
  });

  test('Cannot assign ambulance before emergency is VERIFIED (409)', async () => {
    const res = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        emergencyId: submittedEmergencyId,
        ambulanceId: amb1Id,
      });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/VERIFIED/);
  });

  test('Atomic double-booking prevention allows only one concurrent assignment for AMB-CBE-01', async () => {
    const [resA, resB] = await Promise.all([
      request(app)
        .post('/api/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          emergencyId: verifiedEmergency1Id,
          ambulanceId: amb1Id,
          hospitalId: hosp1Id,
        }),
      request(app)
        .post('/api/assignments')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          emergencyId: verifiedEmergency2Id,
          ambulanceId: amb1Id,
          hospitalId: hosp1Id,
        }),
    ]);

    const statuses = [resA.status, resB.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);

    const amb = await Ambulance.findById(amb1Id);
    expect(amb.status).toBe(AMBULANCE_STATUS.ASSIGNED);
  });

  test('Ownership checks and decline frees ambulance back to AVAILABLE & emergency to VERIFIED', async () => {
    const mineRes = await request(app)
      .get('/api/assignments/mine')
      .set('Authorization', `Bearer ${amb1Token}`);
    expect(mineRes.status).toBe(200);
    expect(mineRes.body.items.length).toBeGreaterThanOrEqual(1);

    const activeAssignment = mineRes.body.items.find(
      (a) => a.assignmentStatus === ASSIGNMENT_STATUS.ASSIGNED
    );
    expect(activeAssignment).toBeTruthy();

    // Ambulance 2 cannot decline Ambulance 1's assignment
    const crossDecline = await request(app)
      .patch(`/api/assignments/${activeAssignment._id}/decline`)
      .set('Authorization', `Bearer ${amb2Token}`)
      .send({ reason: 'Not my unit' });
    expect(crossDecline.status).toBe(403);

    // Ambulance 1 cannot manually set status AVAILABLE while active assignment exists
    const manualFreeDenied = await request(app)
      .patch(`/api/ambulances/${amb1Id}/status`)
      .set('Authorization', `Bearer ${amb1Token}`)
      .send({ status: AMBULANCE_STATUS.AVAILABLE });
    expect(manualFreeDenied.status).toBe(409);

    // Ambulance 1 declines with reason -> frees ambulance and returns emergency to VERIFIED
    const declineRes = await request(app)
      .patch(`/api/assignments/${activeAssignment._id}/decline`)
      .set('Authorization', `Bearer ${amb1Token}`)
      .send({ reason: 'Mechanical tire issue' });
    expect(declineRes.status).toBe(200);
    expect(declineRes.body.assignment.assignmentStatus).toBe(
      ASSIGNMENT_STATUS.DECLINED
    );

    const ambAfterDecline = await Ambulance.findById(amb1Id);
    expect(ambAfterDecline.status).toBe(AMBULANCE_STATUS.AVAILABLE);

    const emAfterDecline = await EmergencyRequest.findById(
      activeAssignment.emergency._id
    );
    expect(emAfterDecline.status).toBe(EMERGENCY_STATUS.VERIFIED);
  });

  test('Full assignment + hospital referral + ambulance progress lifecycle', async () => {
    // Re-assign AMB-CBE-01 + Hospital 1 to verifiedEmergency1Id
    const assignRes = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        emergencyId: verifiedEmergency1Id,
        ambulanceId: amb1Id,
        hospitalId: hosp1Id,
      });
    expect(assignRes.status).toBe(201);
    const assignmentId = assignRes.body.assignment._id;

    // Invalid jump: cannot go EN_ROUTE before ACCEPTED
    const badJump = await request(app)
      .patch(`/api/assignments/${assignmentId}/progress`)
      .set('Authorization', `Bearer ${amb1Token}`)
      .send({ status: ASSIGNMENT_STATUS.EN_ROUTE });
    expect(badJump.status).toBe(409);

    // Hospital 2 cannot respond to Hospital 1's referral
    const crossReferral = await request(app)
      .patch(`/api/referrals/${assignmentId}/respond`)
      .set('Authorization', `Bearer ${hosp2Token}`)
      .send({ status: REFERRAL_STATUS.ACCEPTED });
    expect(crossReferral.status).toBe(403);

    // Hospital 1 lists and accepts referral
    const refsRes = await request(app)
      .get('/api/hospitals/me/referrals')
      .set('Authorization', `Bearer ${hosp1Token}`);
    expect(refsRes.status).toBe(200);
    expect(refsRes.body.items.some((r) => r._id === assignmentId)).toBe(true);

    const acceptRef = await request(app)
      .patch(`/api/referrals/${assignmentId}/respond`)
      .set('Authorization', `Bearer ${hosp1Token}`)
      .send({ status: REFERRAL_STATUS.ACCEPTED });
    expect(acceptRef.status).toBe(200);
    expect(acceptRef.body.assignment.referralStatus).toBe(REFERRAL_STATUS.ACCEPTED);

    // Ambulance accepts and progresses: ACCEPTED -> EN_ROUTE -> ON_SCENE -> COMPLETED
    const acc = await request(app)
      .patch(`/api/assignments/${assignmentId}/accept`)
      .set('Authorization', `Bearer ${amb1Token}`);
    expect(acc.status).toBe(200);

    const locUpdate = await request(app)
      .patch(`/api/ambulances/${amb1Id}/location`)
      .set('Authorization', `Bearer ${amb1Token}`)
      .send({ coordinates: [76.995, 11.022], isLocationSimulated: true });
    expect(locUpdate.status).toBe(200);

    const enRoute = await request(app)
      .patch(`/api/assignments/${assignmentId}/progress`)
      .set('Authorization', `Bearer ${amb1Token}`)
      .send({ status: ASSIGNMENT_STATUS.EN_ROUTE });
    expect(enRoute.status).toBe(200);

    const emInProgress = await EmergencyRequest.findById(verifiedEmergency1Id);
    expect(emInProgress.status).toBe(EMERGENCY_STATUS.IN_PROGRESS);

    const onScene = await request(app)
      .patch(`/api/assignments/${assignmentId}/progress`)
      .set('Authorization', `Bearer ${amb1Token}`)
      .send({ status: ASSIGNMENT_STATUS.ON_SCENE });
    expect(onScene.status).toBe(200);

    const completed = await request(app)
      .patch(`/api/assignments/${assignmentId}/progress`)
      .set('Authorization', `Bearer ${amb1Token}`)
      .send({ status: ASSIGNMENT_STATUS.COMPLETED });
    expect(completed.status).toBe(200);
    expect(completed.body.assignment.assignmentStatus).toBe(
      ASSIGNMENT_STATUS.COMPLETED
    );
    expect(completed.body.assignment.referralStatus).toBe(REFERRAL_STATUS.COMPLETED);

    const ambFree = await Ambulance.findById(amb1Id);
    expect(ambFree.status).toBe(AMBULANCE_STATUS.AVAILABLE);
  });

  test('Hospital capacity update enforces validation, ownership, and updates capacityUpdatedAt', async () => {
    const meRes = await request(app)
      .get('/api/hospitals/me')
      .set('Authorization', `Bearer ${hosp1Token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.hospital.capacityUpdatedAt).toBeTruthy();

    // Hospital 2 denied updating Hospital 1
    const crossUpdate = await request(app)
      .patch(`/api/hospitals/${hosp1Id}/capacity`)
      .set('Authorization', `Bearer ${hosp2Token}`)
      .send({ availableBeds: 10 });
    expect(crossUpdate.status).toBe(403);

    // availableBeds > totalBeds rejected
    const invalidBeds = await request(app)
      .patch(`/api/hospitals/${hosp1Id}/capacity`)
      .set('Authorization', `Bearer ${hosp1Token}`)
      .send({ totalBeds: 50, availableBeds: 60 });
    expect(invalidBeds.status).toBe(400);

    const validUpdate = await request(app)
      .patch(`/api/hospitals/${hosp1Id}/capacity`)
      .set('Authorization', `Bearer ${hosp1Token}`)
      .send({
        totalBeds: 300,
        availableBeds: 45,
        icuAvailable: 9,
        emergencyBeds: 14,
      });
    expect(validUpdate.status).toBe(200);
    expect(validUpdate.body.hospital.capacity.availableBeds).toBe(45);
    expect(validUpdate.body.hospital.isCapacityStale).toBe(false);
  });
});
