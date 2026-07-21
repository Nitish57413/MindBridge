import api from './api';

const checkinService = {
  create:       (data)       => api.post('/api/checkins', data).then(r => r.data),
  getMyCheckins:(params = {}) => api.get('/api/checkins/me', { params }).then(r => r.data),
  getStreak:    ()           => api.get('/api/checkins/streak/me').then(r => r.data),
  getOne:       (id)         => api.get(`/api/checkins/${id}`).then(r => r.data),
  update:       (id, data)   => api.put(`/api/checkins/${id}`, data).then(r => r.data),
  remove:       (id)         => api.delete(`/api/checkins/${id}`).then(r => r.data),
};

export default checkinService;
