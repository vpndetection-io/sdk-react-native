// `react-native` itself only loads inside an app, so the tests stand in for the one thing the library
// takes from it. A test sets `globalThis.nativeModules` before it imports the library.
import { registerHooks } from 'node:module';

const STUB = new URL('./react-native.mjs', import.meta.url).href;

registerHooks({
    resolve(specifier, context, nextResolve) {
        if (specifier === 'react-native') {
            return { url: STUB, shortCircuit: true };
        }
        return nextResolve(specifier, context);
    },
});
