const webpush = require('web-push');

function config() {
    const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT } = process.env;
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) throw new Error('Supabase server environment is not configured.');
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY || !VAPID_SUBJECT) throw new Error('VAPID environment is not configured.');
    webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
    return { url: SUPABASE_URL.replace(/\/$/, ''), key: SUPABASE_SERVICE_ROLE_KEY };
}

async function db(path, options = {}) {
    const { url, key } = config();
    const response = await fetch(`${url}/rest/v1/${path}`, { ...options, headers: { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(options.headers || {}) } });
    if (!response.ok) throw new Error(`Supabase request failed (${response.status}): ${await response.text()}`);
    return response.status === 204 ? null : response.json();
}

function json(res, status, body) { res.statusCode = status; res.setHeader('Content-Type', 'application/json'); res.setHeader('Cache-Control', 'no-store'); res.end(JSON.stringify(body)); }

async function send(subscription, payload) {
    try { await webpush.sendNotification(subscription, JSON.stringify(payload)); return true; }
    catch (error) {
        if (error.statusCode === 404 || error.statusCode === 410) {
            await db(`push_subscriptions?endpoint=eq.${encodeURIComponent(subscription.endpoint)}`, { method: 'DELETE' });
            return false;
        }
        throw error;
    }
}

module.exports = { config, db, json, send };
