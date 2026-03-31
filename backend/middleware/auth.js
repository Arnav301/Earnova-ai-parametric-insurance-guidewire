const supabase = require('../config/supabase');

// Protect routes
exports.protect = async (req, res, next) => {
    let token;

    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
        return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
    }

    try {
        // Verify token with Supabase Auth
        const { data: { user }, error } = await supabase.auth.getUser(token);

        if (error || !user) {
            return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
        }

        // Create a fresh admin client for DB selects to bypass RLS issues
        const { createClient } = require('@supabase/supabase-js');
        const adminSupabase = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY);

        // Get additional user info from public database schema
        const { data: dbUser, error: dbError } = await adminSupabase
            .from('users')
            .select('*')
            .eq('id', user.id)
            .single();

        if (dbError) {
            return res.status(401).json({ success: false, message: 'User profile not found' });
        }

        req.user = dbUser; // attach Supabase user from our DB
        next();
    } catch (err) {
        return res.status(401).json({ success: false, message: 'Not authorized to access this route' });
    }
};

// Grant access to specific roles
exports.authorize = (...roles) => {
    return (req, res, next) => {
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ success: false, message: `User role ${req.user.role} is not authorized` });
        }
        next();
    };
};
