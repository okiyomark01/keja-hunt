/**
 * Build-time guard: refuse to produce a bundle that has no Firebase project.
 *
 * `.gitignore` excludes `.env*`, and Vite inlines `import.meta.env.VITE_*` at
 * build time from the *build machine's* environment. So a host that was never
 * told about these variables compiles them all to `undefined`, and the app
 * ships in the localStorage-only mode it keeps for the pre-backend prototype.
 * Nothing crashes; sign-in simply never sends an SMS, and the only trace is a
 * console warning.
 *
 * The runtime deliberately tolerates that (see isFirebaseConfigured in
 * src/services/firebase/app.ts) and should keep doing so. The build is the last
 * moment anyone is still watching, so the check belongs here.
 */

/**
 * Every variable src/services/firebase/app.ts feeds into the Firebase config.
 *
 * Deliberately wider than the apiKey/projectId pair isFirebaseConfigured tests:
 * that pair only decides whether to call initializeApp at all, so a build
 * missing just VITE_FIREBASE_APP_ID would look configured and then fail at the
 * first sign-in with an error that points nowhere near the cause.
 *
 * VITE_FIREBASE_USE_EMULATOR is not here — absent means "use the real project",
 * which is the correct default for anything being built.
 */
const REQUIRED = [
  'VITE_FIREBASE_API_KEY',
  'VITE_FIREBASE_AUTH_DOMAIN',
  'VITE_FIREBASE_PROJECT_ID',
  'VITE_FIREBASE_STORAGE_BUCKET',
  'VITE_FIREBASE_MESSAGING_SENDER_ID',
  'VITE_FIREBASE_APP_ID',
] as const;

type Env = Record<string, string | boolean | undefined>;

/**
 * The required variables that are absent, blank, or whitespace, in declared
 * order.
 *
 * Blank counts as missing because Vite inlines an empty value as `''`, which is
 * falsy — the app degrades exactly as if the key had never been set. Adding the
 * key to a hosting dashboard and leaving the value empty is the likeliest way
 * to half-fix this, so it must not read as configured.
 */
export function missingFirebaseEnv(env: Env): string[] {
  return REQUIRED.filter((key) => {
    const value = env[key];
    return typeof value !== 'string' || value.trim() === '';
  });
}

/**
 * Throws unless the environment can produce a working bundle.
 *
 * `allowUnconfigured` exists so the localStorage-only build stays reachable on
 * purpose. Without an escape hatch, the first person who legitimately wants it
 * deletes the guard instead, and the protection is gone for everyone.
 */
export function assertFirebaseEnv(env: Env, opts: { allowUnconfigured?: boolean } = {}): void {
  if (opts.allowUnconfigured) return;

  const missing = missingFirebaseEnv(env);
  if (missing.length === 0) return;

  throw new Error(
    'This build has no Firebase project, so the bundle would ship in ' +
      'localStorage-only mode: phone sign-in could never send an SMS.\n\n' +
      `Missing environment variables:\n${missing.map((k) => `  - ${k}`).join('\n')}\n\n` +
      'Locally: copy .env.example to .env.local and fill it in.\n' +
      "When deploying: set them in the host's environment variables " +
      '(Vercel: Project Settings → Environment Variables), then redeploy — ' +
      'changing them does not rebuild on its own. These are client identifiers ' +
      'that ship in the bundle by design; firestore.rules is what protects the data.\n\n' +
      'To build the localStorage-only prototype on purpose, set ' +
      'ALLOW_UNCONFIGURED_BUILD=true.'
  );
}
