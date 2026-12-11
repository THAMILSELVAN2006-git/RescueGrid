import api from './axiosInstance';

export const assignmentApi = {
  create: (data) => api.post('/assignments', data).then((r) => r.data),
  list: (params) => api.get('/assignments', { params }).then((r) => r.data),
  mine: (params) => api.get('/assignments/mine', { params }).then((r) => r.data),
  accept: (id) => api.patch(`/assignments/${id}/accept`).then((r) => r.data),
  decline: (id, data) =>
    api.patch(`/assignments/${id}/decline`, data).then((r) => r.data),
  progress: (id, data) =>
    api.patch(`/assignments/${id}/progress`, data).then((r) => r.data),
};
