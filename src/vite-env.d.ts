/// <reference types="vite/client" />

/**
 * The Firebase web config. None of these are secret — they identify the
 * project to Google and ship in the client bundle by design. What protects the
 * data is firestore.rules and storage.rules, not the obscurity of these keys.
 *
 * Copy .env.example to .env.local and fill them in from
 * Firebase console → Project settings → Your apps → Web app → SDK setup.
 */
interface ImportMetaEnv {
  readonly VITE_FIREBASE_API_KEY: string;
  readonly VITE_FIREBASE_AUTH_DOMAIN: string;
  readonly VITE_FIREBASE_PROJECT_ID: string;
  readonly VITE_FIREBASE_STORAGE_BUCKET: string;
  readonly VITE_FIREBASE_MESSAGING_SENDER_ID: string;
  readonly VITE_FIREBASE_APP_ID: string;
  /** 'true' routes every SDK call at the local emulator suite. */
  readonly VITE_FIREBASE_USE_EMULATOR?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
