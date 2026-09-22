/**
 * The single Firebase entry point. Everything else in this folder imports
 * `auth`, `db` and `storage` from here so there is exactly one initialised app
 * and one place that knows about configuration.
 */
import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAuth, connectAuthEmulator, type Auth } from 'firebase/auth';
import { getFirestore, connectFirestoreEmulator, type Firestore } from 'firebase/firestore';
// Cloud Storage is deliberately absent here. It is ~46kB of SDK that only the
// upload paths touch, and importing it in this module — which the app shell
// loads before its first paint — put it in front of every visitor, including
// the ones who never upload anything. media.ts initialises it on demand.

/** Set VITE_FIREBASE_USE_EMULATOR=true in .env.local to work offline. */
export const useEmulator = import.meta.env.VITE_FIREBASE_USE_EMULATOR === 'true';

/**
 * The project the emulator suite runs under.
 *
 * Must match the `--project` in the emulator npm scripts and the
 * EMULATOR_PROJECT_ID in scripts/seedEmulator.ts. The emulator namespaces data
 * by project id, so a mismatch is not an error anywhere — the app simply talks
 * to an empty namespace inside a populated emulator, and every screen renders
 * as though the database were empty.
 *
 * That is what made `npm run dev:local` appear to do nothing: it seeds
 * demo-keja-hunt while the browser read VITE_FIREBASE_PROJECT_ID, which for
 * anyone who has configured a real project is keja-hunt-app. Deriving the id
 * here rather than trusting .env.local means the two cannot drift, and the
 * `demo-` prefix is kept because Firebase tooling treats such projects as
 * never touching real resources.
 */
const EMULATOR_PROJECT_ID = 'demo-keja-hunt';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: useEmulator
    ? EMULATOR_PROJECT_ID
    : import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

/**
 * True when the app has not been pointed at a Firebase project yet.
 *
 * The app must still run in this state: keja-hunt was a working localStorage
 * prototype before it had a backend, and a missing .env.local should degrade
 * to that rather than white-screen. Callers check this before reaching for the
 * network.
 */
export const isFirebaseConfigured = Boolean(config.apiKey && config.projectId);

let app: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;

if (isFirebaseConfigured) {
  app = initializeApp(config);
  authInstance = getAuth(app);
  dbInstance = getFirestore(app);

  if (useEmulator) {
    connectAuthEmulator(authInstance, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(dbInstance, '127.0.0.1', 8080);
  }
} else {
  console.warn(
    '[keja-hunt] Firebase is not configured — copy .env.example to .env.local and fill in ' +
    'the VITE_FIREBASE_* values. The app will run on local state only.'
  );
}

/**
 * Throws rather than returning null, so a caller that forgot to check
 * `isFirebaseConfigured` fails loudly at the call site instead of silently
 * doing nothing several frames later.
 */
function required<T>(value: T | null, name: string): T {
  if (!value) {
    throw new Error(
      `[keja-hunt] ${name} was used before Firebase was configured. ` +
      'Guard the call with isFirebaseConfigured.'
    );
  }
  return value;
}

export const getAuthOrThrow = () => required(authInstance, 'auth');
export const getDbOrThrow = () => required(dbInstance, 'db');
/** Exposed for media.ts, which initialises Cloud Storage against this app. */
export const getAppOrThrow = () => required(app, 'app');

export { app };
