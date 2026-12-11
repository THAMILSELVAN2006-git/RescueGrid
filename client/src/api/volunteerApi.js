import api from './axiosInstance';

export const volunteerApi = {
  list: (params) => api.get('/volunteers', { params }).then((r) => r.data),
  me: () => api.get('/volunteers/me').then((r) => r.data),
  updateMe: (data) => api.patch('/volunteers/me', data).then((r) => r.data),
  listTasks: (params) =>
    api.get('/volunteers/tasks', { params }).then((r) => r.data),
  createTask: (data) =>
    api.post('/volunteers/tasks', data).then((r) => r.data),
  updateTaskStatus: (id, data) =>
    api.patch(`/volunteers/tasks/${id}/status`, data).then((r) => r.data),
};
