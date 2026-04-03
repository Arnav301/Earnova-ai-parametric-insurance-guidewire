require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { initTriggers } = require('./jobs/parametricTrigger');

const app = express();

// Middleware
app.use(express.json());
app.use(cors());
app.use(helmet());
app.use(morgan('dev'));

// Route files
const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const policyRoutes = require('./routes/policyRoutes');
const claimRoutes = require('./routes/claimRoutes');

// Mount routers
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/profile', profileRoutes);
app.use('/api/v1/policies', policyRoutes);
app.use('/api/v1/claims', claimRoutes);

// Dev route for testing triggers directly
app.post('/api/v1/dev/trigger', async (req, res) => {
    try {
        const { runTriggerChecks } = require('./jobs/parametricTrigger');
        await runTriggerChecks();
        res.json({ success: true, message: 'Trigger checks executed' });
    } catch (e) {
        res.status(500).json({ success: false, error: e.message });
    }
});

// Basic Route
app.get('/', (req, res) => {
    res.json({ message: 'Welcome to Earnova API' });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error("SERVER ERROR DEBUG:", err);
    res.status(500).json({ success: false, message: err.message || 'Server Error' });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`);
    
    // Automatically start background jobs when server starts
    initTriggers();
});
