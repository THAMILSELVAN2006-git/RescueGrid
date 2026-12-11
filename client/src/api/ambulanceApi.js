import api from './axiosInstance';

export const ambulanceApi = {
  list: (params) => api.get('/ambulances', { params }).then((r) => r.data),
  me: () => api.get('/ambulances/me').then((r) => r.data),
  updateStatus: (id, data) =>
    api.patch(`/ambulances/${id}/status`, data).then((r) => r.data),
  updateLocation: (id, data) =>
    api.patch(`/ambulances/${id}/location`, data).then((r) => r.data),
};
