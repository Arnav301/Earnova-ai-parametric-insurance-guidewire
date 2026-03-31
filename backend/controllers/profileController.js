const supabase = require('../config/supabase');

// @desc    Create or Update Worker Profile
// @route   POST /api/v1/profile
// @access  Private
exports.upsertProfile = async (req, res, next) => {
    try {
        const { platform, vehicle_type, home_zone, lat, lng, historical_earnings_limit } = req.body;

        const profileFields = {
            user_id: req.user.id,
            platform,
            vehicle_type: vehicle_type || 'bike',
            home_zone,
            historical_earnings_limit: historical_earnings_limit || 1000,
            lat,
            lng
        };

        // Create admin client to bypass RLS
        const { createClient } = require('@supabase/supabase-js');
        const adminSupabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

        // Supabase upsert requires specifying the conflicting column
        const { data, error } = await adminSupabase
            .from('worker_profiles')
            .upsert(profileFields, { onConflict: 'user_id' })
            .select()
            .single();

        if (error) {
            return res.status(400).json({ success: false, message: error.message });
        }

        res.status(200).json({ success: true, data });
    } catch (error) {
        next(error);
    }
};

// @desc    Get Worker Profile
// @route   GET /api/v1/profile
// @access  Private
exports.getProfile = async (req, res, next) => {
    try {
        const { data: profile, error } = await supabase
            .from('worker_profiles')
            .select('*, users(name, email, phone)')
            .eq('user_id', req.user.id)
            .single();

        if (error || !profile) {
            return res.status(404).json({ success: false, message: 'There is no profile for this worker' });
        }

        res.status(200).json({ success: true, data: profile });
    } catch (error) {
        next(error);
    }
};
