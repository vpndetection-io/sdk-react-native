import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';

const { RelayClient } = await import('../dist/index.web.js');

const URL_ = 'https://api.example.com/check';
const SIGNALS = { onVpn: true, proxy: null, interfaces: ['lo'], tunnelInterfaces: ['tun0'] };
const BODY = '{"sdk":{"name":"vpndetection-react-native","version":"1.0.2"},"signals":{"on_vpn":true,'
    + '"proxy":null,"interfaces":["lo"],"tunnel_interfaces":["tun0"]}}';

const realFetch = globalThis.fetch;
let calls = [];

afterEach(() => {
    globalThis.fetch = realFetch;
    calls = [];
});

function answerWith(body, status = 200) {
    globalThis.fetch = async (url, init) => {
        calls.push({ url: url, init: init });
        return new Response(body, { status: status });
    };
}

test('send posts the exact body once, with the library\'s headers', async () => {
    answerWith('{"action":"allow"}');
    await new RelayClient(URL_).send(SIGNALS);
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, URL_);
    assert.equal(calls[0].init.method, 'POST');
    assert.equal(calls[0].init.redirect, 'manual');
    assert.equal(calls[0].init.body, BODY);
    assert.deepEqual(calls[0].init.headers, {
        'Content-Type': 'application/json; charset=utf-8',
        'Accept': 'application/json',
        'User-Agent': 'vpndetection-react-native/1.0.2',
    });
});

test('a web page leaves User-Agent to the browser', async () => {
    answerWith('{"action":"allow"}');
    globalThis.document = {};
    try {
        await new RelayClient(URL_).send(SIGNALS);
    } finally {
        delete globalThis.document;
    }
    assert.deepEqual(Object.keys(calls[0].init.headers), ['Content-Type', 'Accept']);
});

test('a worker has no document, and leaves it to the browser too', async () => {
    answerWith('{"action":"allow"}');
    globalThis.WorkerGlobalScope = class {};
    try {
        await new RelayClient(URL_).send(SIGNALS);
    } finally {
        delete globalThis.WorkerGlobalScope;
    }
    assert.deepEqual(Object.keys(calls[0].init.headers), ['Content-Type', 'Accept']);
});

test('an app whose polyfill made a document still names the library', async () => {
    answerWith('{"action":"allow"}');
    globalThis.document = {};
    Object.defineProperty(globalThis.navigator, 'product', { value: 'ReactNative', configurable: true });
    try {
        await new RelayClient(URL_).send(SIGNALS);
    } finally {
        delete globalThis.document;
        delete globalThis.navigator.product;
    }
    assert.equal(calls[0].init.headers['User-Agent'], 'vpndetection-react-native/1.0.2');
});

test('the caller\'s headers go on top, and Content-Type is not theirs to replace', async () => {
    answerWith('{"action":"allow"}');
    await new RelayClient(URL_).send(SIGNALS, {
        headers: {
            'Authorization': 'Bearer t',
            'content-type': 'text/plain',
            'CONTENT-TYPE': 'text/xml',
            'user-agent': 'app/2',
        },
    });
    assert.deepEqual(calls[0].init.headers, {
        'Content-Type': 'application/json; charset=utf-8',
        'Accept': 'application/json',
        'Authorization': 'Bearer t',
        'user-agent': 'app/2',
    });
});

test('an answer carries the action and the whole body', async () => {
    answerWith('{"action":"ask","reason":"vpn","n":1}');
    assert.deepEqual(await new RelayClient(URL_).send(SIGNALS), {
        ok: true, action: 'ask', body: { action: 'ask', reason: 'vpn', n: 1 },
    });
});

test('any 2xx with an action is an answer', async () => {
    answerWith('{"action":"allow"}', 201);
    assert.equal((await new RelayClient(URL_).send(SIGNALS)).ok, true);
});

test('a status that is not 2xx is http, a redirect included', async () => {
    for (const status of [302, 401, 500]) {
        answerWith('{"action":"allow"}', status);
        assert.deepEqual(await new RelayClient(URL_).send(SIGNALS), {
            ok: false, error: 'http', status: status, message: `the backend answered ${status}`,
        });
    }
});

