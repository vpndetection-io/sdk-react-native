# Changelog

What each release changed for you, newest first. Each line is a commit's summary, linked to its full description and diff.

## 1.0.2 - 2027-01-01

### Fixes

- Reject invalid host names and IPv6 addresses in relay URLs ([`25f9af6`](https://github.com/vpndetection-io/sdk-react-native/commit/25f9af659d64c611edd0fb57080a200e15de62a6))
- Cancel an HTTP error body even if fetch ignores the abort signal ([`c579ca7`](https://github.com/vpndetection-io/sdk-react-native/commit/c579ca7c38989ad691b9edd127632e66ac5a76b7))
- Reject invalid UTF-8 before accepting a relay action ([`949af15`](https://github.com/vpndetection-io/sdk-react-native/commit/949af151cb0e77440a72fc928d191b24ed8339ac))
- Report the proxy Android uses for this app ([`983f41e`](https://github.com/vpndetection-io/sdk-react-native/commit/983f41eaec48313bec405ff82c8309f63830993d))
- Enforce the relay timeout and stop reading failed requests ([`4420abf`](https://github.com/vpndetection-io/sdk-react-native/commit/4420abf1e840a02aed9fabdb0e1f84fec27e6e32))
- Reject relay URLs with a missing host or an invalid port ([`c5c81d4`](https://github.com/vpndetection-io/sdk-react-native/commit/c5c81d41040a26a193e0fab8a3d03835a08dba38))

## 1.0.1 - 2027-01-01

### Fixes

- Count the 64 KiB limit on relay replies in UTF-8 bytes ([`c62be32`](https://github.com/vpndetection-io/sdk-react-native/commit/c62be322a70dd3d4f32f42fe07dfbe91e4429501))

## 1.0.0 - 2026-12-25

### Features

- Ask an iPhone or an Android phone whether it is on a VPN with `readDevice()`: what the system says, the HTTP proxy, the interfaces that are up and the tunnels among them, offline and without a key ([`4580145`](https://github.com/vpndetection-io/sdk-react-native/commit/4580145a89a4e41fa8039bc4b7131336bccad071))
- Send those signals to your own backend with `RelayClient` and read back the `action` it answers with, or why there is no answer ([`4580145`](https://github.com/vpndetection-io/sdk-react-native/commit/4580145a89a4e41fa8039bc4b7131336bccad071))
- Put the same signals into a request your app already makes with `toWire()` ([`4580145`](https://github.com/vpndetection-io/sdk-react-native/commit/4580145a89a4e41fa8039bc4b7131336bccad071))
- Read an iPhone's ipsec tunnel alone as `null`, not as a VPN, since the carrier's Wi-Fi calling uses one too ([`39e5758`](https://github.com/vpndetection-io/sdk-react-native/commit/39e57585e55ecd87216f053830768baaff618fcc))
