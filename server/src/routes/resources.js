const { Router } = require('express');
const { requireAuth, requireRole } = require('../middleware/auth');
const {
  listResources, getResource,
  createResource, updateResource, deleteResource,
} = require('../controllers/resourceController');

const router = Router();

// Public read (no auth required for browsing resources)
router.get('/',    listResources);
router.get('/:id', getResource);

// Admin CRUD
router.use(requireAuth);
router.post('/',    requireRole('admin'), createResource);
router.put('/:id',  requireRole('admin'), updateResource);
router.delete('/:id', requireRole('admin'), deleteResource);

module.exports = router;
