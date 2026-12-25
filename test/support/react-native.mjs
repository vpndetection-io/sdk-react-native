export const TurboModuleRegistry = {
    get: (name) => globalThis.nativeModules?.[name] ?? null,
};
