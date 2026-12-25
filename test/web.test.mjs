import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

test('the web entry answers null for every member', async () => {
    const { readDevice, RelayClient, toWire } = await import('../dist/index.web.js');
    assert.deepEqual(await readDevice(), {
        onVpn: null, proxy: null, interfaces: null, tunnelInterfaces: null,
    });
    assert.equal(typeof RelayClient, 'function');
    assert.equal(typeof toWire, 'function');
});

test('the web entry and all it imports leave `react-native` alone', () => {
    const seen = new Set();
    const queue = [new URL('../dist/index.web.js', import.meta.url)];
    while (queue.length > 0) {
        const file = queue.pop();
        if (seen.has(file.href)) {
            continue;
        }
        seen.add(file.href);
        for (const [, from] of readFileSync(file, 'utf8').matchAll(/\bfrom '([^']+)'/g)) {
            assert.ok(from.startsWith('./'), `${file.pathname} imports ${from}`);
            queue.push(new URL(from, file));
        }
    }
    assert.ok(seen.size > 1);
});

test('exports sends a browser and Node to the web entry, a phone to the native one', () => {
    const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
    const entry = manifest.exports['.'];
    // Order matters: the first condition a bundler asserts wins.
    assert.deepEqual(Object.keys(entry), ['types', 'browser', 'react-native', 'node', 'default']);
    assert.equal(entry.browser, './dist/index.web.js');
    assert.equal(entry['react-native'], './dist/index.js');
    assert.equal(entry.node, './dist/index.web.js');
    assert.equal(entry.default, './dist/index.js');
});