test('a 503 stops the download even if the server leaves the body open', async () => {
    let canceled = false;
    answerWith(new ReadableStream({
        cancel() {
            canceled = true;
            return new Promise(() => {});
        },
    }), 503);
    const answer = await new RelayClient(URL_, { timeoutMs: 200 }).send(SIGNALS);
    assert.equal(answer.error, 'http');
    assert.equal(answer.status, 503);
    assert.equal(canceled, true);
    assert.equal(calls[0].init.signal.aborted, true);
});

test('a browser redirect with status zero explains why the code is missing', async () => {
    globalThis.fetch = async () => ({ status: 0, type: 'opaqueredirect' });
    const answer = await new RelayClient(URL_).send(SIGNALS);
    assert.equal(answer.error, 'http');
    assert.equal(answer.status, 0);
    assert.match(answer.message, /redirect/);
});

test('a 2xx without a non-empty string action is unreadable', async () => {
    const bodies = [
        '', 'allow', '<html></html>', 'null', '"allow"', '["allow"]', '{}', '{"action":""}',
        '{"action":true}', '{"action":null}', '{"Action":"allow"}', '{"action":"allow"} trailing',
    ];
    for (const body of bodies) {
        answerWith(body);
        const answer = await new RelayClient(URL_).send(SIGNALS);
        assert.equal(answer.ok, false, body);
        assert.equal(answer.error, 'unreadable', body);
        assert.equal(typeof answer.message, 'string');
    }
});

// An answer of exactly `bytes` bytes that would be fine at any length.
function padded(bytes) {
    const frame = '{"action":"allow","pad":""}';
    return frame.replace('""', `"${'a'.repeat(bytes - frame.length)}"`);
}

test('an answer of 64 KiB is read and one byte more is not', async () => {
    answerWith(padded(65_536));
    assert.equal((await new RelayClient(URL_).send(SIGNALS)).ok, true);
    answerWith(padded(65_537));
    assert.deepEqual(await new RelayClient(URL_).send(SIGNALS), {
        ok: false, error: 'unreadable', message: 'the answer is over 64 KiB',
    });
});

test('a streamed answer is canceled at the cap, not read to its end', async () => {
    let pulled = 0;
    let canceled = false;
    globalThis.fetch = async () => new Response(new ReadableStream({
        pull(controller) {
            pulled += 1;
            controller.enqueue(new Uint8Array(16_384).fill(32));
        },
        cancel() {
            canceled = true;
        },
    }));
    const answer = await new RelayClient(URL_).send(SIGNALS);
    assert.equal(answer.error, 'unreadable');
    assert.equal(canceled, true);
    assert.ok(pulled < 10, `pulled ${pulled} chunks`);
});

for (const failure of ['rejects', 'never settles']) {
    test(`an oversized reply stays unreadable when cancel ${failure}`, async () => {
        answerWith(new ReadableStream({
            start(controller) {
                controller.enqueue(new Uint8Array(65_537));
            },
            cancel() {
                if (failure === 'rejects') {
                    return Promise.reject(new Error('closed'));
                }
                return new Promise(() => {});
            },
        }));
        const answer = await new RelayClient(URL_, { timeoutMs: 200 }).send(SIGNALS);
        assert.equal(answer.error, 'unreadable');
        assert.equal(answer.message, 'the answer is over 64 KiB');
    });
}

test('a stream with bad UTF-8 is unreadable even when the action itself is intact', async () => {
    const bytes = Buffer.from('{"action":"allow","note":"café"}');
    answerWith(bytes);
    const client = new RelayClient(URL_);
    assert.equal((await client.send(SIGNALS)).body.note, 'café');
    bytes[bytes.indexOf(0xc3)] = 0xff;
    answerWith(bytes);
    assert.equal((await client.send(SIGNALS)).error, 'unreadable');
});

test('a stream still stops at the byte limit without TextDecoder', async () => {
    const decoder = globalThis.TextDecoder;
    let canceled = false;
    try {
        globalThis.TextDecoder = undefined;
        const body = new ReadableStream({
            start(controller) {
                controller.enqueue(new Uint8Array(65_537));
            },
            cancel() {
                canceled = true;
            },
        });
        globalThis.fetch = async () => ({ status: 200, body: body, text: async () => padded(65_537) });
        const answer = await new RelayClient(URL_).send(SIGNALS);
        assert.equal(answer.error, 'unreadable');
        assert.equal(canceled, true);
    } finally {
        globalThis.TextDecoder = decoder;
    }
});

