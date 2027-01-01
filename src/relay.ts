import { SDK_NAME, SDK_VERSION, toWire, type DeviceSignals } from './signals.js';

export type RelayOptions = {
    /** How long `send` waits for the whole answer, in milliseconds. 5000 by default. */
    timeoutMs?: number;
};

export type SendOptions = {
    /** Extra request headers, such as your user's session. `Content-Type` stays the library's. */
    headers?: Record<string, string>;
};

/** What your backend answered, or why there is no answer. */
export type RelayAnswer =
    | { ok: true; action: string; body: Record<string, unknown> }
    | { ok: false; error: 'http'; status: number; message: string }
    | { ok: false; error: 'unreadable' | 'timeout' | 'network'; message: string };

const DEFAULT_TIMEOUT_MS = 5_000;
// The longest delay a timer holds: a longer one fires at once.
const MAX_TIMER_MS = 2_147_483_647;
const MAX_ANSWER_BYTES = 64 * 1024;

/** Posts the signals to your own backend, which holds the VPNDetection key and answers with an action. */
export class RelayClient {
    private readonly url: string;
    private readonly timeoutMs: number;

    constructor(url: string, options: RelayOptions = {}) {
        if (typeof url !== 'string' || !isRelayUrl(url)) {
            throw new TypeError('The relay URL must be http or https.');
        }
        const timeoutMs = options.timeoutMs === undefined ? DEFAULT_TIMEOUT_MS : options.timeoutMs;
        if (!Number.isFinite(timeoutMs) || timeoutMs <= 0) {
            throw new RangeError('timeoutMs must be a positive number.');
        }
        this.url = url;
        this.timeoutMs = Math.min(timeoutMs, MAX_TIMER_MS);
    }

    /** One POST, never retried. A request that fails is an answer with `ok: false`, not a rejection. */
    async send(signals: DeviceSignals, options: SendOptions = {}): Promise<RelayAnswer> {
        const deadline = now() + this.timeoutMs;
        const controller = new AbortController();
        const expired: RelayAnswer = {
            ok: false, error: 'timeout', message: `no answer in ${this.timeoutMs} ms`,
        };
        let timer: ReturnType<typeof setTimeout> | undefined;
        // Raced against the request too, for a fetch that ignores its abort signal.
        const timeout = new Promise<RelayAnswer>((resolve) => {
            timer = setTimeout(() => {
                resolve(expired);
                controller.abort();
            }, this.timeoutMs);
        });
        try {
            const answer = await Promise.race([
                this.post(JSON.stringify(toWire(signals)), requestHeaders(options.headers), controller),
                timeout,
            ]);
            // A busy event loop can finish the request before it runs an overdue timer.
            if (now() >= deadline) {
                controller.abort();
                return expired;
            }
            return answer;
        } finally {
            clearTimeout(timer);
        }
    }

    private async post(
        body: string,
        headers: Record<string, string>,
        controller: AbortController,
    ): Promise<RelayAnswer> {
        try {
            const request = {
                method: 'POST',
                headers: headers,
                body: body,
                signal: controller.signal,
                // A POST is never replayed. React Native's fetch ignores this and follows.
                redirect: 'manual' as const,
            };
            const response: Response & RelayResponse = await fetch(this.url, request);
            if (response.status < 200 || response.status > 299) {
                void stopReading(response.body);
                controller.abort();
                if (response.type === 'opaqueredirect') {
                    return { ok: false, error: 'http', status: 0, message: 'the browser hid the redirect code' };
                }
                return {
                    ok: false,
                    error: 'http',
                    status: response.status,
                    message: `the backend answered ${response.status}`,
                };
            }
            return parseAnswer(await readCapped(response));
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            return { ok: false, error: 'network', message: message };
        }
    }
}

function isRelayUrl(url: string): boolean {
    // React Native's URL constructor can accept an empty host or a nonnumeric port.
    const authority = /^https?:\/\/([^\s\\/?#]+)(?:[/?#]\S*)?$/i.exec(url)?.[1];
    if (!authority) {
        return false;
    }
    const host = authority.slice(authority.lastIndexOf('@') + 1);
    const match = /^(?:\[([a-f0-9:.]+)\]|([^:[\]]+))(?::(\d+))?$/i.exec(host);
    if (!match || Number(match[3]) > 65_535) {
        return false;
    }
    try {
        if (match[1]) {
            if (!isIPv6(match[1])) {
                return false;
            }
        } else {
            const name = decodeURIComponent(match[2]);
            for (const character of name) {
                const code = character.charCodeAt(0);
                if (code <= 32 || code === 127 || '#%/:<>?@[\\]^|'.includes(character)) {
                    return false;
                }
            }
        }
        if (typeof URL === 'function') {
            new URL(url);
        }
        return true;
    } catch {
        return false;
    }
}

function isIPv6(address: string): boolean {
    // An IPv4 suffix occupies two of the eight 16-bit groups.
    if (address.includes('.')) {
        const start = address.lastIndexOf(':') + 1;
        const octets = address.slice(start).split('.');
        if (octets.length !== 4 || octets.some((s) => !/^(?:0|[1-9]\d{0,2})$/.test(s) || Number(s) > 255)) {
            return false;
        }
        address = address.slice(0, start) + '0:0';
    }
    const halves = address.split('::');
    if (halves.length > 2) {
        return false;
    }
    const groups = halves.flatMap((part) => part ? part.split(':') : []);
    if (groups.some((s) => !/^[a-f0-9]{1,4}$/i.test(s))) {
        return false;
    }
    return halves.length === 2 ? groups.length < 8 : groups.length === 8;
}

function now(): number {
    const clock = (globalThis as { performance?: { now?(): number } }).performance;
    return clock?.now?.() ?? Date.now();
}

function requestHeaders(extra: Record<string, string> = {}): Record<string, string> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json; charset=utf-8',
        'Accept': 'application/json',
    };
    // A page's own is the browser's: setting it there makes the backend's CORS rules name one more header.
    if (!inBrowser()) {
        headers['User-Agent'] = `${SDK_NAME}/${SDK_VERSION}`;
    }
    for (const [name, value] of Object.entries(extra)) {
        const lower = name.toLowerCase();
        if (lower === 'content-type') {
            continue;
        }
        // Header names ignore case: two spellings of one would be sent as one joined value.
        for (const own of Object.keys(headers)) {
            if (own.toLowerCase() === lower) {
                delete headers[own];
            }
        }
        headers[name] = value;
    }
    return headers;
}

