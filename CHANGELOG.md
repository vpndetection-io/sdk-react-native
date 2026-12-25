# Changelog

What each release changed for you, newest first. Each line is a commit's summary, linked to its full description and diff.

## Unreleased

### Features

- Ask an iPhone or an Android phone whether it is on a VPN with `readDevice()`: what the system says, the HTTP proxy, the interfaces that are up and the tunnels among them, offline and without a key.
- Send those signals to your own backend with `RelayClient` and read back the `action` it answers with, or why there is no answer.
- Put the same signals into a request your app already makes with `toWire()`.