for (const decode of ['with TextDecoder', 'without TextDecoder', 'with a lenient polyfill']) {
    test(`a native response uses the original UTF-8 bytes ${decode}`, async () => {
        const decoder = globalThis.TextDecoder;
        if (decode === 'without TextDecoder') {
            globalThis.TextDecoder = undefined;
        } else if (decode === 'with a lenient polyfill') {
            globalThis.TextDecoder = class extends decoder {
                constructor() {
                    super();
                }
            };
        }
        try {
            const client = new RelayClient(URL_);
            const action = 'café 中文 🌍 100% \uFFFD';
            const valid = Buffer.from(JSON.stringify({ action: action }));
            const corrupt = Buffer.from(valid);
            corrupt[corrupt.indexOf(0xf0)] = 0xff;
            const limit = Buffer.alloc(65_536, 32);
            valid.copy(limit);
            const over = Buffer.concat([limit, Buffer.from(' ')]);
            async function send(bytes) {
                globalThis.fetch = async () => ({
                    status: 200,
                    arrayBuffer: async () => Uint8Array.from(bytes).buffer,
                    text: async () => bytes.toString('utf8'),
                });
                return client.send(SIGNALS);
            }
            assert.equal((await send(limit)).action, action);
            assert.equal((await send(over)).error, 'unreadable');
            assert.equal((await send(corrupt)).error, 'unreadable');
            const bom = Buffer.from([0xef, 0xbb, 0xbf]);
            assert.equal((await send(Buffer.concat([bom, valid]))).action, action);
        } finally {
            globalThis.TextDecoder = decoder;
        }
    });
}

test('a broken download is a network error when fetch exposes bytes', async () => {
    globalThis.fetch = async () => ({
        status: 200,
        arrayBuffer: async () => {
            throw new TypeError('connection reset');
        },
        text: async () => '{"action":"allow"}',
    });
    const answer = await new RelayClient(URL_).send(SIGNALS);
    assert.equal(answer.error, 'network');
    assert.equal(answer.message, 'connection reset');
});

// Some fetch implementations expose only text.
test('without a body stream the text is read, and capped the same', async () => {
    for (const [bytes, ok] of [[65_536, true], [65_537, false]]) {
        globalThis.fetch = async () => ({ status: 200, text: async () => padded(bytes) });
        assert.equal((await new RelayClient(URL_).send(SIGNALS)).ok, ok);
    }
});

test('without a stream the 64 KiB limit counts UTF-8 bytes, including emoji', async () => {
    for (const scalar of ['é', '中', '🌍']) {
        for (const bytes of [65_536, 65_537]) {
            const size = Buffer.byteLength(scalar, 'utf8');
            const text = padded(bytes).replace('a'.repeat(size), scalar);
            assert.equal(Buffer.byteLength(text, 'utf8'), bytes);
            globalThis.fetch = async () => ({ status: 200, text: async () => text });
            const answer = await new RelayClient(URL_).send(SIGNALS);
            if (bytes === 65_536) {
                assert.equal(answer.action, 'allow');
            } else {
                assert.equal(answer.error, 'unreadable');
            }
        }
    }
});

test('a stream\'s characters split across chunks arrive whole', async () => {
    const bytes = new TextEncoder().encode('{"action":"é"}');
    globalThis.fetch = async () => new Response(new ReadableStream({
        start(controller) {
            for (const byte of bytes) {
                controller.enqueue(new Uint8Array([byte]));
            }
            controller.close();
        },
    }));
    assert.equal((await new RelayClient(URL_).send(SIGNALS)).action, 'é');
});

test('a fetch that rejects is network', async () => {
    globalThis.fetch = async () => {
        throw new TypeError('Network request failed');
    };
    assert.deepEqual(await new RelayClient(URL_).send(SIGNALS), {
        ok: false, error: 'network', message: 'Network request failed',
    });
});

test('a connection that breaks in the body is network', async () => {
    globalThis.fetch = async () => ({
        status: 200,
        text: async () => {
            throw new TypeError('reset');
        },
    });
    assert.equal((await new RelayClient(URL_).send(SIGNALS)).error, 'network');
});

