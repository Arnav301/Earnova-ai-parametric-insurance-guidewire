const express = require('express');
const { upsertProfile, getProfile } = require('../controllers/profileController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.post('/', protect, upsertProfile);
router.get('/', protect, getProfile);

module.exports = router;
