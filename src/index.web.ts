// The web's entry (package.json's `exports`). It never imports `react-native`: react-native-web has no
// native module registry, and a page has no way to ask these questions.
import { noSignals, type DeviceSignals } from './signals.js';

export { RelayClient, type RelayAnswer, type RelayOptions, type SendOptions } from './relay.js';
export { toWire, type DeviceSignals, type WireSignals } from './signals.js';

/** A browser can't say, so every member is `null`. */
export function readDevice(): Promise<DeviceSignals> {
    return Promise.resolve(noSignals());
}
