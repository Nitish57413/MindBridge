import api from './api';

const appointmentService = {
  getMine: (params = {}) =>
    api.get('/api/appointments/me', { params }).then(r => r.data),

  book: (data) =>
    api.post('/api/appointments', data).then(r => r.data),

  reschedule: (id, scheduledAt) =>
    api.put(`/api/appointments/${id}`, { scheduledAt }).then(r => r.data),

  cancel: (id, reason) =>
    api.delete(`/api/appointments/${id}`, { data: { reason } }).then(r => r.data),
};

export default appointmentService;
