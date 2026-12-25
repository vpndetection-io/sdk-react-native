// Runs the app `scripts/ci-app.sh` made, built for the iOS simulator, and is the backend it asks: the
// phone's signals have to arrive in the right shape, and the answer has to reach the app.
//
//   node scripts/ci-ios-run.mjs <CiApp.app>

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import { join } from 'node:path';

const PORT = 8787;
const WAIT_MS = 180_000;

const app = process.argv[2];
if (!app) {
    console.error('usage: node scripts/ci-ios-run.mjs <CiApp.app>');
    process.exit(2);
}
await main(app);

async function main(app) {
    const requests = {};
    const server = await listen(requests);
    const device = newestIphone();
    console.log(`running on ${device.name}, ${device.runtime}`);
    simctl('bootstatus', device.udid, '-b');
    simctl('install', device.udid, app);
    simctl('launch', device.udid, bundleId(app));

    const end = Date.now() + WAIT_MS;
    while (!requests['/seen'] && Date.now() < end) {
        await new Promise((resolve) => setTimeout(resolve, 500));
    }
    server.close();
    console.log(JSON.stringify(requests, null, 2));
    checkRequests(requests);
    console.log('ok');
}

async function listen(requests) {
    const server = createServer((req, res) => {
        let body = '';
        req.on('data', (chunk) => (body += chunk));
        req.on('end', () => {
            requests[req.url] = { method: req.method, agent: req.headers['user-agent'], body: JSON.parse(body) };
            res.setHeader('Content-Type', 'application/json');
            res.end('{"action":"ask"}');
        });
    });
    await new Promise((resolve) => server.listen(PORT, resolve));
    return server;
}

function checkRequests(requests) {
    const check = requests['/check'];
    assert.ok(check, 'the signals never arrived');
    assert.equal(check.method, 'POST');
    assert.match(check.agent, /^vpndetection-react-native\/\d/);
    assert.equal(check.body.sdk.name, 'vpndetection-react-native');
    const signals = check.body.signals;
    assert.deepEqual(Object.keys(signals).sort(), ['interfaces', 'on_vpn', 'proxy', 'tunnel_interfaces']);
    assert.ok(signals.interfaces.includes('lo0'), 'the system lists its interfaces');
    assert.ok(Array.isArray(signals.tunnel_interfaces), 'the system names its scoped interfaces');
    assert.equal(typeof signals.on_vpn, 'boolean');

    assert.ok(requests['/seen'], 'the answer never reached the app');
    const seen = requests['/seen'].body;
    assert.deepEqual(seen.signals, check.body);
    assert.deepEqual(seen.answer, { ok: true, action: 'ask', body: { action: 'ask' } });
}

function bundleId(app) {
    const plist = join(app, 'Info.plist');
    return execFileSync('plutil', ['-extract', 'CFBundleIdentifier', 'raw', plist], { encoding: 'utf8' }).trim();
}

function newestIphone() {
    const { devices } = JSON.parse(simctl('list', 'devices', 'available', '--json'));
    const phones = Object.entries(devices)
        .filter(([runtime]) => runtime.includes('.iOS-'))
        .flatMap(([runtime, list]) => list.map((d) => ({ ...d, runtime: runtime.split('.').pop() })))
        .filter((d) => d.name.startsWith('iPhone'))
        .sort((a, b) => a.runtime.localeCompare(b.runtime, 'en', { numeric: true }));
    assert.ok(phones.length > 0, 'this Mac has no iPhone simulator');
    return phones.at(-1);
}

function simctl(...args) {
    return execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8' });
}
