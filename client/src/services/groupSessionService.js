import api from './api';

const groupSessionService = {
  list: (params = {}) =>
    api.get('/api/group-sessions', { params }).then(r => r.data),

  create: (data) =>
    api.post('/api/group-sessions', data).then(r => r.data),

  book: (id) =>
    api.post(`/api/group-sessions/${id}/book`).then(r => r.data),

  cancelBooking: (id) =>
    api.delete(`/api/group-sessions/${id}/cancel-booking`).then(r => r.data),

  cancelSession: (id) =>
    api.put(`/api/group-sessions/${id}/cancel`).then(r => r.data),
};

export default groupSessionService;
