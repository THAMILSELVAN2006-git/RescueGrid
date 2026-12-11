const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');
const { authorize } = require('../src/middleware/auth');
const {
  User,
  Hospital,
  Ambulance,
  Volunteer,
  Notification,
  AuditLog,
} = require('../src/models');
const { ROLES, VERIFICATION_STATUS } = require('../src/utils/constants');

describe('Phase 2 - Auth, Onboarding, RBAC & Audit Logging', () => {
  const testEmails = [
    'test.citizen.p2@rescuegrid.in',
    'test.hospital.p2@rescuegrid.in',
    'test.volunteer.p2@rescuegrid.in',
    'test.ambulance.p2@rescuegrid.in',
  ];

  let adminToken;
  let citizenToken;

  beforeAll(async () => {
    await connectDB();
    // Clean up any leftover test records from previous interrupted runs
    const existingUsers = await User.find({ email: { $in: testEmails } }).select('_id');
    const existingIds = existingUsers.map((u) => u._id);
    if (existingIds.length) {
      await Hospital.deleteMany({ owner: { $in: existingIds } });
      await Ambulance.deleteMany({ owner: { $in: existingIds } });
      await Volunteer.deleteMany({ user: { $in: existingIds } });
      await Notification.deleteMany({ user: { $in: existingIds } });
      await User.deleteMany({ _id: { $in: existingIds } });
    }

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@rescuegrid.in',
      password: 'Password@123',
    });
    expect(adminLogin.status).toBe(200);
    adminToken = adminLogin.body.token;
  });

  afterAll(async () => {
    const users = await User.find({ email: { $in: testEmails } }).select('_id');
    const ids = users.map((u) => u._id);
    if (ids.length) {
      await Hospital.deleteMany({ owner: { $in: ids } });
      await Ambulance.deleteMany({ owner: { $in: ids } });
      await Volunteer.deleteMany({ user: { $in: ids } });
      await Notification.deleteMany({ user: { $in: ids } });
      await User.deleteMany({ _id: { $in: ids } });
    }
    await disconnectDB();
  });

  test('Public register rejects non-CITIZEN role escalation', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Rogue Admin',
      email: 'test.citizen.p2@rescuegrid.in',
      phone: '+91-90000-00001',
      password: 'Password@123',
      role: ROLES.ADMIN,
    });
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  test('Public register creates CITIZEN without returning passwordHash and logs audit', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Test Citizen P2',
      email: 'test.citizen.p2@rescuegrid.in',
      phone: '+91-90000-00001',
      password: 'Password@123',
      district: 'Coimbatore',
      address: 'RS Puram, Coimbatore',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.role).toBe(ROLES.CITIZEN);
    expect(res.body.user.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);
    expect(res.body.user.passwordHash).toBeUndefined();

    citizenToken = res.body.token;

    const audit = await AuditLog.findOne({
      action: 'CITIZEN_REGISTERED',
      entityId: String(res.body.user._id),
    });
    expect(audit).toBeTruthy();
  });

  test('Login rejects invalid password with 401 and logs LOGIN_FAILED', async () => {
    const res = await request(app).post('/api/auth/login').send({
      email: 'test.citizen.p2@rescuegrid.in',
      password: 'WrongPassword1',
    });
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);

    const failedAudit = await AuditLog.findOne({
      action: 'LOGIN_FAILED',
      'metadata.email': 'test.citizen.p2@rescuegrid.in',
    }).sort({ createdAt: -1 });
    expect(failedAudit).toBeTruthy();
  });

  test('GET /api/auth/me requires JWT and returns current user', async () => {
    const unauth = await request(app).get('/api/auth/me');
    expect(unauth.status).toBe(401);

    const authed = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(authed.status).toBe(200);
    expect(authed.body.user.email).toBe('test.citizen.p2@rescuegrid.in');
    expect(authed.body.user.passwordHash).toBeUndefined();
  });

  test('RBAC denies unauthenticated and non-ADMIN access to /api/users', async () => {
    const noAuth = await request(app).get('/api/users');
    expect(noAuth.status).toBe(401);

    const citizenDenied = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(citizenDenied.status).toBe(403);

    const hospLogin = await request(app).post('/api/auth/login').send({
      email: 'hospital1@rescuegrid.in',
      password: 'Password@123',
    });
    const hospDenied = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${hospLogin.body.token}`);
    expect(hospDenied.status).toBe(403);
  });

  test('Hospital onboarding creates PENDING user & Hospital, blocks operational access until Admin verifies', async () => {
    const onboardRes = await request(app)
      .post('/api/auth/onboarding-request')
      .send({
        name: 'Kovai Care Admin',
        email: 'test.hospital.p2@rescuegrid.in',
        phone: '+91-90000-00002',
        password: 'Password@123',
        role: ROLES.HOSPITAL,
        district: 'Coimbatore',
        address: 'Trichy Road, Coimbatore',
        organizationName: 'Kovai Care Demo Hospital',
        registrationNumber: 'TN-HOSP-TEST-P2',
        totalBeds: 100,
        availableBeds: 20,
        icuAvailable: 5,
        emergencyBeds: 8,
      });

    expect(onboardRes.status).toBe(201);
    expect(onboardRes.body.user.verificationStatus).toBe(VERIFICATION_STATUS.PENDING);
    expect(onboardRes.body.user.organizationModel).toBe('Hospital');
    expect(onboardRes.body.user.organizationRef.verificationStatus).toBe(
      VERIFICATION_STATUS.PENDING
    );

    const pendingUserId = onboardRes.body.user._id;

    // Pending user can log in to check /me status, but authorize() blocks operational routes
    const pendingLogin = await request(app).post('/api/auth/login').send({
      email: 'test.hospital.p2@rescuegrid.in',
      password: 'Password@123',
    });
    expect(pendingLogin.status).toBe(200);
    const pendingToken = pendingLogin.body.token;

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${pendingToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.verificationStatus).toBe(VERIFICATION_STATUS.PENDING);

    // Direct authorize() check for PENDING & REJECTED users
    const nextMock = jest.fn();
    authorize(ROLES.HOSPITAL)(
      { user: { role: ROLES.HOSPITAL, verificationStatus: VERIFICATION_STATUS.PENDING } },
      {},
      nextMock
    );
    expect(nextMock).toHaveBeenCalledTimes(1);
    expect(nextMock.mock.calls[0][0].statusCode).toBe(403);

    const nextRejected = jest.fn();
    authorize(ROLES.HOSPITAL)(
      { user: { role: ROLES.HOSPITAL, verificationStatus: VERIFICATION_STATUS.REJECTED } },
      {},
      nextRejected
    );
    expect(nextRejected.mock.calls[0][0].statusCode).toBe(403);

    // Citizen cannot verify organization
    const citizenVerifyAttempt = await request(app)
      .patch(`/api/users/${pendingUserId}/verify`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({ verificationStatus: VERIFICATION_STATUS.VERIFIED });
    expect(citizenVerifyAttempt.status).toBe(403);

    // Admin verifies the organization
    const adminVerify = await request(app)
      .patch(`/api/users/${pendingUserId}/verify`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ verificationStatus: VERIFICATION_STATUS.VERIFIED });

    expect(adminVerify.status).toBe(200);
    expect(adminVerify.body.user.verificationStatus).toBe(VERIFICATION_STATUS.VERIFIED);
    expect(adminVerify.body.user.organizationRef.verificationStatus).toBe(
      VERIFICATION_STATUS.VERIFIED
    );

    const userNotif = await Notification.findOne({
      user: pendingUserId,
      title: 'Organization Account Verified',
    });
    expect(userNotif).toBeTruthy();

    const verifyAudit = await AuditLog.findOne({
      action: 'USER_ORG_VERIFIED',
      entityId: String(pendingUserId),
    });
    expect(verifyAudit).toBeTruthy();
  });

  test('Admin deactivation blocks login and JWT usage', async () => {
    const citizen = await User.findOne({ email: 'test.citizen.p2@rescuegrid.in' });

    const deactivate = await request(app)
      .patch(`/api/users/${citizen._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(deactivate.status).toBe(200);
    expect(deactivate.body.user.isActive).toBe(false);

    const blockedMe = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(blockedMe.status).toBe(403);

    const blockedLogin = await request(app).post('/api/auth/login').send({
      email: 'test.citizen.p2@rescuegrid.in',
      password: 'Password@123',
    });
    expect(blockedLogin.status).toBe(403);
  });

  test('Admin cannot deactivate own account', async () => {
    const admin = await User.findOne({ email: 'admin@rescuegrid.in' });
    const res = await request(app)
      .patch(`/api/users/${admin._id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: false });
    expect(res.status).toBe(400);
  });
});
