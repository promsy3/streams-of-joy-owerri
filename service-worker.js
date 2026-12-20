self.addEventListener('push', event => {
    let data = {};
    try { data = event.data ? event.data.json() : {}; } catch (_) {}
    event.waitUntil(self.registration.showNotification(data.title || "We're LIVE now", {
        body: data.body || 'Streams of Joy Owerri is broadcasting live. Tap to watch.',
        icon: data.icon || '/assets/logo.png',
        badge: '/assets/logo.png',
        data: { url: data.url || '/' }
    }));
});
self.addEventListener('notificationclick', event => {
    event.notification.close();
    const destination = new URL(event.notification.data?.url || '/', self.location.origin).href;
    event.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windows => {
        const existing = windows.find(client => client.url.startsWith(self.location.origin));
        return existing ? existing.navigate(destination).then(client => client.focus()) : clients.openWindow(destination);
    }));
});
