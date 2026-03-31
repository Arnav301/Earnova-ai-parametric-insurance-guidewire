const axios = require('axios');

// Using OpenWeatherMap Current Weather Data API
exports.getWeatherForZone = async (zone) => {
    const apiKey = process.env.OPENWEATHERMAP_API_KEY;
    
    // For real production we would map 'zone' to latitude/longitude coordinates.
    // For now, we will assume standard mapping or default to Bangalore.
    const city = 'Bangalore,IN'; 
    
    // Safety check if API key is not yet set
    if (!apiKey || apiKey === 'your_openweathermap_api_key_here') {
        console.warn('⚠️  OpenWeatherMap API Key missing, returning mock data.');
        // Force a severe trigger for Koramangala testing
        if (zone === 'Koramangala') {
            return { rainfallMm: 60, temp: 30 }; 
        }
        return { rainfallMm: Math.random() > 0.8 ? 55 : 0, temp: 32 };
    }

    try {
        const url = `https://api.openweathermap.org/data/2.5/weather?q=${city}&appid=${apiKey}&units=metric`;
        const response = await axios.get(url);
        const data = response.data;
        
        // Rain is returned occasionally, defaults to 0
        const rainfallMm = (data.rain && data.rain['1h']) ? data.rain['1h'] : 0;
        
        return {
            temp: data.main.temp,
            rainfallMm,
            condition: data.weather[0].main
        };
    } catch (error) {
        console.error(`❌ Error fetching weather for zone ${zone}:`, error.message);
        return { rainfallMm: 0, temp: 0 };
    }
};
