const supabase = require('../config/supabase');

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

        // Mock Risk Score logic 
        const riskScoreMap = { 'low': 1.0, 'medium': 1.2, 'high': 1.5, 'severe': 2.0 };
        const riskScore = riskScoreMap[profile.current_risk_band || 'medium'] || 1.0;
        
        let calculatedPremium = Math.round(plan.base_rate * riskScore);

        if (zone === 'FloodZoneA') {
            calculatedPremium *= 1.3;
        }

        res.status(200).json({
            success: true,
            data: {
                planId: plan.id,
                planName: plan.name,
                zone: zone || profile.home_zone,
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

        const mockOrderId = `order_${Math.random().toString(36).substring(2, 10)}`;

        const { data: policy, error: insertError } = await adminSupabase
            .from('policies')
            .insert([{
                user_id: req.user.id,
                plan_id: planId,
                zone: zone,
                calculated_premium: calculatedPremium,
                risk_score_applied: riskScoreApplied,
                status: 'pending_payment',
                payment_reference: mockOrderId
            }])
            .select()
            .single();

        if (insertError) {
            return res.status(400).json({ success: false, message: insertError.message });
        }

        res.status(201).json({
            success: true,
            data: policy,
            paymentGatewayOrderId: mockOrderId
        });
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
