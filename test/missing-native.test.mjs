import assert from 'node:assert/strict';
import { test } from 'node:test';

// No native module, as in Expo Go: the import must succeed and every member be null.
globalThis.nativeModules = {};
const { readDevice } = await import('../dist/index.js');

test('without the native module every member is null', async () => {
    assert.deepEqual(await readDevice(), {
        onVpn: null, proxy: null, interfaces: null, tunnelInterfaces: null,
    });
});
