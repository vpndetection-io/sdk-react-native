import NativeVpnDetection from './NativeVpnDetection.js';
import { noSignals, type DeviceSignals } from './signals.js';

export { RelayClient, type RelayAnswer, type RelayOptions, type SendOptions } from './relay.js';
export { toWire, type DeviceSignals, type WireSignals } from './signals.js';

/**
 * Reads the phone's own network settings. It makes no request and never rejects: what can't be read
 * is `null`.
 */
export async function readDevice(): Promise<DeviceSignals> {
    if (!NativeVpnDetection) {
        return noSignals();
    }
    try {
        const read = await NativeVpnDetection.readDevice();
        return {
            onVpn: read.onVpn ?? null,
            proxy: read.proxy ?? null,
            interfaces: read.interfaces ?? null,
            tunnelInterfaces: read.tunnelInterfaces ?? null,
        };
    } catch {
        return noSignals();
    }
}
