// Sunday calendar configuration: edit these values to match service times.
const SERVICES = [
    { label: 'First Service (Anointing session)', hour: 7, minute: 0 },
    { label: 'Second Service', hour: 8, minute: 45 },
    { label: 'Third Service', hour: 10, minute: 0 }
];
const pad = value => String(value).padStart(2, '0');

module.exports = function handler(req, res) {
    if (req.method !== 'GET') { res.statusCode = 405; return res.end('Method not allowed'); }
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() + ((7 - now.getDay()) % 7 || 7));
    const events = SERVICES.map((service, index) => {
        const date = new Date(start); date.setHours(service.hour, service.minute, 0, 0);
        const stamp = `${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}T${pad(date.getHours())}${pad(date.getMinutes())}00`;
        return `BEGIN:VEVENT\r\nUID:soj-sunday-${index}@streamsofjoyowerri.org\r\nDTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}\r\nDTSTART;TZID=Africa/Lagos:${stamp}\r\nDURATION:PT90M\r\nRRULE:FREQ=WEEKLY;BYDAY=SU\r\nSUMMARY:Streams of Joy Owerri — ${service.label}\r\nEND:VEVENT`;
    });
    const calendar = `BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Streams of Joy Owerri//Sunday Services//EN\r\nCALSCALE:GREGORIAN\r\n${events.join('\r\n')}\r\nEND:VCALENDAR\r\n`;
    res.statusCode = 200;
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="streams-of-joy-sunday-services.ics"');
    res.end(calendar);
};
