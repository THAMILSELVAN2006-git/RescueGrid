const request = require('supertest');
const { connectDB, disconnectDB } = require('../src/config/db');
const app = require('../src/app');

describe('Phase 6 - Analytics Aggregations, CSV Export & Audit Log Viewer', () => {
  let adminToken;
  let citizenToken;
  let resourceToken;

  beforeAll(async () => {
    await connectDB();

    const [adminRes, citRes, rmRes] = await Promise.all([
      request(app)
        .post('/api/auth/login')
        .send({ email: 'admin@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'citizen1@rescuegrid.in', password: 'Password@123' }),
      request(app)
        .post('/api/auth/login')
        .send({ email: 'resource@rescuegrid.in', password: 'Password@123' }),
    ]);

    adminToken = adminRes.body.token;
    citizenToken = citRes.body.token;
    resourceToken = rmRes.body.token;
  });

  afterAll(async () => {
    await disconnectDB();
  });

  test('Non-ADMIN roles are denied analytics and audit log endpoints (403)', async () => {
    const citAnalytics = await request(app)
      .get('/api/analytics/summary')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(citAnalytics.status).toBe(403);

    const rmAnalytics = await request(app)
      .get('/api/analytics/resource-utilization')
      .set('Authorization', `Bearer ${resourceToken}`);
    expect(rmAnalytics.status).toBe(403);

    const citAudit = await request(app)
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(citAudit.status).toBe(403);
  });

  test('Analytics summary, by-district, by-category, assignment-status, and resource-utilization return aggregations', async () => {
    const [sumRes, distRes, catRes, assignRes, resUtil] = await Promise.all([
      request(app)
        .get('/api/analytics/summary')
        .set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .get('/api/analytics/by-district')
        .set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .get('/api/analytics/by-category')
        .set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .get('/api/analytics/assignment-status')
        .set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .get('/api/analytics/resource-utilization')
        .set('Authorization', `Bearer ${adminToken}`),
    ]);

    expect(sumRes.status).toBe(200);
    expect(sumRes.body.summary.totalEmergencies).toBeGreaterThanOrEqual(8);
    expect(sumRes.body.summary.staleHospitals).toBeGreaterThanOrEqual(1);
    expect(sumRes.body.summary.lowStockCount).toBeGreaterThanOrEqual(1);

    expect(distRes.status).toBe(200);
    expect(distRes.body.items.some((d) => d.district === 'Coimbatore')).toBe(true);

    expect(catRes.status).toBe(200);
    expect(catRes.body.items.length).toBeGreaterThanOrEqual(1);

    expect(assignRes.status).toBe(200);
    expect(assignRes.body.ambulances.length).toBeGreaterThanOrEqual(1);

    expect(resUtil.status).toBe(200);
    expect(resUtil.body.byTransactionType.length).toBeGreaterThanOrEqual(1);
    expect(resUtil.body.stockBreakdown.length).toBeGreaterThanOrEqual(1);
  });

  test('CSV export returns text/csv attachment and writes audit log', async () => {
    const res = await request(app)
      .get('/api/analytics/export.csv')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.headers['content-disposition']).toMatch(/rescuegrid-emergencies-report\.csv/);
    expect(res.text).toContain('Request ID,Category,Priority,Status,District');
    expect(res.text).toContain('RG-');
  });

  test('Audit logs endpoint supports filtering/pagination and exposes no update/delete routes', async () => {
    const listRes = await request(app)
      .get('/api/audit-logs?action=ANALYTICS_CSV_EXPORTED&limit=10')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.items.length).toBeGreaterThanOrEqual(1);
    expect(listRes.body.items[0].action).toBe('ANALYTICS_CSV_EXPORTED');

    const deleteRes = await request(app)
      .delete('/api/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(deleteRes.status).toBe(404);
  });
});
