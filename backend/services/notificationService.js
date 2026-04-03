const admin = require('firebase-admin');

let isFirebaseConfigured = false;

try {
    const serviceAccountKey = process.env.FIREBASE_SERVICE_ACCOUNT_KEY;
    if (serviceAccountKey) {
        admin.initializeApp({
            credential: admin.credential.cert(JSON.parse(serviceAccountKey))
        });
        isFirebaseConfigured = true;
        console.log("🔥 Firebase Admin Initialized successfully.");
    }
} catch (e) {
    console.warn("⚠️  Firebase Service Account Key missing or invalid. Running Push Notifications in Mock Mode.");
}

/**
 * Send a Push Notification via Firebase Cloud Messaging (FCM)
 * @param {string} userId - The Supabase UUID of the user to notify
 * @param {string} title - Notification Title
 * @param {string} body - Notification Body text
 * @param {object} extraData - Optional custom key/value data (e.g. for deep linking)
 */
exports.sendPushNotification = async (userId, title, body, extraData = {}) => {
    // We log it so you can physically see the notification hit the console even without a frontend app built yet!
    console.log(`\n📲 [PUSH NOTIFICATION -> User ${userId}]:`);
    console.log(`   🔔 Title: ${title}`);
    console.log(`   💬 Body:  ${body}\n`);

    if (!isFirebaseConfigured) {
        // Mock success if no project keys are tied
        return { success: true, mock: true, message: "Mock push notification processed." };
    }

    try {
        // In a strictly production app, you would fetch their actual device token (FCM Token) right here
        // e.g., const user = await supabase.from('users').select('fcm_token').eq('id', userId).single();
        const dummyDeviceToken = 'dummy_fcm_token_device_xyz123';

        const message = {
            notification: { title, body },
            data: extraData,
            token: dummyDeviceToken
        };

        const response = await admin.messaging().send(message);
        return { success: true, messageId: response };
    } catch (error) {
        console.error('Error sending Firebase push notification:', error.message);
        return { success: false, message: error.message };
    }
};
