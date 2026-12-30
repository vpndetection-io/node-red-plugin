// The VPNDetection API, on 9001. It takes one key, and a list only with a paid plan's.
import { createServer } from 'node:http';

const lookup = (ip, more = {}) => ({ ip: ip, is_bogon: false, is_vpn: false, is_relay: false, is_tor: false, is_anycast: false, relay: {}, tor: {}, location: { continent: 'NA', continent_name: 'North America', country: 'US', country_name: 'United States', timezone: 'America/Chicago', currency_code: 'USD', currency_name: 'US Dollar', currency_symbol: '$', flag_emoji: '🇺🇸', flag_unicode: 'U+1F1FA U+1F1F8' }, asn: { asn: 15169, name: 'Google LLC', domain: 'google.com', prefix: '8.8.8.0/24', country: 'US', rpki_status: 'valid' }, hostname: '', cap_reached: false, ...more });
const { is_vpn: _, ...unsaid } = lookup('45.33.32.7');
const answers = {
    '/8.8.8.8': lookup('8.8.8.8'),
    '/171.25.193.25': lookup('171.25.193.25', { is_tor: true, tor: { confidence: 'high', last_seen: '2026-12-23' } }),
    '/45.33.32.1': lookup('45.33.32.1', { is_vpn: true }),
    // A relay whose address the VPN flag is on as well, and an answer with no VPN flag in it.
    '/146.75.128.1': lookup('146.75.128.1', { is_relay: true, is_vpn: true }),
    '/45.33.32.7': unsaid,
};
const known = (ip) => (ip.startsWith('45.46.') ? lookup(ip) : answers[`/${ip}`]);
const calls = [];
let running = 0;
let most = 0;

createServer(async (req, res) => {
    const path = decodeURIComponent(req.url);
    if (path === '/calls') {
        res.end(JSON.stringify({ calls: calls, most: most }));
        return;
    }
    running++;
    most = Math.max(most, running);
    let body = '';
    for await (const chunk of req) {
        body += chunk;
    }
    await new Promise((resolve) => setTimeout(resolve, path === '/45.33.32.99' || body.includes('"45.48.') ? 60_000 : ({ '/45.47.0.2': 500, '/45.47.0.4': 900 }[path] ?? (path.startsWith('/45.41.') ? 300 : 20))));
    running--;
    calls.push({ path: path, agent: req.headers['user-agent'], body: body });
    const send = (status, answer) => res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(answer));
    if (!['Bearer free', 'Bearer paid'].includes(req.headers.authorization)) {
        send(401, { error: 'this key is not known' });
    } else if (path === '/45.33.32.98') {
        res.setHeader('retry-after', '60');
        send(429, { error: 'too many at once' });
    } else if (/^\/45\.47\.0\.[124]$/.test(path)) {
        res.setHeader('retry-after', path === '/45.47.0.2' ? '60' : '2');
        send(429, { error: 'too many at once' });
    } else if (path === '/batch' && body.includes('"45.46.0.0"')) {
        send(500, { error: 'out of order' });
    } else if (path.startsWith('/45.42.')) {
        send(500, { error: 'out of order' });
    } else if (path.startsWith('/45.43.')) {
        res.writeHead(200, { 'content-type': 'application/json' }).write('{"ip":');
    } else if (path.startsWith('/45.45.')) {
        res.writeHead(200, { 'content-type': 'text/html' }).end('<h1>We are down for maintenance</h1>');
    } else if (path === '/batch' && body.includes('45.44.0.1"')) {
        res.setHeader('retry-after', '60');
        send(429, { error: 'too many lists at once' });
    } else if (path === '/batch' && /"45\.44\.[12]\./.test(body)) {
        send(500, { error: 'out of order' });
    } else if (path === '/batch') {
        const asked = JSON.parse(body).ips;
        send(req.headers.authorization === 'Bearer paid' ? 200 : 402, req.headers.authorization === 'Bearer paid'
            ? { results: Object.fromEntries(asked.filter((ip) => known(ip)).map((ip) => [ip, known(ip)])),
                errors: Object.fromEntries(asked.filter((ip) => !known(ip)).map((ip) => [ip, { status: ip === 'nonsense' ? 400 : 500, error: 'no answer for this one' }])) }
            : { error: 'POST /batch needs a paid plan' });
    } else if (/^\/45\.4[017]\./.test(path)) {
        send(200, lookup(path.slice(1)));
    } else if (answers[path]) {
        send(200, answers[path]);
    } else {
        send(404, { error: `nothing for ${path}` });
    }
}).listen(9001);
