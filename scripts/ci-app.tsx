// The App.tsx of the app CI builds: everything the package exports, so that all of it is bundled.
import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { readDevice, RelayClient, toWire } from 'vpndetection-react-native';

export default function App() {
    const [text, setText] = useState('reading');
    useEffect(() => {
        const relay = new RelayClient('https://api.example.com/check');
        readDevice()
            .then(async (signals) => {
                const answer = await relay.send(signals);
                setText(JSON.stringify([toWire(signals), answer]));
            })
            .catch((err: unknown) => setText(String(err)));
    }, []);
    return <Text>{text}</Text>;
}
