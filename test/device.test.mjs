import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { beforeEach, test } from 'node:test';

const VPN = { onVpn: true, proxy: null, interfaces: ['lo', 'tun0', 'wlan0'], tunnelInterfaces: ['tun0'] };
const NOTHING = { onVpn: null, proxy: null, interfaces: null, tunnelInterfaces: null };

let answer;
globalThis.nativeModules = { VpnDetection: { readDevice: () => answer() } };
const { readDevice, toWire } = await import('../dist/index.js');

beforeEach(() => {
    answer = async () => VPN;
});

test('readDevice gives what the native module read', async () => {
    assert.deepEqual(await readDevice(), VPN);
});

test('a false and an empty list stay as they are, not null', async () => {
    const off = { onVpn: false, proxy: '10.0.0.1:8080', interfaces: [], tunnelInterfaces: [] };
    answer = async () => off;
    assert.deepEqual(await readDevice(), off);
});

test('a member the native module leaves out is null', async () => {
    for (const member of Object.keys(VPN)) {
        const rest = { ...VPN };
        delete rest[member];
        answer = async () => rest;
        assert.deepEqual(await readDevice(), { ...VPN, [member]: null }, member);
    }
});

test('a native module that rejects reads as every member null', async () => {
    answer = async () => {
        throw new Error('the OEM build threw');
    };
    assert.deepEqual(await readDevice(), NOTHING);
});

test('a native module that throws at once reads the same', async () => {
    answer = () => {
        throw new Error('no executor');
    };
    assert.deepEqual(await readDevice(), NOTHING);
});

test('toWire is the exact body, null members included', () => {
    assert.equal(
        JSON.stringify(toWire({ ...VPN, proxy: null })),
        '{"sdk":{"name":"vpndetection-react-native","version":"1.0.0"},"signals":{"on_vpn":true,'
            + '"proxy":null,"interfaces":["lo","tun0","wlan0"],"tunnel_interfaces":["tun0"]}}',
    );
    assert.equal(
        JSON.stringify(toWire(NOTHING)),
        '{"sdk":{"name":"vpndetection-react-native","version":"1.0.0"},"signals":{"on_vpn":null,'
            + '"proxy":null,"interfaces":null,"tunnel_interfaces":null}}',
    );
});

test('the version on the wire is package.json\'s', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    assert.equal(toWire(NOTHING).sdk.version, manifest.version);
});
