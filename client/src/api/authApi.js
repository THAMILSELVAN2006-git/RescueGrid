import api from './axiosInstance';

export const authApi = {
  login: (data) => api.post('/auth/login', data).then((r) => r.data),
  register: (data) => api.post('/auth/register', data).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  onboardingRequest: (data) =>
    api.post('/auth/onboarding-request', data).then((r) => r.data),
};
