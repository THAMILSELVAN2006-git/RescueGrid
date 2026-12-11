import api from './axiosInstance';

export const userApi = {
  list: (params) => api.get('/users', { params }).then((r) => r.data),
  verify: (id, data) =>
    api.patch(`/users/${id}/verify`, data).then((r) => r.data),
  updateStatus: (id, data) =>
    api.patch(`/users/${id}/status`, data).then((r) => r.data),
};

export const notificationApi = {
  list: (params) => api.get('/notifications', { params }).then((r) => r.data),
  markRead: (id) =>
    api.patch(`/notifications/${id}/read`).then((r) => r.data),
  markAllRead: () =>
    api.patch('/notifications/read-all').then((r) => r.data),
};

export const auditApi = {
  list: (params) => api.get('/audit-logs', { params }).then((r) => r.data),
};
