import api from './api';

const roomsService = {
  listRooms:  (params = {}) => api.get('/api/rooms', { params }).then(r => r.data),
  createRoom: (data)        => api.post('/api/rooms', data).then(r => r.data),
  getRoom:    (id)          => api.get(`/api/rooms/${id}`).then(r => r.data),
  joinRoom:   (id)          => api.post(`/api/rooms/${id}/join`).then(r => r.data),
  leaveRoom:  (id)          => api.post(`/api/rooms/${id}/leave`).then(r => r.data),
  getMessages:(id, p = {})  => api.get(`/api/rooms/${id}/messages`, { params: p }).then(r => r.data),
  closeRoom:  (id)          => api.put(`/api/rooms/${id}/close`).then(r => r.data),
};

export default roomsService;
