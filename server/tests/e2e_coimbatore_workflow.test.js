const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const {
  Ambulance,
  Assignment,
  AuditLog,
  Counter,
  EmergencyRequest,
  Hospital,
  Notification,
  ResourceItem,
  ResourceTransaction,
  VolunteerTask,
} = require('../src/models');
const {
  AMBULANCE_STATUS,
  ASSIGNMENT_STATUS,
  EMERGENCY_CATEGORIES,
  EMERGENCY_STATUS,
  PRIORITY_LEVELS,
  REFERRAL_STATUS,
  VOLUNTEER_SKILLS,
  VOLUNTEER_TASK_STATUS,
} = require('../src/utils/constants');

describe('Phase 10 - End-to-End 10-Step Coimbatore Accident Workflow (All 6 Roles)', () => {
  let adminToken;
  let citizenToken;
  let ambulanceToken;
  let hospitalToken;
  let volunteerToken;
  let resourceToken;

  let amb1;
  let hosp1;
  let hosp1Original;
  let traumaKitItem;
  let traumaKitOriginalQty;

  let emergencyId;
  let emergencyRequestId;
  let assignmentId;
  let volunteerTaskId;
  let distributionTxId;
  let initialCounterSeq = 8;

  beforeAll(async () => {
    await connectDB();

    const counter = await Counter.findById(
      `emergency_request_${new Date().getUTCFullYear()}`
    );
    if (counter) initialCounterSeq = counter.seq;

    const [aRes, cRes, ambRes, hRes, vRes, rRes] = await Promise.all([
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
        .send({ email: 'hospital1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'volunteer1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'resource@rescuegrid.in', password: 'Password@123' }),
    ]);

    adminToken = aRes.body.token;
    citizenToken = cRes.body.token;
    ambulanceToken = ambRes.body.token;
    hospitalToken = hRes.body.token;
    volunteerToken = vRes.body.token;
    resourceToken = rRes.body.token;

    amb1 = await Ambulance.findOne({ unitId: 'AMB-CBE-01' });
    hosp1 = await Hospital.findOne({ registrationNumber: 'TN-HOSP-CBE-001' });
    hosp1Original = {
      capacity: { ...hosp1.capacity.toObject() },
      capacityUpdatedAt: hosp1.capacityUpdatedAt,
    };

    traumaKitItem = await ResourceItem.findOne({ name: 'Trauma First-Aid Kits' });
    traumaKitOriginalQty = traumaKitItem.quantity;
  });

  afterAll(async () => {
    if (distributionTxId) {
      await ResourceTransaction.deleteOne({ _id: distributionTxId });
    }
    if (traumaKitItem) {
      await ResourceItem.findByIdAndUpdate(traumaKitItem._id, {
        quantity: traumaKitOriginalQty,
        stockStatus: ResourceItem.computeStockStatus(
          traumaKitOriginalQty,
          traumaKitItem.minThreshold
        ),
      });
    }
    if (volunteerTaskId) {
      await VolunteerTask.deleteOne({ _id: volunteerTaskId });
    }
    if (assignmentId) {
      await Assignment.deleteOne({ _id: assignmentId });
    }
    if (emergencyId) {
      await EmergencyRequest.deleteOne({ _id: emergencyId });
    }
    if (amb1) {
      await Ambulance.findByIdAndUpdate(amb1._id, {
        status: AMBULANCE_STATUS.AVAILABLE,
      });
    }
    if (hosp1 && hosp1Original) {
      await Hospital.findByIdAndUpdate(hosp1._id, hosp1Original);
    }
    await Notification.deleteMany({
      createdAt: { $gte: new Date(Date.now() - 120000) },
      title: {
        $regex: /^(New Emergency|New Dispatch|Incoming Referral|Referral |Assignment |Volunteer Task|New Volunteer|RG-)/,
      },
    });
    await Counter.findByIdAndUpdate(
      `emergency_request_${new Date().getUTCFullYear()}`,
      { seq: initialCounterSeq }
    );
    await disconnectDB();
  });

  test('Full 10-step Coimbatore accident coordination lifecycle across all 6 roles', async () => {
    // STEP 1: Citizen reports road accident in Peelamedu, Coimbatore
    const reportRes = await request(app)
      .post('/api/emergencies')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        category: EMERGENCY_CATEGORIES.ROAD_ACCIDENT,
        description:
          'E2E Coimbatore simulation: multi-car collision near Peelamedu flyover.',
        contactPhone: '+91-98422-20001',
        district: 'Coimbatore',
        address: 'Avinashi Road Flyover, Peelamedu, Coimbatore',
        landmark: 'Near Fun Republic Mall',
        coordinates: [77.0112, 11.0245],
        isLocationSimulated: true,
      });

    expect(reportRes.status).toBe(201);
    emergencyId = reportRes.body.emergency._id;
    emergencyRequestId = reportRes.body.emergency.requestId;
    expect(reportRes.body.emergency.status).toBe(EMERGENCY_STATUS.SUBMITTED);

    // STEP 2: Admin verifies emergency, sets CRITICAL priority, adds internal note
    const verifyRes = await request(app)
      .patch(`/api/emergencies/${emergencyId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        priority: PRIORITY_LEVELS.CRITICAL,
        note: 'Verified with Peelamedu caller',
      });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.emergency.status).toBe(EMERGENCY_STATUS.VERIFIED);

    const noteRes = await request(app)
      .post(`/api/emergencies/${emergencyId}/notes`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ text: 'Internal note: two casualties reported.' });
    expect(noteRes.status).toBe(201);

    // STEP 3: Admin retrieves geospatial $near suggestions
    const sugRes = await request(app)
      .get(`/api/emergencies/${emergencyId}/suggestions`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(sugRes.status).toBe(200);
    expect(sugRes.body.ambulances.some((a) => a._id === String(amb1._id))).toBe(
      true
    );
    expect(sugRes.body.hospitals.some((h) => h._id === String(hosp1._id))).toBe(
      true
    );

    // STEP 4: Admin assigns AMB-CBE-01 + PSG Demo Hospital & posts Volunteer Task
    const assignRes = await request(app)
      .post('/api/assignments')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        emergencyId,
        ambulanceId: String(amb1._id),
        hospitalId: String(hosp1._id),
        note: 'Priority trauma dispatch',
      });
    expect(assignRes.status).toBe(201);
    assignmentId = assignRes.body.assignment._id;

    const taskRes = await request(app)
      .post('/api/volunteers/tasks')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: `Perimeter & First Aid — ${emergencyRequestId}`,
        description: 'Assist arriving ambulance with crowd clearance',
        relatedEmergency: emergencyId,
        requiredSkills: [VOLUNTEER_SKILLS.FIRST_AID],
        district: 'Coimbatore',
        locationAddress: 'Avinashi Road Flyover, Peelamedu',
      });
    expect(taskRes.status).toBe(201);
    volunteerTaskId = taskRes.body.task._id;

    // STEP 5: Ambulance accepts dispatch, updates simulated location, goes EN_ROUTE
    const ambMine = await request(app)
      .get('/api/assignments/mine')
      .set('Authorization', `Bearer ${ambulanceToken}`);
    expect(ambMine.status).toBe(200);
    expect(ambMine.body.items.some((a) => a._id === assignmentId)).toBe(true);

    const accRes = await request(app)
      .patch(`/api/assignments/${assignmentId}/accept`)
      .set('Authorization', `Bearer ${ambulanceToken}`);
    expect(accRes.status).toBe(200);

    const locRes = await request(app)
      .patch(`/api/ambulances/${amb1._id}/location`)
      .set('Authorization', `Bearer ${ambulanceToken}`)
      .send({ coordinates: [76.998, 11.021], isLocationSimulated: true });
    expect(locRes.status).toBe(200);

    const enRouteRes = await request(app)
      .patch(`/api/assignments/${assignmentId}/progress`)
      .set('Authorization', `Bearer ${ambulanceToken}`)
      .send({ status: ASSIGNMENT_STATUS.EN_ROUTE });
    expect(enRouteRes.status).toBe(200);

    // STEP 6: Hospital accepts referral & updates available bed capacity
    const hospRefs = await request(app)
      .get('/api/hospitals/me/referrals')
      .set('Authorization', `Bearer ${hospitalToken}`);
    expect(hospRefs.status).toBe(200);
    expect(hospRefs.body.items.some((r) => r._id === assignmentId)).toBe(true);

    const refAccept = await request(app)
      .patch(`/api/referrals/${assignmentId}/respond`)
      .set('Authorization', `Bearer ${hospitalToken}`)
      .send({ status: REFERRAL_STATUS.ACCEPTED });
    expect(refAccept.status).toBe(200);

    const capRes = await request(app)
      .patch(`/api/hospitals/${hosp1._id}/capacity`)
      .set('Authorization', `Bearer ${hospitalToken}`)
      .send({
        totalBeds: 300,
        availableBeds: 46,
        icuAvailable: 9,
        emergencyBeds: 15,
      });
    expect(capRes.status).toBe(200);
    expect(capRes.body.hospital.isCapacityStale).toBe(false);

    // STEP 7: Volunteer accepts, starts, and completes linked task
    const volAcc = await request(app)
      .patch(`/api/volunteers/tasks/${volunteerTaskId}/status`)
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({ status: VOLUNTEER_TASK_STATUS.ACCEPTED });
    expect(volAcc.status).toBe(200);

    const volStart = await request(app)
      .patch(`/api/volunteers/tasks/${volunteerTaskId}/status`)
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({ status: VOLUNTEER_TASK_STATUS.IN_PROGRESS });
    expect(volStart.status).toBe(200);

    const volComplete = await request(app)
      .patch(`/api/volunteers/tasks/${volunteerTaskId}/status`)
      .set('Authorization', `Bearer ${volunteerToken}`)
      .send({ status: VOLUNTEER_TASK_STATUS.COMPLETED });
    expect(volComplete.status).toBe(200);

    // STEP 8: Resource Manager distributes 2 Trauma Kits (no citizen PII leaked)
    const distRes = await request(app)
      .post(`/api/resources/${traumaKitItem._id}/distribute`)
      .set('Authorization', `Bearer ${resourceToken}`)
      .send({
        quantity: 2,
        destination: 'Peelamedu Accident Site',
        relatedEmergency: emergencyId,
        notes: 'Trauma kits dispatched for E2E incident',
      });
    expect(distRes.status).toBe(200);
    expect(distRes.body.item.quantity).toBe(traumaKitOriginalQty - 2);
    distributionTxId = distRes.body.transaction._id;
    expect(distRes.body.transaction.relatedEmergency.reportedBy).toBeUndefined();
    expect(distRes.body.transaction.relatedEmergency.contactPhone).toBeUndefined();

    // STEP 9: Ambulance arrives ON_SCENE and marks assignment COMPLETED
    const onSceneRes = await request(app)
      .patch(`/api/assignments/${assignmentId}/progress`)
      .set('Authorization', `Bearer ${ambulanceToken}`)
      .send({ status: ASSIGNMENT_STATUS.ON_SCENE });
    expect(onSceneRes.status).toBe(200);

    const compRes = await request(app)
      .patch(`/api/assignments/${assignmentId}/progress`)
      .set('Authorization', `Bearer ${ambulanceToken}`)
      .send({ status: ASSIGNMENT_STATUS.COMPLETED });
    expect(compRes.status).toBe(200);

    const freedAmb = await Ambulance.findById(amb1._id);
    expect(freedAmb.status).toBe(AMBULANCE_STATUS.AVAILABLE);

    // STEP 10: Admin resolves emergency, checks audit trail, Citizen views full 6-step timeline without operatorNotes
    const resolveRes = await request(app)
      .patch(`/api/emergencies/${emergencyId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        status: EMERGENCY_STATUS.RESOLVED,
        note: 'Patients admitted at PSG Demo Hospital; scene cleared.',
      });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.emergency.status).toBe(EMERGENCY_STATUS.RESOLVED);

    const citizenTrack = await request(app)
      .get(`/api/emergencies/${emergencyId}`)
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(citizenTrack.status).toBe(200);
    expect(citizenTrack.body.emergency.status).toBe(EMERGENCY_STATUS.RESOLVED);
    expect(citizenTrack.body.emergency.operatorNotes).toBeUndefined();
    const statusesInTimeline = citizenTrack.body.emergency.timeline.map(
      (t) => t.status
    );
    expect(statusesInTimeline).toEqual(
      expect.arrayContaining([
        EMERGENCY_STATUS.SUBMITTED,
        EMERGENCY_STATUS.VERIFIED,
        EMERGENCY_STATUS.RESOURCE_ASSIGNED,
        EMERGENCY_STATUS.IN_PROGRESS,
        EMERGENCY_STATUS.RESOLVED,
      ])
    );

    const auditCount = await AuditLog.countDocuments({
      entityId: { $in: [String(emergencyId), String(assignmentId), String(volunteerTaskId)] },
    });
    expect(auditCount).toBeGreaterThanOrEqual(6);
  });
});
