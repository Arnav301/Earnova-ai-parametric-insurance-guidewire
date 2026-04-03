const supabase = require('../config/supabase');
const axios = require('axios');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const { getWeatherForZone } = require('../services/weatherService');
const { getAqiForZone } = require('../services/aqiService');
const { sendPushNotification } = require('../services/notificationService');

// Create admin client helper for bypassing RLS during development
const getAdminSupabase = () => {
    const { createClient } = require('@supabase/supabase-js');
    return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
};

// @desc    Get all active base plans
// @route   GET /api/v1/policies/plans
// @access  Public
exports.getPlans = async (req, res, next) => {
    try {
        const adminSupabase = getAdminSupabase();
        const { data: plans, error } = await adminSupabase
            .from('plans')
            .select('*')
            .eq('is_active', true);

        if (error) {
            return res.status(400).json({ success: false, message: error.message });
        }

        res.status(200).json({ success: true, count: plans.length, data: plans });
    } catch (error) {
        next(error);
    }
};

// @desc    Generate Policy Quote
// @route   POST /api/v1/policies/quote
// @access  Private
exports.getQuote = async (req, res, next) => {
    try {
        const { planId, zone } = req.body;
        const adminSupabase = getAdminSupabase();

        // Fetch plan
        const { data: plan, error: planError } = await adminSupabase
            .from('plans')
            .select('*')
            .eq('id', planId)
            .single();

        if (planError || !plan) {
            return res.status(404).json({ success: false, message: 'Plan not found' });
        }

        // Fetch user profile
        const { data: profile, error: profileError } = await adminSupabase
            .from('worker_profiles')
            .select('*')
            .eq('user_id', req.user.id)
            .single();

        if (profileError || !profile) {
            return res.status(400).json({ success: false, message: 'Please create a profile before requesting a quote' });
        }

        const targetZone = zone || profile.home_zone;

        // Fetch current weather + AQI for dynamic pricing insight
        const weather = await getWeatherForZone(targetZone) || { rainfallMm: 0, temp: 0 };
        const aqi = await getAqiForZone(targetZone) || 0;

        // Call the new Python AI Microservice to get the ML Risk Score
        let riskScore = 1.0; // Fallback
        try {
            const aiResponse = await axios.post('http://localhost:8000/api/v1/risk-score', {
                weather_data: { rainfall_mm: weather.rainfallMm, aqi: aqi },
                worker_profile: { platform: profile.platform, vehicle_type: profile.vehicle_type },
                target_zone: targetZone // Sending the zone to AI model for geographical risk pricing
            });
            
            if(aiResponse.data.success) {
                riskScore = aiResponse.data.risk_score;
                console.log(`🤖 Evaluated AI Risk Score for Zone [${targetZone}]: ${riskScore}`);
            }
        } catch (aiErr) {
            console.warn("⚠️ AI microservice unreachable, falling back to base risk score.", aiErr.message);
            // Default hardcoded logic if offline
            const riskScoreMap = { 'low': 1.0, 'medium': 1.2, 'high': 1.5, 'severe': 2.0 };
            riskScore = riskScoreMap[profile.current_risk_band || 'medium'] || 1.0;
        }
        
        let calculatedPremium = Math.round(plan.base_rate * riskScore);

        res.status(200).json({
            success: true,
            data: {
                planId: plan.id,
                planName: plan.name,
                zone: targetZone,
                riskScoreApplied: riskScore,
                calculatedPremium,
                coverageAmount: plan.coverage_amount
            }
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Create/Purchase Policy (Pending Payment)
// @route   POST /api/v1/policies/purchase
// @access  Private
exports.purchasePolicy = async (req, res, next) => {
    try {
        const { planId, calculatedPremium, riskScoreApplied, zone } = req.body;
        const adminSupabase = getAdminSupabase();

        // Ensure user doesn't already have an active policy that overlaps
        const { data: existingPolicy, error: checkError } = await adminSupabase
            .from('policies')
            .select('*')
            .eq('user_id', req.user.id)
            .eq('status', 'active')
            .gt('valid_until', new Date().toISOString())
            .maybeSingle();

        if (existingPolicy) {
            return res.status(400).json({ success: false, message: 'You already have an active policy' });
        }

        // Create Razorpay Engine Instance
        const razorpay = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID || 'rzp_test_fallback',
            key_secret: process.env.RAZORPAY_KEY_SECRET || 'secret_fallback'
        });

        // Generate Razorpay Order
        const orderOptions = {
            amount: calculatedPremium * 100, // paise to INR
            currency: "INR",
            receipt: `receipt_${req.user.id.substring(0, 8)}_${Date.now()}`
        };

        let razorpayOrder;
        
        // If we are using dummy keys, skip the real Razorpay API to prevent 401 crash during E2E testing
        if (process.env.RAZORPAY_KEY_ID === 'rzp_test_earnovamock123') {
            razorpayOrder = {
                id: `order_mock_${Math.random().toString(36).substring(2, 10)}`,
                amount: orderOptions.amount,
                currency: orderOptions.currency,
                receipt: orderOptions.receipt
            };
            console.log("⚠️ Using Mock Razorpay Order since dummy keys are present in .env");
        } else {
            razorpayOrder = await razorpay.orders.create(orderOptions);
        }

        const { data: policy, error: insertError } = await adminSupabase
            .from('policies')
            .insert([{
                user_id: req.user.id,
                plan_id: planId,
                zone: zone,
                calculated_premium: calculatedPremium,
                risk_score_applied: riskScoreApplied,
                status: 'pending_payment',
                payment_reference: razorpayOrder.id // Saving Razorpay Order ID for verification later
            }])
            .select()
            .single();

        if (insertError) {
            return res.status(400).json({ success: false, message: insertError.message });
        }

        res.status(201).json({
            success: true,
            data: policy,
            razorpayOrder: razorpayOrder
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Verify Payment & Activate Policy
// @route   POST /api/v1/policies/verify
// @access  Private
exports.verifyPayment = async (req, res, next) => {
    try {
        const { razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;
        const adminSupabase = getAdminSupabase();

        // Find the pending policy that matches this order id
        const { data: policy, error } = await adminSupabase
            .from('policies')
            .select('*')
            .eq('payment_reference', razorpayOrderId)
            .eq('user_id', req.user.id)
            .single();

        if (error || !policy) {
            return res.status(404).json({ success: false, message: 'Matching policy order not found' });
        }
        
        // 1. Ensure security by verifying the Razorpay Signature
        const key_secret = process.env.RAZORPAY_KEY_SECRET || 'secret_fallback';
        let generatedSignature = crypto
            .createHmac('sha256', key_secret)
            .update(razorpayOrderId + "|" + razorpayPaymentId)
            .digest('hex');

        if (generatedSignature !== razorpaySignature) {
            return res.status(400).json({ success: false, message: 'Payment verification failed: Invalid Signature!' });
        }

        console.log(`💳 Razorpay Payment Verified! Order: ${razorpayOrderId}, Payment: ${razorpayPaymentId}`);

        // 2. Mark the policy as ACTIVE
        const { data: updatedPolicy, error: updateError } = await adminSupabase
            .from('policies')
            .update({ 
                status: 'active',
                payment_reference: razorpayPaymentId, // Keep record of actual payment id now
                valid_until: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString() // Active for 7 days
            })
            .eq('id', policy.id)
            .select()
            .single();

        if (updateError) {
            return res.status(500).json({ success: false, message: 'Failed to activate policy' });
        }

        // Successfully paid! Send Welcome Notification.
        await sendPushNotification(
            req.user.id,
            "✅ Premium Paid!",
            "Your Earnova 24hr Policy is active. You are now protected as you work."
        );

        res.status(200).json({ success: true, data: updatedPolicy });

    } catch (error) {
        next(error);
    }
};

// @desc    Get Current Active/Pending Policy
// @route   GET /api/v1/policies/current
// @access  Private
exports.getCurrentPolicy = async (req, res, next) => {
    try {
        const adminSupabase = getAdminSupabase();
        const { data: policy, error } = await adminSupabase
            .from('policies')
            .select('*, plans(*)')
            .eq('user_id', req.user.id)
            .order('created_at', { ascending: false })
            .limit(1)
            .single();

        if (error || !policy) {
            return res.status(404).json({ success: false, message: 'No policy found' });
        }

        res.status(200).json({ success: true, data: policy });
    } catch (error) {
        next(error);
    }
};
