import api from './api';

const notificationService = {
  list: (params = {}) =>
    api.get('/api/notifications', { params }).then(r => r.data),

  markRead: (id) =>
    api.put(`/api/notifications/${id}/read`).then(r => r.data),

  markAllRead: () =>
    api.put('/api/notifications/read-all').then(r => r.data),

  remove: (id) =>
    api.delete(`/api/notifications/${id}`).then(r => r.data),
};

export default notificationService;
