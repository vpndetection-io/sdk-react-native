import { TurboModuleRegistry, type TurboModule } from 'react-native';

export interface Spec extends TurboModule {
    readDevice(): Promise<{
        onVpn: boolean | null;
        proxy: string | null;
        interfaces: string[] | null;
        tunnelInterfaces: string[] | null;
    }>;
}

// Null where there is no native code (Expo Go, a platform we don't ship), never a throw at import.
// Codegen reads the module's name from this exact `TurboModuleRegistry.get` call.
export default TurboModuleRegistry ? TurboModuleRegistry.get<Spec>('VpnDetection') : null;
