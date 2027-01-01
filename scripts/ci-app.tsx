// The App.tsx of the app CI builds: everything the package exports, so that all of it is bundled. On a
// Mac `scripts/ci-ios-run.mjs` runs it in a simulator and is the backend at this address.
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { readDevice, RelayClient, toWire } from 'vpndetection-react-native';

const BACKEND = 'http://localhost:8787';

async function run(): Promise<string> {
    const signals = await readDevice();
    const answer = await new RelayClient(`${BACKEND}/check`, { timeoutMs: 60_000 }).send(signals);
    const atLimit = await new RelayClient(`${BACKEND}/limit`).send(signals);
    const overLimit = await new RelayClient(`${BACKEND}/over`).send(signals);
    const malformed = await new RelayClient(`${BACKEND}/malformed`).send(signals);
    const seen = JSON.stringify({
        signals: toWire(signals),
        answer: answer,
        atLimit: atLimit.ok ? atLimit.action : atLimit,
        overLimit: overLimit,
        malformed: malformed,
    });
    await fetch(`${BACKEND}/seen`, { method: 'POST', body: seen });
    return seen;
}

export default function App() {
    const [text, setText] = useState('reading');
    useEffect(() => {
        run().then(setText, (err: unknown) => setText(String(err)));
    }, []);
    return <Text>{text}</Text>;
}
