const cron = require('node-cron');
const supabase = require('../config/supabase');
const { getWeatherForZone } = require('../services/weatherService');
const { getAqiForZone } = require('../services/aqiService');
const { sendPushNotification } = require('../services/notificationService');

// Define exactly what triggers an insurance payout
const PARAMETRIC_THRESHOLDS = {
    RAINFALL_MM: 50,  // Severe Rain
    AQI: 400          // Hazardous Pollution
};

const runTriggerChecks = async () => {
    console.log(`\n⏳ [${new Date().toISOString()}] Running Parametric Trigger Engine...`);

    try {
        // 1. Get all unique zones from ACTIVE policies
        const { data: activePolicies, error: policyError } = await supabase
            .from('policies')
            .select('id, user_id, zone, plans(coverage_amount)')
            .eq('status', 'active');

        if (policyError) {
            console.error('Error fetching policies for trigger evaluation:', policyError.message);
            return;
        }

        if (!activePolicies || activePolicies.length === 0) {
            console.log('ℹ️ No active policies currently. Skipping check.');
            return;
        }

        // Deduplicate zones
        const uniqueZones = [...new Set(activePolicies.map(p => p.zone))];
        console.log(`🌍 Checking conditions for zones: ${uniqueZones.join(', ')}`);

        // 2. Fetch Environmental Data per Zone
        for (const zone of uniqueZones) {
            const weather = await getWeatherForZone(zone) || { rainfallMm: 0, temp: 0 };
            const aqi = await getAqiForZone(zone) || 0;

            console.log(`✅ [${zone}] Weather - Rain: ${weather.rainfallMm}mm | AQI: ${aqi}`);

            // Save Snapshot for Dashboard & AI Training Base
            await supabase.from('environmental_snapshots').insert([{
                zone,
                rainfall_mm: weather.rainfallMm,
                aqi,
                temperature_c: weather.temp
            }]);

            // 3. Evaluate Thresholds
            const triggers = [];
            if (weather.rainfallMm >= PARAMETRIC_THRESHOLDS.RAINFALL_MM) {
                triggers.push(`Rainfall > ${PARAMETRIC_THRESHOLDS.RAINFALL_MM}mm`);
            }
            if (aqi >= PARAMETRIC_THRESHOLDS.AQI) {
                triggers.push(`AQI > ${PARAMETRIC_THRESHOLDS.AQI}`);
            }

            // 4. If Trigger meets criteria => Payout generated
            if (triggers.length > 0) {
                console.log(`💥 [TRIGGER BREACHED in ${zone}] Reasons: ${triggers.join(', ')}`);

                // Find policies bound to this zone
                const affectedPolicies = activePolicies.filter(p => p.zone === zone);
                
                for (const policy of affectedPolicies) {
                    const todayDateString = new Date().toISOString().split('T')[0];

                    // Smart Debounce: Ensure worker doesn't get paid 10 times in one day for the same event
                    const { data: existingClaims } = await supabase
                        .from('claims')
                        .select('id')
                        .eq('policy_id', policy.id)
                        .gte('created_at', todayDateString);

                    if (!existingClaims || existingClaims.length === 0) {
                        console.log(`      Generating Claim for User ID ${policy.user_id} on Policy ${policy.id}`);
                        
                        await supabase.from('claims').insert([{
                            policy_id: policy.id,
                            user_id: policy.user_id,
                            trigger_reason: triggers.join(', '),
                            payout_amount: policy.plans.coverage_amount,
                            status: 'pending' // Moves to Fraud Checker before 'paid'
                        }]);

                        // Send Instant Alert directly to Worker's screen when auto-claim runs!
                        await sendPushNotification(
                            policy.user_id,
                            '🚨 Critical Weather Detected!',
                            `We detected bad weather in ${zone}. Escrow has securely auto-generated a ₹${policy.plans.coverage_amount} claim for your account!`,
                            { policy_id: policy.id, amount: String(policy.plans.coverage_amount) }
                        );
                    } else {
                        console.log(`      Claim already filed today for Policy ${policy.id}, skipping deduction.`);
                    }
                }
            } else {
                console.log(`🌿 No threshold breaches in ${zone}. Workers are safe.`);
            }
        }
    } catch (err) {
        console.error('Critical Error in Trigger Engine:', err.message);
    }
};

const initTriggers = () => {
    // Schedule check every 30 minutes in production: '*/30 * * * *'
    // For Hackathon dev mode, let's run it every 5 minutes to see it live
    cron.schedule('*/5 * * * *', runTriggerChecks);
    console.log('🤖 Parametric Trigger Engine Initialized.');
};

module.exports = { initTriggers, runTriggerChecks };
