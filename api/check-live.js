const { getLiveStream } = require('./youtube');
const { db, json, send } = require('./_push');

module.exports = async function handler(req, res) {
    if (req.headers.authorization !== `Bearer ${process.env.CRON_SECRET}`) return json(res, 401, { error: 'Unauthorized.' });
    try {
        const liveVideo = await getLiveStream();
        const isLive = Boolean(liveVideo);
        const transitions = await db('rpc/record_live_check', { method: 'POST', body: JSON.stringify({ p_is_live: isLive, p_video_id: liveVideo?.videoId || null }) });
        let notified = 0;
        if (transitions === true) {
            const subscribers = await db('push_subscriptions?select=subscription');
            const payload = { title: "We're LIVE now", body: 'Streams of Joy Owerri is broadcasting live. Tap to watch.', url: liveVideo.link, icon: '/assets/logo.png' };
            const results = await Promise.allSettled(subscribers.map(row => send(row.subscription, payload)));
            notified = results.filter(result => result.status === 'fulfilled' && result.value).length;
        }
        return json(res, 200, { isLive, notified });
    } catch (error) { return json(res, 500, { error: error.message }); }
};
