import api from './api';

const authService = {
  register: (data) => api.post('/api/auth/register', data).then((r) => r.data),
  login: (data) => api.post('/api/auth/login', data).then((r) => r.data),
  logout: () => api.post('/api/auth/logout').then((r) => r.data),
  refreshToken: () => api.post('/api/auth/refresh').then((r) => r.data),
  verifyEmail: (token) => api.post('/api/auth/verify-email', { token }).then((r) => r.data),
  forgotPassword: (email) => api.post('/api/auth/forgot-password', { email }).then((r) => r.data),
  resetPassword: (data) => api.post('/api/auth/reset-password', data).then((r) => r.data),
};

export default authService;
