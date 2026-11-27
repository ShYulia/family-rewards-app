import { connectAuthEmulator, getAuth } from '@react-native-firebase/auth';
import { connectFirestoreEmulator, getFirestore } from '@react-native-firebase/firestore';

/**
 * Native Firebase SDK. Configuration comes from google-services.json at build time, so no
 * keys live in the source code. Firestore keeps a persistent offline cache on Android by
 * default: writes made without internet are queued and synced later.
 *
 * Set EXPO_PUBLIC_EMULATOR_HOST (e.g. 10.0.2.2 for the Android emulator, or your computer's
 * LAN IP) in a local .env file to use the Firebase emulators during development.
 */
export const auth = getAuth();
export const db = getFirestore();

const emulatorHost = process.env.EXPO_PUBLIC_EMULATOR_HOST;
if (__DEV__ && emulatorHost) {
  connectAuthEmulator(auth, `http://${emulatorHost}:9099`);
  connectFirestoreEmulator(db, emulatorHost, 8080);
}
