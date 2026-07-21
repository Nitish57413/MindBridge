import api from './api';

const counselorService = {
  list: (params = {}) =>
    api.get('/api/counselors', { params }).then(r => r.data),

  getOne: (id) =>
    api.get(`/api/counselors/${id}`).then(r => r.data),

  match: (specialties = []) =>
    api.post('/api/counselors/match', { specialties }).then(r => r.data),

  getAvailability: (id) =>
    api.get(`/api/counselors/${id}/availability`).then(r => r.data),
};

export default counselorService;
