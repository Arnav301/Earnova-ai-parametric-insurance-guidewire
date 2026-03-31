const supabase = require('../config/supabase');

// @desc    Register a worker/admin
// @route   POST /api/v1/auth/register
// @access  Public
exports.register = async (req, res, next) => {
    try {
        const { name, email, phone, password, role } = req.body;
        const userRole = role || 'worker';

        // 1. Sign up user in Supabase Auth
        const { data: authData, error: authError } = await supabase.auth.signUp({
            email,
            password,
        });

        if (authError) {
            return res.status(400).json({ success: false, message: authError.message });
        }

        // Create a fresh admin client for DB inserts to bypass RLS issues caused by the user session
        const { createClient } = require('@supabase/supabase-js');
        const adminSupabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

        // 2. Add full profile to public.users table using admin privileges
        const { data: userData, error: dbError } = await adminSupabase
            .from('users')
            .insert([{
                id: authData.user.id, // linked strictly to auth.users.id
                name,
                email,
                phone,
                role: userRole,
                kyc_status: 'pending'
            }])
            .select()
            .single();

        if (dbError) {
            return res.status(400).json({ success: false, message: dbError.message });
        }

        res.status(201).json({
            success: true,
            session: authData.session,
            data: userData
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Login user
// @route   POST /api/v1/auth/login
// @access  Public
exports.login = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: 'Please provide an email and password' });
        }

        const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
            email,
            password,
        });

        if (authError) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        // Fetch user role info from public schema
        const { data: userData } = await supabase
            .from('users')
            .select('*')
            .eq('id', authData.user.id)
            .single();

        res.status(200).json({
            success: true,
            session: authData.session, // Contains the access_token (JWT)
            data: userData
        });
    } catch (error) {
        next(error);
    }
};

// @desc    Get current logged in user
// @route   GET /api/v1/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
    try {
        res.status(200).json({
            success: true,
            data: req.user
        });
    } catch (error) {
        next(error);
    }
};
