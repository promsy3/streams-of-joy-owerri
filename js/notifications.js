(() => {
    const controls = [...document.querySelectorAll('[data-notify-controls]')];
    if (!controls.length) return;
    const buttons = controls.map(el => el.querySelector('[data-notify-button]')).filter(Boolean);
    const messages = controls.map(el => el.querySelector('[data-notify-message]')).filter(Boolean);
    const say = text => messages.forEach(el => { el.textContent = text; });
    const setSubscribed = subscribed => buttons.forEach(button => {
        button.textContent = subscribed ? 'You’re subscribed ✓ · Unsubscribe' : '🔔 Notify me when we go live';
        button.dataset.subscribed = String(subscribed);
    });
    const isIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const iosNeedsInstall = isIos && !standalone;

    async function refresh() {
        if (iosNeedsInstall) { say('Tap Share → Add to Home Screen, then open the app and enable notifications'); return; }
        if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
            say('Push notifications are unavailable in this browser.'); return;
        }
        try {
            const registration = await navigator.serviceWorker.register('/service-worker.js');
            const keyResponse = await fetch('/api/push?key=1');
            const { publicKey } = await keyResponse.json();
            if (!keyResponse.ok || !publicKey) throw new Error('Push notifications are not configured yet.');
            const subscription = await registration.pushManager.getSubscription();
            if (subscription) {
                const response = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status', subscription }) });
                const result = await response.json();
                setSubscribed(response.ok && result.subscribed);
            }
        } catch (error) { say(error.message); }
    }
    const base64ToBytes = value => {
        const padding = '='.repeat((4 - value.length % 4) % 4);
        return Uint8Array.from(atob((value + padding).replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    };
    buttons.forEach(button => button.addEventListener('click', async () => {
        try {
            if (button.dataset.subscribed === 'true') {
                const registration = await navigator.serviceWorker.ready;
                const subscription = await registration.pushManager.getSubscription();
                if (subscription) {
                    await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'unsubscribe', subscription }) });
                    await subscription.unsubscribe();
                }
                setSubscribed(false); say('You have been unsubscribed.'); return;
            }
            if (iosNeedsInstall) { say('Tap Share → Add to Home Screen, then open the app and enable notifications'); return; }
            const permission = await Notification.requestPermission();
            if (permission !== 'granted') throw new Error('Please allow notifications in your browser settings to subscribe.');
            const registration = await navigator.serviceWorker.register('/service-worker.js');
            const response = await fetch('/api/push?key=1');
            const { publicKey } = await response.json();
            if (!response.ok || !publicKey) throw new Error('Push notifications are not configured yet.');
            const subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64ToBytes(publicKey) });
            const saved = await fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'subscribe', subscription }) });
            if (!saved.ok) throw new Error((await saved.json()).error || 'Could not save subscription.');
            setSubscribed(true); say('We’ll notify you as soon as the stream starts.');
        } catch (error) { say(error.message || 'Unable to enable notifications.'); }
    }));
    refresh();
})();