// A page has a `document` and a worker has none. An app can have one too, from a polyfill, so React
// Native's own mark is read first.
function inBrowser(): boolean {
    const scope = globalThis as {
        navigator?: { product?: unknown };
        document?: unknown;
        WorkerGlobalScope?: unknown;
    };
    if (scope.navigator?.product === 'ReactNative') {
        return false;
    }
    return typeof scope.document !== 'undefined' || typeof scope.WorkerGlobalScope !== 'undefined';
}

type Decoder = {
    decode(chunk?: Uint8Array, options?: { stream?: boolean }): string;
};

// A browser's decoder may be missing or polyfilled on a phone.
declare const TextDecoder: undefined | (new (label: string, options: { fatal: boolean }) =>
    Decoder & { readonly fatal: boolean });

type RelayResponse = {
    body?: { getReader(): Reader; cancel(): Promise<void> } | null;
    arrayBuffer?(): Promise<ArrayBuffer>;
    text(): Promise<string>;
};

type Reader = {
    read(): Promise<{ done: boolean; value?: Uint8Array }>;
    cancel(): Promise<void>;
};

// React Native can return just the decoded text, without a body stream or a TextEncoder.
// Each character takes at least one byte, so reject long answers before walking the string.
function withinByteLimit(text: string): boolean {
    if (text.length > MAX_ANSWER_BYTES) {
        return false;
    }
    let bytes = 0;
    for (const character of text) {
        const unit = character.charCodeAt(0);
        if (unit < 0x80) {
            bytes += 1;
        } else if (unit < 0x800) {
            bytes += 2;
        } else {
            bytes += character.length === 2 ? 4 : 3;
        }
        if (bytes > MAX_ANSWER_BYTES) {
            return false;
        }
    }
    return true;
}

// text() may replace an invalid byte inside a valid action. Prefer the original bytes.
async function readCapped(response: RelayResponse): Promise<string | null> {
    if (typeof response.body?.getReader === 'function') {
        const decoder = strictDecoder();
        const reader = response.body.getReader();
        let text = '';
        let length = 0;
        for (;;) {
            const chunk = await reader.read();
            length += chunk.value?.byteLength ?? 0;
            if (length > MAX_ANSWER_BYTES) {
                void stopReading(reader);
                return null;
            }
            try {
                text += decoder.decode(chunk.value, { stream: !chunk.done });
            } catch {
                void stopReading(reader);
                return '';
            }
            if (chunk.done) {
                return text;
            }
        }
    }
    if (typeof response.arrayBuffer === 'function') {
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (bytes.byteLength > MAX_ANSWER_BYTES) {
            return null;
        }
        try {
            return strictDecoder().decode(bytes);
        } catch {
            return '';
        }
    }
    const text = await response.text();
    return withinByteLimit(text) ? text : null;
}

function strictDecoder(): Decoder {
    if (typeof TextDecoder === 'function') {
        try {
            const decoder = new TextDecoder('utf-8', { fatal: true });
            if (decoder.fatal) {
                return decoder;
            }
        } catch {
            // Some polyfills reject options they don't support.
        }
    }
    // Hermes checks UTF-8 in percent escapes. A character can span chunks, so decode once at the end.
    let escaped = '';
    return {
        decode(bytes, options) {
            if (bytes) {
                escaped += Array.from(bytes, (b) => '%' + b.toString(16).padStart(2, '0')).join('');
            }
            return options?.stream ? '' : decodeURIComponent(escaped).replace(/^\uFEFF/, '');
        },
    };
}

// A reply we already refused keeps its error even if cancel fails or never finishes.
async function stopReading(source?: { cancel(): Promise<void> } | null): Promise<void> {
    try {
        await source?.cancel();
    } catch {}
}

function parseAnswer(text: string | null): RelayAnswer {
    if (text === null) {
        return { ok: false, error: 'unreadable', message: 'the answer is over 64 KiB' };
    }
    let body: unknown;
    try {
        body = JSON.parse(text);
    } catch {
        body = null;
    }
    if (typeof body === 'object' && body !== null && !Array.isArray(body)) {
        const action = (body as Record<string, unknown>).action;
        if (typeof action === 'string' && action !== '') {
            return { ok: true, action: action, body: body as Record<string, unknown> };
        }
    }
    return { ok: false, error: 'unreadable', message: 'the answer is not a JSON object with an action' };
}
