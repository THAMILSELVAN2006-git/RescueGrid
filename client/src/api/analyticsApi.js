import api from './axiosInstance';

export const analyticsApi = {
  summary: (params) =>
    api.get('/analytics/summary', { params }).then((r) => r.data),
  byDistrict: (params) =>
    api.get('/analytics/by-district', { params }).then((r) => r.data),
  byCategory: (params) =>
    api.get('/analytics/by-category', { params }).then((r) => r.data),
  assignmentStatus: (params) =>
    api.get('/analytics/assignment-status', { params }).then((r) => r.data),
  resourceUtilization: (params) =>
    api.get('/analytics/resource-utilization', { params }).then((r) => r.data),
  exportCsvBlob: (params) =>
    api
      .get('/analytics/export.csv', { params, responseType: 'blob' })
      .then((r) => r.data),
};
