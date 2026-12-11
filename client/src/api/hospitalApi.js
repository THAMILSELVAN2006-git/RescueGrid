import api from './axiosInstance';

export const hospitalApi = {
  list: (params) => api.get('/hospitals', { params }).then((r) => r.data),
  me: () => api.get('/hospitals/me').then((r) => r.data),
  updateCapacity: (id, data) =>
    api.patch(`/hospitals/${id}/capacity`, data).then((r) => r.data),
  myReferrals: (params) =>
    api.get('/hospitals/me/referrals', { params }).then((r) => r.data),
  respondReferral: (assignmentId, data) =>
    api.patch(`/referrals/${assignmentId}/respond`, data).then((r) => r.data),
};
