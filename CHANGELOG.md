# Changelog

What each release changed for you, newest first. Each line is a commit's summary, linked to its full description and diff.

## 1.0.1 - 2027-01-01

### Fixes

- Count the 64 KiB limit on relay replies in UTF-8 bytes ([`c62be32`](https://github.com/vpndetection-io/sdk-react-native/commit/c62be322a70dd3d4f32f42fe07dfbe91e4429501))

## 1.0.0 - 2026-12-25

### Features

- Ask an iPhone or an Android phone whether it is on a VPN with `readDevice()`: what the system says, the HTTP proxy, the interfaces that are up and the tunnels among them, offline and without a key ([`4580145`](https://github.com/vpndetection-io/sdk-react-native/commit/4580145a89a4e41fa8039bc4b7131336bccad071))
- Send those signals to your own backend with `RelayClient` and read back the `action` it answers with, or why there is no answer ([`4580145`](https://github.com/vpndetection-io/sdk-react-native/commit/4580145a89a4e41fa8039bc4b7131336bccad071))
- Put the same signals into a request your app already makes with `toWire()` ([`4580145`](https://github.com/vpndetection-io/sdk-react-native/commit/4580145a89a4e41fa8039bc4b7131336bccad071))
- Read an iPhone's ipsec tunnel alone as `null`, not as a VPN, since the carrier's Wi-Fi calling uses one too ([`39e5758`](https://github.com/vpndetection-io/sdk-react-native/commit/39e57585e55ecd87216f053830768baaff618fcc))
