const express = require('express');
const { protect } = require('../middleware/auth');
const { submitManualClaim } = require('../controllers/claimController');

const router = express.Router();

router.post('/submit', protect, submitManualClaim);

module.exports = router;
