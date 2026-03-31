const axios = require('axios');

// Using AQICN (World Air Quality Index) API
exports.getAqiForZone = async (zone) => {
    const apiKey = process.env.AQICN_API_KEY;
    const city = 'bangalore'; // Simplified mapping
    
    if (!apiKey || apiKey === 'your_aqicn_api_key_here') {
        console.warn('⚠️  AQICN API Key missing, returning mock AQI.');
        // Force a severe trigger for Koramangala testing
        if (zone === 'Koramangala') {
            return 450; 
        }
        return Math.floor(Math.random() * (450 - 50) + 50); // Mocks random AQI between 50 and 450
    }

    try {
        const url = `https://api.waqi.info/feed/${city}/?token=${apiKey}`;
        const response = await axios.get(url);

        if (response.data.status === 'ok') {
            return response.data.data.aqi;
        }

        return 0;
    } catch (error) {
        console.error(`❌ Error fetching AQI for zone ${zone}:`, error.message);
        return 0;
    }
};