test('a timeout aborts the request and answers timeout', async () => {
    let signal;
    globalThis.fetch = (url, init) => {
        signal = init.signal;
        return new Promise((resolve, reject) => {
            init.signal.addEventListener('abort', () => reject(new Error('Aborted')));
        });
    };
    assert.deepEqual(await new RelayClient(URL_, { timeoutMs: 20 }).send(SIGNALS), {
        ok: false, error: 'timeout', message: 'no answer in 20 ms',
    });
    assert.equal(signal.aborted, true);
});

test('a fetch that ignores the abort still times out', async () => {
    globalThis.fetch = () => new Promise(() => {});
    assert.equal((await new RelayClient(URL_, { timeoutMs: 20 }).send(SIGNALS)).error, 'timeout');
});

test('the body misses its deadline even if the timer has yet to run', async (t) => {
    let time = 0;
    let signal;
    t.mock.method(performance, 'now', () => time);
    globalThis.fetch = async (url, init) => {
        signal = init.signal;
        return {
            status: 200,
            text: async () => {
                time = 100;
                return '{"action":"allow"}';
            },
        };
    };
    const answer = await new RelayClient(URL_, { timeoutMs: 100 }).send(SIGNALS);
    assert.equal(answer.error, 'timeout');
    assert.equal(signal.aborted, true);
});

test('the timeout is 5 seconds unless asked for', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    globalThis.fetch = () => new Promise(() => {});
    let answer;
    const sent = new RelayClient(URL_).send(SIGNALS).then((got) => {
        answer = got;
    });
    t.mock.timers.tick(4_999);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(answer, undefined);
    t.mock.timers.tick(1);
    await sent;
    assert.equal(answer.error, 'timeout');
});

test('a timeout longer than a timer can hold does not fire at once', async () => {
    globalThis.fetch = async () => {
        await new Promise((resolve) => setTimeout(resolve, 20));
        return new Response('{"action":"allow"}');
    };
    assert.equal((await new RelayClient(URL_, { timeoutMs: 1e12 }).send(SIGNALS)).ok, true);
});

test('the constructor refuses what is not an http or https URL', () => {
    for (const url of ['', 'api.example.com', '/check', 'ftp://example.com', 'https://', 'http:///x',
        'file:///etc/hosts', 'https://exa mple.com', ' https://example.com', undefined, null, 5]) {
        assert.throws(() => new RelayClient(url), TypeError, String(url));
    }
    for (const url of ['http://10.0.2.2:8080', 'HTTPS://Example.com/a?b=1', 'http://localhost']) {
        new RelayClient(url);
    }
});

test('a relay URL needs a host and a valid port even on a phone with a permissive URL parser', () => {
    const parser = globalThis.URL;
    globalThis.URL = class {};
    try {
        for (const host of [':443', '[]', 'localhost:', 'example.org:port', '[::1]:65536', 'localhost:-1']) {
            assert.throws(() => new RelayClient(`https://${host}/check`), TypeError, host);
        }
        new RelayClient('http://[::1]:65535/check');
        new RelayClient('http://[::ffff:192.0.2.1]/check');
        new RelayClient('https://[2001:db8:0:1:0:2:0:3]/check');
        globalThis.URL = undefined;
        new RelayClient('https://例.example/check?email=a%40b.example');
    } finally {
        globalThis.URL = parser;
    }
});

for (const host of ['foo|bar', 'foo%3Cbar', '[::1::1]', '[::ffff:192.0.2.256]', '[1:2:3:4:5:6:7]']) {
    test(`the relay refuses ${host} even if the URL parser accepts it`, () => {
        const parser = globalThis.URL;
        globalThis.URL = class {};
        try {
            assert.throws(() => new RelayClient(`https://${host}:443/check`), TypeError);
        } finally {
            globalThis.URL = parser;
        }
    });
}

test('the constructor refuses a timeout that is not a positive finite number', () => {
    for (const timeoutMs of [0, -1, NaN, Infinity, -Infinity, '5000', null]) {
        assert.throws(() => new RelayClient(URL_, { timeoutMs: timeoutMs }), RangeError, String(timeoutMs));
    }
    new RelayClient(URL_, { timeoutMs: 1 });
});
