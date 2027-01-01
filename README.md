# [<img src="https://s3.vpndetection.io/vpndetection-public/brand/mark.svg" alt="VPNDetection" height="28"/>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-react-native) VPNDetection React Native Client Library

[![npm](https://img.shields.io/npm/v/vpndetection-react-native.svg)](https://www.npmjs.com/package/vpndetection-react-native)
[![license](https://img.shields.io/npm/l/vpndetection-react-native.svg)](LICENSE)

Ask an iPhone or an Android phone whether it is on a VPN, from React Native, offline and without a key. Then let your own backend look up the address the phone comes from, with one of the [VPNDetection](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-react-native) server libraries, and tell the app what to do.

## Getting Started

```bash
npm install vpndetection-react-native
cd ios && pod install
```

You need React Native 0.82 or newer. With Expo, use a development build: Expo Go can't load a library's native code.

Someone opens your food delivery app for the first time and taps the voucher for new customers. Before the app gives it out, it reads the phone and asks your backend:

```ts
import { readDevice, RelayClient } from 'vpndetection-react-native';

const relay = new RelayClient('https://api.example.com/voucher-check');

export async function checkVoucher(sessionToken: string): Promise<string> {
    const signals = await readDevice();
    const answer = await relay.send(signals, {
        headers: { Authorization: `Bearer ${sessionToken}` },
    });
    if (!answer.ok) {
        console.warn(`voucher not checked, ${answer.error}: ${answer.message}`);
        return 'record'; // no answer: give the voucher, and mark the account as unchecked
    }
    return answer.action; // 'ask': send a code by text message first
}
```

`action` is whatever word your backend answered with. The library adds no opinion of its own.

## What the phone knows by itself

`readDevice()` makes no request, so it works in airplane mode and costs nothing. On a phone with a VPN switched on it gives back:

```ts
{
    onVpn: true,
    proxy: null,
    interfaces: ['lo', 'tun0', 'wlan0'],
    tunnelInterfaces: ['tun0'],
}
```

| Member | What it tells you |
| --- | --- |
| `onVpn` | `true` when the system says this app's traffic goes through a VPN |
| `proxy` | The HTTP proxy the phone sends traffic through, as `host:port`, or `null` when none is set. A proxy that a script picks (PAC) is not in it: that shows as `null` on an iPhone and as `localhost` on Android |
| `interfaces` | The network interfaces that are up |
| `tunnelInterfaces` | Those among them that look like tunnels |

A phone that won't say answers `null`, and on Android so does `onVpn` while there is no network at all. That is not `false`:

```ts
if (signals.onVpn === true) showHint();   // the phone says it is on a VPN
if (signals.onVpn === null) carryOn();    // nobody knows, so don't treat it as a no
```

Decide on `onVpn` and keep `tunnelInterfaces` for your records. Android puts up an `ipsec` tunnel of its own for Wi-Fi calling on some networks, and that isn't a VPN anybody switched on.

This is enough to show a hint, such as why a film won't play. It is not enough to refuse anyone, because the phone can't see a VPN that runs on the router at home or a proxy further along, and a modified app can say what it likes. That part is for your backend.

## Your backend looks up the address

**Never put an API key in the app.** Anyone who downloads the app can take the key out of it and spend your quota. So this library has nowhere to put one, and it never calls the VPNDetection API. The key stays on your server, which sees the phone's address anyway.

Here is the other half of the voucher, with [Express](https://expressjs.com) and our [Node.js library](https://docs.vpndetection.io/sdks/nodejs?utm_source=readme&utm_medium=referral&utm_campaign=sdk-react-native). The key is [free, with no card](https://app.vpndetection.io/auth/signup?utm_source=readme&utm_medium=referral&utm_campaign=sdk-react-native):

```js
import express from 'express';
import { VPNDetection } from 'vpndetection';

const apiKey = process.env.VPNDETECTION_API_KEY?.replace(/^[\s\u0085]+|[\s\u0085]+$/gu, '');
if (!apiKey) {
    throw new Error('Set VPNDETECTION_API_KEY to your VPNDetection API key.');
}

const client = new VPNDetection({
    apiKey,
    timeoutMs: 2000, // the phone waits five seconds, so give up before it does
    retries: 0,
});
const app = express();
app.use(express.json());

app.post('/voucher-check', async (req, res) => {
    res.json({ action: await decide(req.ip, req.body.signals) });
});

async function decide(ip, signals) {
    let result;
    try {
        result = await client.lookup(ip);
    } catch (err) {
        console.error(`voucher not checked: ${err.message}`);
        return 'record';
    }

    if (result.isRelay) return 'allow'; // a company's gateway, or iCloud Private Relay
    if (result.isTor) return 'refuse';
    if (result.isVpn || signals?.on_vpn === true) return 'ask';
    return 'allow';
}

app.listen(3000);
```

The order matters. Many companies route their employees' phones through a gateway, and the phone calls that a VPN too, so `isRelay` comes first or you would question every one of them. After that, either source is enough: the lookup catches the VPN on the router, and the phone catches one so new that no list has it yet.

`req.ip` has to be the phone's address and [not your load balancer's](https://docs.vpndetection.io/get-started/visitor-address?utm_source=readme&utm_medium=referral&utm_campaign=sdk-react-native). While you develop, a phone on your own Wi-Fi comes from a private address, which the library answers itself without a lookup. You see a real answer once the backend is on the internet.

The same backend is a small project you can run in [twelve languages](https://github.com/vpndetection-io/sdk-android/tree/main/samples/relay), Python, Go, PHP and Java among them.

## When no answer comes

`send` never throws for a request that failed. It gives back `ok: false` with one of four reasons:

| `error` | What happened |
| --- | --- |
| `http` | Your backend answered with something other than a `2xx`. `status` has the code, or `0` if a browser hides a redirect's status |
| `unreadable` | The `2xx` reply exceeded 64 KiB or wasn't a UTF-8 JSON object with a nonempty `action` string |
| `timeout` | The full answer didn't arrive in five seconds. `new RelayClient(url, { timeoutMs: 3000 })` changes that |
| `network` | The phone is offline, or the connection broke |

If `fetch` gives the library only text, the library counts its UTF-8 bytes but can't tell whether the phone replaced a bad byte.

An underground car park gives you `network`, so decide per moment what a missing answer means. A voucher can go out and be looked at later. A payout can wait.

## What leaves the phone

One `POST` to your backend and nothing to us:

```json
{
    "sdk": { "name": "vpndetection-react-native", "version": "1.0.2" },
    "signals": {
        "on_vpn": true,
        "proxy": null,
        "interfaces": ["lo", "tun0", "wlan0"],
        "tunnel_interfaces": ["tun0"]
    }
}
```

There is no location in it, no device or advertising ID, and no list of apps. If your app already makes a request at that moment, skip `RelayClient` and put `toWire(signals)` into it. Your backend may add members of its own beside `action`, and they arrive in `answer.body`.

## iPhone and Android

| | Android | iPhone |
| --- | --- | --- |
| Oldest version | Android 7.0 (API 24) | iOS 15.1 |
| Where `onVpn` comes from | The active network's own VPN flag | The tunnels in the system's network settings, since iOS has no public call that says it |
| What the app has to declare | Nothing. The library brings `INTERNET` and `ACCESS_NETWORK_STATE` | Nothing |

An iPhone always has a few `utun` interfaces up, for the system's own use. You will see them in `interfaces`, while `tunnelInterfaces` has only those that carry the phone's traffic. When the only one of those is an `ipsec`, it may be an IKEv2 VPN or the carrier's Wi-Fi calling, and `onVpn` is `null`, since the name doesn't say which.

## Other Libraries

There are official VPNDetection client libraries available for many languages including PHP, Python, Go, Java, Ruby, and many popular frameworks such as Django, Rails, and Laravel. See our GitHub at https://github.com/vpndetection-io for more.

## About VPNDetection

VPN Detection API: Accurate anonymity detection identifying VPNs, residential proxies, hosting servers, Tor nodes, CDNs, relays and more.

[<picture><source media="(prefers-color-scheme: dark)" srcset="https://s3.vpndetection.io/vpndetection-public/brand/logo-dark.svg"><img src="https://s3.vpndetection.io/vpndetection-public/brand/logo.svg" alt="VPNDetection" height="40"/></picture>](https://vpndetection.io/?utm_source=readme&utm_medium=referral&utm_campaign=sdk-react-native)

## License

This project is licensed under the [MIT License](LICENSE).
