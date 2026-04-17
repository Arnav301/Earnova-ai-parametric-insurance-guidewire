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
        let { policyId, claimDescription, description } = req.body;
        const textToAnalyze = claimDescription || description || '';
        const adminSupabase = getAdminSupabase();

        // 1. Verify the Policy belongs to the user and is active
        let policy;
        if (policyId && policyId !== 'placeholder-policy-id') {
            const { data, error: policyError } = await adminSupabase
                .from('policies')
                .select('*, plans(coverage_amount)')
                .eq('id', policyId)
                .eq('user_id', req.user.id)
                .single();

            if (policyError || !data) {
                return res.status(404).json({ success: false, message: 'Active policy not found for this user.' });
            }
            policy = data;
        } else {
            // Frontend fallback: Just fetch the first active policy for testing the UI
            const { data } = await adminSupabase
                .from('policies')
                .select('*, plans(coverage_amount)')
                .eq('user_id', req.user.id)
                .eq('status', 'active')
                .order('created_at', { ascending: false })
                .limit(1)
                .single();
            
            if (!data) return res.status(404).json({ success: false, message: 'You must purchase an active policy before claiming.' });
            policy = data;
        }

        // 2. Call the Python AI Microservice to analyze the free-text claim for Fraud
        let fraudScore = 0;
        let isSuspicious = false;
        let aiAnalysis = null;
        
        const aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:8000';

        try {
            console.log(`🧠 Sending claim text to NLP Microservice for fraud analysis...`);
            const aiResponse = await axios.post(`${aiServiceUrl}/api/v1/analyze-claim`, {
                claim_text: textToAnalyze
            });
            
            if (aiResponse.data && aiResponse.data.success) {
                aiAnalysis = aiResponse.data.analysis;
                isSuspicious = aiAnalysis.is_suspicious;
                fraudScore = aiAnalysis.confidence_score;
                console.log(`🎯 AI Analysis Result: Suspicious=${isSuspicious}, Confidence=${fraudScore}, Model=${aiAnalysis.model_used}`);
            }
        } catch (aiErr) {
            console.warn("⚠️ AI microservice unreachable, skipping NLP fraud check.", aiErr.message);
        }

        // 3. Determine Claim Status based on AI result
        const finalStatus = isSuspicious ? 'rejected' : 'pending';

        // 4. Insert into the claims database
        const { data: claim, error: insertError } = await adminSupabase
            .from('claims')
            .insert([{
                policy_id: policy.id,
                user_id: req.user.id,
                trigger_reason: `Manual Claim: ${textToAnalyze}`,
                payout_amount: policy.plans ? policy.plans.coverage_amount : 5000,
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
