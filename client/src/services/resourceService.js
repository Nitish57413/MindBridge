import api from './api';

const resourceService = {
  /**
   * Fetch all published resources.
   * @param {Object} params - Filter options (q, type, category, featured, page, limit)
   */
  getAll: async (params = {}) => {
    const response = await api.get('/api/resources', { params });
    return response.data;
  },

  /**
   * Get a single resource by ID.
   */
  getById: async (id) => {
    const response = await api.get(`/api/resources/${id}`);
    return response.data;
  }
};

export default resourceService;
