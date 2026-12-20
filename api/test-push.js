const { db, json, send } = require('./_push');

module.exports = async function handler(req, res) {
    if (req.method !== 'POST' || !process.env.PUSH_TEST_SECRET || req.headers.authorization !== `Bearer ${process.env.PUSH_TEST_SECRET}`) return json(res, 401, { error: 'Unauthorized.' });
    try {
        const { endpoint } = req.body || {};
        if (!endpoint) return json(res, 400, { error: 'Provide the endpoint of your saved subscription.' });
        const rows = await db(`push_subscriptions?endpoint=eq.${encodeURIComponent(endpoint)}&select=subscription`);
        if (!rows.length) return json(res, 404, { error: 'That subscription was not found.' });
        await send(rows[0].subscription, { title: "We're LIVE now", body: 'Streams of Joy Owerri is broadcasting live. Tap to watch.', url: '/', icon: '/assets/logo.png' });
        return json(res, 200, { ok: true });
    } catch (error) { return json(res, 500, { error: error.message }); }
};
