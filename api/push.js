const { config, db, json } = require('./_push');

module.exports = async function handler(req, res) {
    if (req.method === 'GET' && req.query?.key === '1') {
        if (!process.env.VAPID_PUBLIC_KEY) return json(res, 503, { error: 'Push notifications are not configured.' });
        return json(res, 200, { publicKey: process.env.VAPID_PUBLIC_KEY });
    }
    if (req.method !== 'POST') return json(res, 405, { error: 'Method not allowed.' });
    try {
        config();
        const { action, subscription } = req.body || {};
        if (!subscription?.endpoint || !subscription?.keys?.p256dh || !subscription?.keys?.auth) return json(res, 400, { error: 'Invalid push subscription.' });
        const endpoint = encodeURIComponent(subscription.endpoint);
        if (action === 'status') {
            const rows = await db(`push_subscriptions?endpoint=eq.${endpoint}&select=endpoint`);
            return json(res, 200, { subscribed: rows.length > 0 });
        }
        if (action === 'unsubscribe') {
            await db(`push_subscriptions?endpoint=eq.${endpoint}`, { method: 'DELETE' });
            return json(res, 200, { ok: true });
        }
        if (action !== 'subscribe') return json(res, 400, { error: 'Unknown action.' });
        await db('push_subscriptions?on_conflict=endpoint', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ endpoint: subscription.endpoint, subscription }) });
        return json(res, 201, { ok: true });
    } catch (error) { return json(res, 500, { error: error.message }); }
};
