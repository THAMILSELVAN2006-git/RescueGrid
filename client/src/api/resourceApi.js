import api from './axiosInstance';

export const resourceApi = {
  list: (params) => api.get('/resources', { params }).then((r) => r.data),
  lowStock: () => api.get('/resources/low-stock').then((r) => r.data),
  transactions: (params) =>
    api.get('/resources/transactions', { params }).then((r) => r.data),
  create: (data) => api.post('/resources', data).then((r) => r.data),
  update: (id, data) => api.patch(`/resources/${id}`, data).then((r) => r.data),
  distribute: (id, data) =>
    api.post(`/resources/${id}/distribute`, data).then((r) => r.data),
};
