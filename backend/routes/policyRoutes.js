const express = require('express');
const { getPlans, getQuote, purchasePolicy, getCurrentPolicy, verifyPayment } = require('../controllers/policyController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/plans', getPlans);
router.post('/quote', protect, getQuote);
router.post('/purchase', protect, purchasePolicy);
router.post('/verify', protect, verifyPayment);
router.get('/current', protect, getCurrentPolicy);

module.exports = router;
