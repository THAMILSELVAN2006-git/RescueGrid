import api from './axiosInstance';

export const emergencyApi = {
  create: (formData) =>
    api
      .post('/emergencies', formData, {
        headers:
          formData instanceof FormData
            ? { 'Content-Type': 'multipart/form-data' }
            : undefined,
      })
      .then((r) => r.data),
  list: (params) => api.get('/emergencies', { params }).then((r) => r.data),
  mine: (params) => api.get('/emergencies/mine', { params }).then((r) => r.data),
  getById: (id) => api.get(`/emergencies/${id}`).then((r) => r.data),
  getSuggestions: (id) =>
    api.get(`/emergencies/${id}/suggestions`).then((r) => r.data),
  verify: (id, data) =>
    api.patch(`/emergencies/${id}/verify`, data).then((r) => r.data),
  reject: (id, data) =>
    api.patch(`/emergencies/${id}/reject`, data).then((r) => r.data),
  updatePriority: (id, data) =>
    api.patch(`/emergencies/${id}/priority`, data).then((r) => r.data),
  updateStatus: (id, data) =>
    api.patch(`/emergencies/${id}/status`, data).then((r) => r.data),
  addNote: (id, data) =>
    api.post(`/emergencies/${id}/notes`, data).then((r) => r.data),
};
