const axios = require('axios');

// Create admin client helper to bypass RLS during development
const getAdminSupabase = () => {
    const { createClient } = require('@supabase/supabase-js');
    return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);
};

// @desc    Submit a Manual Claim (with AI NLP Fraud check)
// @route   POST /api/v1/claims/submit
// @access  Private
exports.submitManualClaim = async (req, res, next) => {
    try {
        const { policyId, claimDescription } = req.body;
        const adminSupabase = getAdminSupabase();

        // 1. Verify the Policy belongs to the user and is active
        const { data: policy, error: policyError } = await adminSupabase
            .from('policies')
            .select('*, plans(coverage_amount)')
            .eq('id', policyId)
            .eq('user_id', req.user.id)
            .single();

        if (policyError || !policy) {
            return res.status(404).json({ success: false, message: 'Active policy not found for this user.' });
        }

        // 2. Call the Python AI Microservice to analyze the free-text claim for Fraud
        let fraudScore = 0;
        let isSuspicious = false;
        let aiAnalysis = null;

        try {
            console.log(`🧠 Sending claim text to NLP Microservice for fraud analysis...`);
            const aiResponse = await axios.post('http://localhost:8000/api/v1/analyze-claim', {
                claim_text: claimDescription
            });
            
            if (aiResponse.data.success) {
                aiAnalysis = aiResponse.data.analysis;
                isSuspicious = aiAnalysis.is_suspicious;
                fraudScore = aiAnalysis.confidence_score;
                console.log(`🎯 AI Analysis Result: Suspicious=${isSuspicious}, Confidence=${fraudScore}`);
            }
        } catch (aiErr) {
            console.warn("⚠️ AI microservice unreachable, skipping NLP fraud check.", aiErr.message);
        }

        // 3. Determine Claim Status based on AI result
        // If the AI flags it as suspicious (e.g., uses words like "fake", "scam"),
        // we bounce it to 'rejected' or 'under_review'. Otherwise 'pending'.
        const finalStatus = isSuspicious ? 'rejected' : 'pending';

        // 4. Insert into the claims database
        const { data: claim, error: insertError } = await adminSupabase
            .from('claims')
            .insert([{
                policy_id: policy.id,
                user_id: req.user.id,
                trigger_reason: `Manual Claim: ${claimDescription}`,
                payout_amount: policy.plans.coverage_amount,
                status: finalStatus,
                fraud_score: fraudScore
            }])
            .select()
            .single();

        if (insertError) {
            return res.status(400).json({ success: false, message: insertError.message });
        }

        res.status(201).json({
            success: true,
            data: claim,
            ai_insights: aiAnalysis
        });

    } catch (error) {
        next(error);
    }
};
