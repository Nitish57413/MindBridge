import api from './api';

const riskService = {
  getMyLatest:    ()            => api.get('/api/risk/me/latest').then(r => r.data),
  getUserHistory: (userId, p)   => api.get(`/api/risk/user/${userId}/history`, { params: p }).then(r => r.data),
  updateThresholds: (data)      => api.put('/api/risk/config/thresholds', data).then(r => r.data),
  review:         (id, data)    => api.post(`/api/risk/${id}/review`, data).then(r => r.data),
};

export default riskService;
