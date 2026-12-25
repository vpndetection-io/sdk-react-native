/** What the phone says about its own network path. `null` means the platform would not say. */
export type DeviceSignals = {
    /** The system says this app's traffic goes through a VPN. */
    onVpn: boolean | null;
    /** The HTTP proxy the phone sends traffic through, as `host:port`. `null` also when none is set. */
    proxy: string | null;
    /** The network interfaces that are up. */
    interfaces: string[] | null;
    /** The interfaces that are tunnels. */
    tunnelInterfaces: string[] | null;
};

/** The JSON body {@link RelayClient} posts. */
export type WireSignals = {
    sdk: { name: string; version: string };
    signals: {
        on_vpn: boolean | null;
        proxy: string | null;
        interfaces: string[] | null;
        tunnel_interfaces: string[] | null;
    };
};

export const SDK_NAME = 'vpndetection-react-native';
// The version of package.json, which a test holds it to.
export const SDK_VERSION = '1.0.0';

/** The signals as your backend receives them, for a request your app makes itself. */
export function toWire(signals: DeviceSignals): WireSignals {
    return {
        sdk: { name: SDK_NAME, version: SDK_VERSION },
        signals: {
            on_vpn: signals.onVpn,
            proxy: signals.proxy,
            interfaces: signals.interfaces,
            tunnel_interfaces: signals.tunnelInterfaces,
        },
    };
}

/** What a place with nothing to ask answers. */
export function noSignals(): DeviceSignals {
    return { onVpn: null, proxy: null, interfaces: null, tunnelInterfaces: null };
}
